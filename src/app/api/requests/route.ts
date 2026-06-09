import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { TransportRequest, CreateRequestInput, ApiResponse } from '@/lib/types'
import { calculateHaversineDistance } from '@/lib/calculations'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')

    let sql = `
      SELECT r.*,
        row_to_json(a.*) as assignment
      FROM transport_requests r
      LEFT JOIN assignments a ON a.request_id = r.id AND a.status = 'active'
    `
    const params: any[] = []

    if (status) {
      sql += ' WHERE r.status = $1'
      params.push(status)
    }

    sql += ' ORDER BY r.created_at DESC'

    const requests = await query<TransportRequest>(sql, params)
    return NextResponse.json<ApiResponse<TransportRequest[]>>({ data: requests })
  } catch (error) {
    console.error('[GET /api/requests]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al obtener las solicitudes' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: CreateRequestInput = await request.json()
    const {
      client_name, client_phone, cattle_count,
      origin_address, origin_lat, origin_lng,
      destination_address, destination_lat, destination_lng,
      notes,
    } = body

    if (!client_name?.trim()) {
      return NextResponse.json<ApiResponse>({ error: 'El nombre del cliente es obligatorio' }, { status: 400 })
    }
    if (!cattle_count || cattle_count <= 0) {
      return NextResponse.json<ApiResponse>({ error: 'La cantidad de ganado debe ser mayor a 0' }, { status: 400 })
    }
    if (!origin_address?.trim() || origin_lat == null || origin_lng == null) {
      return NextResponse.json<ApiResponse>({ error: 'El origen es obligatorio' }, { status: 400 })
    }
    if (!destination_address?.trim() || destination_lat == null || destination_lng == null) {
      return NextResponse.json<ApiResponse>({ error: 'El destino es obligatorio' }, { status: 400 })
    }

    const distance_km = calculateHaversineDistance(origin_lat, origin_lng, destination_lat, destination_lng)

    const [req] = await query<TransportRequest>(
      `INSERT INTO transport_requests
        (client_name, client_phone, cattle_count,
         origin_address, origin_lat, origin_lng,
         destination_address, destination_lat, destination_lng,
         distance_km, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        client_name.trim(), client_phone ?? null, cattle_count,
        origin_address.trim(), origin_lat, origin_lng,
        destination_address.trim(), destination_lat, destination_lng,
        distance_km, notes ?? null,
      ]
    )

    return NextResponse.json<ApiResponse<TransportRequest>>(
      { data: req, message: 'Solicitud registrada exitosamente' },
      { status: 201 }
    )
  } catch (error) {
    console.error('[POST /api/requests]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al registrar la solicitud' }, { status: 500 })
  }
}