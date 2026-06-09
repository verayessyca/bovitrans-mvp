    import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { Truck, CreateTruckInput, ApiResponse } from '@/lib/types'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')

    let sql = 'SELECT * FROM trucks'
    const params: any[] = []

    if (status) {
      sql += ' WHERE status = $1'
      params.push(status)
    }

    sql += ' ORDER BY created_at DESC'

    const trucks = await query<Truck>(sql, params)
    return NextResponse.json<ApiResponse<Truck[]>>({ data: trucks }, { status: 200 })
  } catch (error) {
    console.error('[GET /api/trucks]', error)
    return NextResponse.json<ApiResponse>(
      { error: 'Error al obtener los camiones' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: CreateTruckInput = await request.json()
    const { license_plate, max_capacity, fuel_consumption } = body

    if (!license_plate?.trim()) {
      return NextResponse.json<ApiResponse>(
        { error: 'La patente es obligatoria' },
        { status: 400 }
      )
    }
    if (!max_capacity || max_capacity <= 0) {
      return NextResponse.json<ApiResponse>(
        { error: 'La capacidad máxima debe ser mayor a 0' },
        { status: 400 }
      )
    }
    if (!fuel_consumption || fuel_consumption <= 0) {
      return NextResponse.json<ApiResponse>(
        { error: 'El consumo de combustible debe ser mayor a 0' },
        { status: 400 }
      )
    }

    const existing = await query(
      'SELECT id FROM trucks WHERE license_plate = $1',
      [license_plate.toUpperCase().trim()]
    )
    if (existing.length > 0) {
      return NextResponse.json<ApiResponse>(
        { error: 'La patente ya está registrada en el sistema' },
        { status: 409 }
      )
    }

    const [truck] = await query<Truck>(
      `INSERT INTO trucks (license_plate, max_capacity, fuel_consumption)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [license_plate.toUpperCase().trim(), max_capacity, fuel_consumption]
    )

    return NextResponse.json<ApiResponse<Truck>>(
      { data: truck, message: 'Camión registrado exitosamente' },
      { status: 201 }
    )
  } catch (error) {
    console.error('[POST /api/trucks]', error)
    return NextResponse.json<ApiResponse>(
      { error: 'Error al registrar el camión' },
      { status: 500 }
    )
  }
}