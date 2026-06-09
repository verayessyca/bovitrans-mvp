import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/lib/db'
import { Truck, TruckStatus, ApiResponse } from '@/lib/types'

const VALID_TRUCK_STATUSES: TruckStatus[] = ['available', 'on_trip', 'maintenance', 'inactive']

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const truck = await queryOne<Truck>(
      'SELECT * FROM trucks WHERE id = $1',
      [id]
    )
    if (!truck) {
      return NextResponse.json<ApiResponse>({ error: 'Camión no encontrado' }, { status: 404 })
    }
    return NextResponse.json<ApiResponse<Truck>>({ data: truck })
  } catch (error) {
    console.error('[GET /api/trucks/[id]]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al obtener el camión' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()
    const { license_plate, max_capacity, fuel_consumption, status } = body

    if (status != null && !VALID_TRUCK_STATUSES.includes(status)) {
      return NextResponse.json<ApiResponse>(
        { error: `Estado inválido. Valores permitidos: ${VALID_TRUCK_STATUSES.join(', ')}` },
        { status: 400 }
      )
    }

    // Prevent manually forcing a truck to 'available' when it has an active assignment
    if (status === 'available') {
      const activeAssignment = await queryOne(
        `SELECT id FROM assignments WHERE truck_id = $1 AND status = 'active'`,
        [id]
      )
      if (activeAssignment) {
        return NextResponse.json<ApiResponse>(
          { error: 'No se puede marcar como disponible: el camión tiene un viaje activo. Completá o cancelá el viaje primero.' },
          { status: 409 }
        )
      }
    }

    if (license_plate) {
      const existing = await query(
        'SELECT id FROM trucks WHERE license_plate = $1 AND id != $2',
        [license_plate.toUpperCase().trim(), id]
      )
      if (existing.length > 0) {
        return NextResponse.json<ApiResponse>(
          { error: 'La patente ya está registrada en otro camión' },
          { status: 409 }
        )
      }
    }

    const [updated] = await query<Truck>(
      `UPDATE trucks SET
        license_plate    = COALESCE($1, license_plate),
        max_capacity     = COALESCE($2, max_capacity),
        fuel_consumption = COALESCE($3, fuel_consumption),
        status           = COALESCE($4, status)
       WHERE id = $5
       RETURNING *`,
      [
        license_plate?.toUpperCase().trim() ?? null,
        max_capacity ?? null,
        fuel_consumption ?? null,
        status ?? null,
        id,
      ]
    )

    if (!updated) {
      return NextResponse.json<ApiResponse>({ error: 'Camión no encontrado' }, { status: 404 })
    }

    return NextResponse.json<ApiResponse<Truck>>({
      data: updated,
      message: 'Camión actualizado exitosamente',
    })
  } catch (error) {
    console.error('[PUT /api/trucks/[id]]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al actualizar el camión' }, { status: 500 })
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const truck = await queryOne('SELECT * FROM trucks WHERE id = $1', [id])
    if (!truck) {
      return NextResponse.json<ApiResponse>({ error: 'Camión no encontrado' }, { status: 404 })
    }

    const activeAssignments = await query(
      `SELECT a.id FROM assignments a WHERE a.truck_id = $1 AND a.status = 'active'`,
      [id]
    )
    if (activeAssignments.length > 0) {
      return NextResponse.json<ApiResponse>(
        { error: 'No se puede eliminar: el camión tiene viajes activos asignados' },
        { status: 409 }
      )
    }

    await query('DELETE FROM trucks WHERE id = $1', [id])
    return NextResponse.json<ApiResponse>({ message: 'Camión eliminado exitosamente' })
  } catch (error) {
    console.error('[DELETE /api/trucks/[id]]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al eliminar el camión' }, { status: 500 })
  }
}
