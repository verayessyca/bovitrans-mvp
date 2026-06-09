'use client'

import { useEffect, useState } from 'react'
import { Truck, TransportRequest, ApiResponse, Assignment } from '@/lib/types'
import { calculateFuelCost, checkCapacity, formatCurrency } from '@/lib/calculations'

interface AssignmentPanelProps {
  request: TransportRequest
  onSuccess: () => void
  onCancel: () => void
}

export default function AssignmentPanel({ request, onSuccess, onCancel }: AssignmentPanelProps) {
  const [trucks, setTrucks] = useState<Truck[]>([])
  const [selectedTruck, setSelectedTruck] = useState<Truck | null>(null)
  const [fuelPrice, setFuelPrice] = useState<number>(1850)
  const [loading, setLoading] = useState(false)
  const [loadingTrucks, setLoadingTrucks] = useState(true)
  const [serverError, setServerError] = useState('')

  useEffect(() => {
    fetch('/api/trucks?status=available')
      .then(res => res.json())
      .then(json => setTrucks(json.data ?? []))
      .finally(() => setLoadingTrucks(false))

    fetch('/api/settings')
      .then(res => res.json())
      .then(json => {
        const priceSetting = json.data?.find((s: any) => s.key === 'fuel_price_per_liter')
        if (priceSetting) setFuelPrice(Number(priceSetting.value))
      })
  }, [])

  const distanceKm = request.distance_km ?? 0

  const fuelCost = selectedTruck
    ? calculateFuelCost(distanceKm, selectedTruck.fuel_consumption, fuelPrice)
    : 0

  const capacityCheck = selectedTruck
    ? checkCapacity(request.cattle_count, selectedTruck.max_capacity)
    : null

  const handleAssign = async () => {
    if (!selectedTruck) return
    if (!fuelPrice || fuelPrice <= 0) {
      setServerError('El precio de combustible debe ser mayor a 0')
      return
    }
    setLoading(true)
    setServerError('')

    try {
      const res = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: request.id,
          truck_id: selectedTruck.id,
          fuel_price_per_liter: fuelPrice,
        }),
      })
      const json: ApiResponse<Assignment> = await res.json()

      if (!res.ok) {
        setServerError(json.error ?? 'Error al asignar')
        return
      }

      onSuccess()
    } catch {
      setServerError('Error de conexión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      {serverError && (
        <div className="alert alert-danger">❌ {serverError}</div>
      )}

      {/* Info de la solicitud */}
      <div style={{ background: 'var(--bg)', borderRadius: 'var(--radius-sm)', padding: '14px', marginBottom: '20px' }}>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '6px' }}>Solicitud de transporte</p>
        <p style={{ fontWeight: 600 }}>{request.client_name}</p>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          🐄 {request.cattle_count} cabezas &nbsp;·&nbsp; 📍 {distanceKm} km
        </p>
      </div>

      {/* Selector de camión */}
      <div className="form-group">
        <label className="form-label">Seleccionar Camión Disponible *</label>
        {loadingTrucks ? (
          <p style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Cargando camiones...</p>
        ) : trucks.length === 0 ? (
          <div className="alert alert-warning">⚠️ No hay camiones disponibles en este momento</div>
        ) : (
          <select
            className="form-select"
            value={selectedTruck?.id ?? ''}
            onChange={e => {
              const truck = trucks.find(t => t.id === e.target.value) ?? null
              setSelectedTruck(truck)
            }}
          >
            <option value="">-- Seleccionar camión --</option>
            {trucks.map(truck => (
              <option key={truck.id} value={truck.id}>
                {truck.license_plate} — Cap: {truck.max_capacity} cab. — {truck.fuel_consumption} L/Km
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Precio de combustible */}
      <div className="form-group">
        <label className="form-label">Precio Combustible (₲/Litro)</label>
        <input
          className="form-input"
          type="number"
          min="1"
          value={fuelPrice}
          onChange={e => setFuelPrice(Number(e.target.value))}
        />
      </div>

      {/* Alerta de capacidad */}
      {capacityCheck && !capacityCheck.sufficient && (
        <div className="alert alert-warning">
          <div>
            <strong>⚠️ Capacidad insuficiente</strong>
            <p style={{ marginTop: '4px', fontSize: '13px' }}>
              El camión tiene capacidad para <strong>{selectedTruck!.max_capacity}</strong> cabezas,
              pero se solicitan <strong>{request.cattle_count}</strong>.
              Se necesitarían <strong>{capacityCheck.tripsRequired} viajes</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Cálculo de combustible */}
      {selectedTruck && (
        <div className="fuel-calc">
          <p className="fuel-calc-title">⛽ Cálculo de Combustible</p>
          <div className="fuel-calc-row">
            <span>Distancia</span>
            <span>{distanceKm} km</span>
          </div>
          <div className="fuel-calc-row">
            <span>Consumo del vehículo</span>
            <span>{selectedTruck.fuel_consumption} L/km</span>
          </div>
          <div className="fuel-calc-row">
            <span>Precio por litro</span>
            <span>{formatCurrency(fuelPrice)}</span>
          </div>
          <div className="fuel-calc-total">
            <span>Costo Total</span>
            <span>{formatCurrency(fuelCost)}</span>
          </div>
        </div>
      )}

      <div className="modal-footer" style={{ padding: 0, marginTop: '20px' }}>
        <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>
          Cancelar
        </button>
        <button
          className="btn btn-accent"
          onClick={handleAssign}
          disabled={loading || !selectedTruck}
        >
          {loading ? 'Asignando...' : 'Confirmar Asignación'}
        </button>
      </div>
    </div>
  )
}