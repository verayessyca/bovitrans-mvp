    import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { Setting, ApiResponse } from '@/lib/types'

export async function GET() {
  try {
    const settings = await query<Setting>('SELECT * FROM settings ORDER BY key')
    return NextResponse.json<ApiResponse<Setting[]>>({ data: settings })
  } catch (error) {
    console.error('[GET /api/settings]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al obtener configuración' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { key, value } = await request.json()

    if (!key?.trim() || value == null) {
      return NextResponse.json<ApiResponse>(
        { error: 'key y value son obligatorios' },
        { status: 400 }
      )
    }

    const [setting] = await query<Setting>(
      `INSERT INTO settings (key, value)
       VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
       RETURNING *`,
      [key.trim(), String(value)]
    )

    return NextResponse.json<ApiResponse<Setting>>({ data: setting })
  } catch (error) {
    console.error('[PUT /api/settings]', error)
    return NextResponse.json<ApiResponse>({ error: 'Error al actualizar configuración' }, { status: 500 })
  }
}