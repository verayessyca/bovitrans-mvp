import { NextRequest, NextResponse } from 'next/server'
import { withTransaction, queryOneTx, queryTx } from '@/lib/db'
import { Assignment, ApiResponse } from '@/lib/types'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { action } = await request.json()

    if (action !== 'complete' && action !== 'cancel') {
      return NextResponse.json<ApiResponse>(
        { error: 'action debe ser "complete" o "cancel"' },
        { status: 400 }
      )
    }

    const updated = await withTransaction(async (client) => {
      const assignment = await queryOneTx<Assignment>(
        client,
        `SELECT * FROM assignments WHERE id = $1 FOR UPDATE`,
        [id]
      )
      if (!assignment) {
        throw Object.assign(new Error('Asignación no encontrada'), { status: 404 })
      }
      if (assignment.status !== 'active') {
        throw Object.assign(
          new Error('Solo se pueden cerrar asignaciones activas'),
          { status: 409 }
        )
      }

      const newAssignmentStatus = action === 'complete' ? 'completed' : 'cancelled'
      const newRequestStatus = action === 'complete' ? 'completed' : 'cancelled'

      const [updatedAssignment] = await queryTx<Assignment>(
        client,
        `UPDATE assignments SET status = $1 WHERE id = $2 RETURNING *`,
        [newAssignmentStatus, id]
      )

      await queryTx(
        client,
        `UPDATE transport_requests SET status = $1 WHERE id = $2`,
        [newRequestStatus, assignment.request_id]
      )

      await queryTx(
        client,
        `UPDATE trucks SET status = 'available' WHERE id = $1`,
        [assignment.truck_id]
      )

      return updatedAssignment
    })

    const message = action === 'complete' ? 'Viaje completado exitosamente' : 'Viaje cancelado exitosamente'
    return NextResponse.json<ApiResponse<Assignment>>({ data: updated, message })
  } catch (error: any) {
    if (error?.status) {
      return NextResponse.json<ApiResponse>({ error: error.message }, { status: error.status })
    }
    console.error('[PATCH /api/assignments/[id]]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al actualizar la asignación' }, { status: 500 })
  }
}
