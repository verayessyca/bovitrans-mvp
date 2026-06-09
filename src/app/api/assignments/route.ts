import { NextRequest, NextResponse } from 'next/server'
import { query, withTransaction, queryOneTx, queryTx } from '@/lib/db'
import { Assignment, CreateAssignmentInput, ApiResponse, Truck, TransportRequest } from '@/lib/types'
import { calculateFuelCost, checkCapacity } from '@/lib/calculations'

export async function POST(request: NextRequest) {
  try {
    const body: CreateAssignmentInput = await request.json()
    const { request_id, truck_id, fuel_price_per_liter } = body

    if (!request_id || !truck_id) {
      return NextResponse.json<ApiResponse>(
        { error: 'request_id y truck_id son obligatorios' },
        { status: 400 }
      )
    }
    if (!fuel_price_per_liter || fuel_price_per_liter <= 0) {
      return NextResponse.json<ApiResponse>(
        { error: 'El precio de combustible debe ser mayor a 0' },
        { status: 400 }
      )
    }

    const assignment = await withTransaction(async (client) => {
      const transportRequest = await queryOneTx<TransportRequest>(
        client,
        'SELECT * FROM transport_requests WHERE id = $1',
        [request_id]
      )
      if (!transportRequest) {
        throw Object.assign(new Error('Solicitud no encontrada'), { status: 404 })
      }
      if (transportRequest.status !== 'pending') {
        throw Object.assign(
          new Error('La solicitud ya fue asignada o no está en estado pendiente'),
          { status: 409 }
        )
      }

      if (transportRequest.distance_km == null) {
        throw Object.assign(
          new Error('La solicitud no tiene distancia calculada. Verifique las coordenadas.'),
          { status: 400 }
        )
      }

      // SELECT FOR UPDATE locks the truck row to prevent double-assignment
      const truck = await queryOneTx<Truck>(
        client,
        'SELECT * FROM trucks WHERE id = $1 FOR UPDATE',
        [truck_id]
      )
      if (!truck) {
        throw Object.assign(new Error('Camión no encontrado'), { status: 404 })
      }
      if (truck.status !== 'available') {
        throw Object.assign(
          new Error('Este camión no está disponible para asignaciones'),
          { status: 409 }
        )
      }

      const activeAssignment = await queryOneTx(
        client,
        `SELECT id FROM assignments WHERE truck_id = $1 AND status = 'active'`,
        [truck_id]
      )
      if (activeAssignment) {
        throw Object.assign(
          new Error('Este camión ya tiene un viaje activo asignado'),
          { status: 409 }
        )
      }

      const { sufficient, tripsRequired } = checkCapacity(
        transportRequest.cattle_count,
        truck.max_capacity
      )

      const distanceKm = transportRequest.distance_km
      const fuelCostTotal = calculateFuelCost(
        distanceKm,
        truck.fuel_consumption,
        fuel_price_per_liter
      )

      const [newAssignment] = await queryTx<Assignment>(
        client,
        `INSERT INTO assignments
          (request_id, truck_id, fuel_price_per_liter, fuel_cost_total, trips_required, capacity_warning)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [request_id, truck_id, fuel_price_per_liter, fuelCostTotal, tripsRequired, !sufficient]
      )

      await queryTx(
        client,
        `UPDATE transport_requests SET status = 'assigned' WHERE id = $1`,
        [request_id]
      )

      await queryTx(
        client,
        `UPDATE trucks SET status = 'on_trip' WHERE id = $1`,
        [truck_id]
      )

      return { assignment: newAssignment, sufficient, tripsRequired }
    })

    return NextResponse.json<ApiResponse<Assignment>>(
      {
        data: assignment.assignment,
        message: assignment.sufficient
          ? 'Camión asignado exitosamente'
          : `Camión asignado con advertencia: se requieren ${assignment.tripsRequired} viajes`,
      },
      { status: 201 }
    )
  } catch (error: any) {
    if (error?.status) {
      return NextResponse.json<ApiResponse>({ error: error.message }, { status: error.status })
    }
    console.error('[POST /api/assignments]', error)
    return NextResponse.json<ApiResponse>(
      { error: 'Error al crear la asignación' },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const assignments = await query<Assignment>(
      `SELECT a.*,
         row_to_json(t.*) as truck,
         row_to_json(r.*) as request
       FROM assignments a
       JOIN trucks t ON t.id = a.truck_id
       JOIN transport_requests r ON r.id = a.request_id
       ORDER BY a.assigned_at DESC`
    )
    return NextResponse.json<ApiResponse<Assignment[]>>({ data: assignments })
  } catch (error) {
    console.error('[GET /api/assignments]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al obtener asignaciones' }, { status: 500 })
  }
}
