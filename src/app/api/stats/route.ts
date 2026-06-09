import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/lib/db'
import { DashboardStats, ApiResponse } from '@/lib/types'

export async function GET(_request: NextRequest) {
  try {
    const stats = await queryOne<DashboardStats>(`
      SELECT
        (SELECT COUNT(*) FROM transport_requests WHERE status = 'pending')::int      AS pending_requests,
        (SELECT COUNT(*) FROM trucks             WHERE status = 'available')::int    AS available_trucks,
        (SELECT COUNT(*) FROM transport_requests WHERE status IN ('assigned', 'in_transit'))::int AS active_trips,
        COALESCE((
          SELECT SUM(fuel_cost_total)
          FROM assignments
          WHERE status = 'active'
            AND assigned_at::date = CURRENT_DATE
        ), 0)::numeric AS total_fuel_cost_today
    `)

    return NextResponse.json<ApiResponse<DashboardStats>>({ data: stats! })
  } catch (error) {
    console.error('[GET /api/stats]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al obtener estadísticas' }, { status: 500 })
  }
}