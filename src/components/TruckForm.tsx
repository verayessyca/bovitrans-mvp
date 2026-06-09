'use client'

import { useState } from 'react'
import { CreateTruckInput, Truck } from '@/lib/types'

interface TruckFormProps {
  initialData?: Truck
  onSuccess: (truck: Truck) => void
  onCancel: () => void
}

export default function TruckForm({ initialData, onSuccess, onCancel }: TruckFormProps) {
  const [form, setForm] = useState<CreateTruckInput>({
    license_plate: initialData?.license_plate ?? '',
    max_capacity: initialData?.max_capacity ?? 0,
    fuel_consumption: initialData?.fuel_consumption ?? 0,
  })
  const [errors, setErrors] = useState<Partial<CreateTruckInput>>({})
  const [loading, setLoading] = useState(false)
  const [serverError, setServerError] = useState('')

  const validate = () => {
    const newErrors: any = {}
    if (!form.license_plate.trim()) newErrors.license_plate = 'La patente es obligatoria'
    if (!form.max_capacity || form.max_capacity <= 0) newErrors.max_capacity = 'Debe ser mayor a 0'
    if (!form.fuel_consumption || form.fuel_consumption <= 0) newErrors.fuel_consumption = 'Debe ser mayor a 0'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setLoading(true)
    setServerError('')

    try {
      const url    = initialData ? `/api/trucks/${initialData.id}` : '/api/trucks'
      const method = initialData ? 'PUT' : 'POST'

      const res  = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const json = await res.json()

      if (!res.ok) {
        setServerError(json.error ?? 'Error al guardar')
        return
      }

      onSuccess(json.data)
    } catch {
      setServerError('Error de conexión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      {serverError && (
        <div className="alert alert-danger" style={{ marginBottom: '16px' }}>
          ❌ {serverError}
        </div>
      )}

      <div className="form-group">
        <label className="form-label">Patente / Matrícula *</label>
        <input
          className="form-input"
          placeholder="Ej: BCD-123"
          value={form.license_plate}
          onChange={e => setForm({ ...form, license_plate: e.target.value.toUpperCase() })}
        />
        {errors.license_plate && <p className="form-error">{errors.license_plate}</p>}
      </div>

      <div className="form-grid-2">
        <div className="form-group">
          <label className="form-label">Capacidad Máxima (cabezas) *</label>
          <input
            className="form-input"
            type="number"
            min="1"
            placeholder="Ej: 30"
            value={form.max_capacity || ''}
            onChange={e => setForm({ ...form, max_capacity: Number(e.target.value) })}
          />
          {errors.max_capacity && <p className="form-error">{String(errors.max_capacity)}</p>}
        </div>

        <div className="form-group">
          <label className="form-label">Consumo (L/Km) *</label>
          <input
            className="form-input"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Ej: 0.35"
            value={form.fuel_consumption || ''}
            onChange={e => setForm({ ...form, fuel_consumption: Number(e.target.value) })}
          />
          {errors.fuel_consumption && <p className="form-error">{String(errors.fuel_consumption)}</p>}
        </div>
      </div>

      <div className="modal-footer" style={{ padding: 0, marginTop: '8px' }}>
        <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>
          Cancelar
        </button>
        <button className="btn btn-primary" onClick={handleSubmit} disabled={loading}>
          {loading ? 'Guardando...' : initialData ? 'Actualizar' : 'Registrar Camión'}
        </button>
      </div>
    </div>
  )
}