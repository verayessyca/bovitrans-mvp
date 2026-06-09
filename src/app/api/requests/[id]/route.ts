import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/lib/db'
import { TransportRequest, ApiResponse } from '@/lib/types'

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const req = await queryOne<TransportRequest>(
      `SELECT r.*,
         row_to_json(a.*) as assignment,
         row_to_json(t.*) as truck
       FROM transport_requests r
       LEFT JOIN assignments a ON a.request_id = r.id AND a.status = 'active'
       LEFT JOIN trucks t ON t.id = a.truck_id
       WHERE r.id = $1`,
      [params.id]
    )
    if (!req) {
      return NextResponse.json<ApiResponse>({ error: 'Solicitud no encontrada' }, { status: 404 })
    }
    return NextResponse.json<ApiResponse<TransportRequest>>({ data: req })
  } catch (error) {
    console.error('[GET /api/requests/[id]]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al obtener la solicitud' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { status } = await request.json()
    const validStatuses = ['pending', 'assigned', 'in_transit', 'completed', 'cancelled']

    if (!validStatuses.includes(status)) {
      return NextResponse.json<ApiResponse>({ error: 'Estado inválido' }, { status: 400 })
    }

    const [updated] = await query<TransportRequest>(
      'UPDATE transport_requests SET status = $1 WHERE id = $2 RETURNING *',
      [status, params.id]
    )

    if (!updated) {
      return NextResponse.json<ApiResponse>({ error: 'Solicitud no encontrada' }, { status: 404 })
    }

    return NextResponse.json<ApiResponse<TransportRequest>>({ data: updated })
  } catch (error) {
    console.error('[PATCH /api/requests/[id]]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al actualizar la solicitud' }, { status: 500 })
  }
}