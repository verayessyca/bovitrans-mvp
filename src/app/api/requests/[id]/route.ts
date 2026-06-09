import { NextRequest, NextResponse } from 'next/server'
import { withTransaction, queryOneTx, queryTx } from '@/lib/db'
import { TransportRequest, ApiResponse } from '@/lib/types'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { queryOne } = await import('@/lib/db')
    const req = await queryOne<TransportRequest>(
      `SELECT r.*,
         row_to_json(a.*) as assignment,
         row_to_json(t.*) as truck
       FROM transport_requests r
       LEFT JOIN assignments a ON a.request_id = r.id AND a.status = 'active'
       LEFT JOIN trucks t ON t.id = a.truck_id
       WHERE r.id = $1`,
      [id]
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
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { status } = await request.json()
    const validStatuses = ['pending', 'assigned', 'in_transit', 'completed', 'cancelled']

    if (!validStatuses.includes(status)) {
      return NextResponse.json<ApiResponse>({ error: 'Estado inválido' }, { status: 400 })
    }

    const updated = await withTransaction(async (client) => {
      const [req] = await queryTx<TransportRequest>(
        client,
        'UPDATE transport_requests SET status = $1 WHERE id = $2 RETURNING *',
        [status, id]
      )
      if (!req) {
        throw Object.assign(new Error('Solicitud no encontrada'), { status: 404 })
      }

      // When a trip ends (cancelled or completed), release the truck and close the assignment
      if (status === 'cancelled' || status === 'completed') {
        const assignment = await queryOneTx<{ id: string; truck_id: string }>(
          client,
          `SELECT id, truck_id FROM assignments WHERE request_id = $1 AND status = 'active'`,
          [id]
        )
        if (assignment) {
          await queryTx(
            client,
            `UPDATE assignments SET status = $1 WHERE id = $2`,
            [status === 'completed' ? 'completed' : 'cancelled', assignment.id]
          )
          await queryTx(
            client,
            `UPDATE trucks SET status = 'available' WHERE id = $1`,
            [assignment.truck_id]
          )
        }
      }

      return req
    })

    return NextResponse.json<ApiResponse<TransportRequest>>({ data: updated })
  } catch (error: any) {
    if (error?.status) {
      return NextResponse.json<ApiResponse>({ error: error.message }, { status: error.status })
    }
    console.error('[PATCH /api/requests/[id]]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al actualizar la solicitud' }, { status: 500 })
  }
}
