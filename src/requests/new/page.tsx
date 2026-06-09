'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import Toast from '@/components/Toast'
import { CreateRequestInput } from '@/lib/types'
import { calculateHaversineDistance } from '@/lib/calculations'

export default function NewRequestPage() {
  const router = useRouter()
  const mapRef = useRef<any>(null)
  const leafletRef = useRef<any>(null)
  const originMarkerRef = useRef<any>(null)
  const destMarkerRef = useRef<any>(null)
  const polylineRef = useRef<any>(null)

  const [form, setForm] = useState<CreateRequestInput>({
    client_name: '',
    client_phone: '',
    cattle_count: 0,
    origin_address: '',
    origin_lat: 0,
    origin_lng: 0,
    destination_address: '',
    destination_lat: 0,
    destination_lng: 0,
    notes: '',
  })

  const [selectingPoint, setSelectingPoint] = useState<'origin' | 'destination' | null>(null)
  const [distanceKm, setDistanceKm] = useState<number | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return

    import('leaflet').then(L => {
      leafletRef.current = L.default ?? L

      // Fix de íconos de Leaflet en Next.js
      delete (L.default.Icon.Default.prototype as any)._getIconUrl
      L.default.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      })

      if (mapRef.current) return

      const map = L.default.map('map').setView([-23.4, -57.6], 6)
      L.default.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(map)

      map.on('click', (e: any) => {
        const { lat, lng } = e.latlng

        if (selectingPointRef.current === 'origin') {
          if (originMarkerRef.current) originMarkerRef.current.remove()
          originMarkerRef.current = L.default.marker([lat, lng])
            .addTo(map)
            .bindPopup('📍 Origen').openPopup()
          setForm(prev => ({ ...prev, origin_lat: lat, origin_lng: lng, origin_address: `${lat.toFixed(4)}, ${lng.toFixed(4)}` }))
          setSelectingPoint(null)
          selectingPointRef.current = null
        } else if (selectingPointRef.current === 'destination') {
          if (destMarkerRef.current) destMarkerRef.current.remove()
          destMarkerRef.current = L.default.marker([lat, lng])
            .addTo(map)
            .bindPopup('🏁 Destino').openPopup()
          setForm(prev => ({ ...prev, destination_lat: lat, destination_lng: lng, destination_address: `${lat.toFixed(4)}, ${lng.toFixed(4)}` }))
          setSelectingPoint(null)
          selectingPointRef.current = null
        }
      })

      mapRef.current = map
    })
  }, [])

  const selectingPointRef = useRef<'origin' | 'destination' | null>(null)

  useEffect(() => {
    selectingPointRef.current = selectingPoint
  }, [selectingPoint])

  useEffect(() => {
    if (!form.origin_lat || !form.destination_lat) return
    const dist = calculateHaversineDistance(
      form.origin_lat, form.origin_lng,
      form.destination_lat, form.destination_lng
    )
    setDistanceKm(dist)
    setForm(prev => ({ ...prev, distance_km: dist }))

    // Trazar polilínea
    if (mapRef.current && leafletRef.current) {
      if (polylineRef.current) polylineRef.current.remove()
      polylineRef.current = leafletRef.current.polyline(
        [[form.origin_lat, form.origin_lng], [form.destination_lat, form.destination_lng]],
        { color: '#1a5c2a', weight: 3, dashArray: '8, 4' }
      ).addTo(mapRef.current)
      mapRef.current.fitBounds(polylineRef.current.getBounds(), { padding: [40, 40] })
    }
  }, [form.origin_lat, form.origin_lng, form.destination_lat, form.destination_lng])

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!form.client_name.trim()) newErrors.client_name = 'El nombre del cliente es obligatorio'
    if (!form.cattle_count || form.cattle_count <= 0) newErrors.cattle_count = 'Debe ser mayor a 0'
    if (!form.origin_lat) newErrors.origin = 'Seleccioná el punto de origen en el mapa'
    if (!form.destination_lat) newErrors.destination = 'Seleccioná el punto de destino en el mapa'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setLoading(true)
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const json = await res.json()
      if (!res.ok) {
        setToast({ message: json.error ?? 'Error al guardar', type: 'error' })
        return
      }
      setToast({ message: 'Solicitud registrada exitosamente', type: 'success' })
      setTimeout(() => router.push('/dashboard'), 1500)
    } catch {
      setToast({ message: 'Error de conexión', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="layout">
      <Sidebar />
      <main className="main">
        <div className="topbar">
          <h2>📋 Nueva Solicitud de Transporte</h2>
          <a href="/dashboard" className="btn btn-secondary btn-sm">← Volver</a>
        </div>

        <div className="page-content">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>

            {/* Formulario */}
            <div className="card">
              <div className="card-header"><h3>Datos de la Solicitud</h3></div>
              <div className="card-body">

                <div className="form-group">
                  <label className="form-label">Cliente *</label>
                  <input className="form-input" placeholder="Nombre del cliente o empresa"
                    value={form.client_name}
                    onChange={e => setForm({ ...form, client_name: e.target.value })} />
                  {errors.client_name && <p className="form-error">{errors.client_name}</p>}
                </div>

                <div className="form-group">
                  <label className="form-label">Teléfono</label>
                  <input className="form-input" placeholder="+595 981 000000"
                    value={form.client_phone}
                    onChange={e => setForm({ ...form, client_phone: e.target.value })} />
                </div>

                <div className="form-group">
                  <label className="form-label">Cantidad de Ganado (cabezas) *</label>
                  <input className="form-input" type="number" min="1" placeholder="Ej: 25"
                    value={form.cattle_count || ''}
                    onChange={e => setForm({ ...form, cattle_count: Number(e.target.value) })} />
                  {errors.cattle_count && <p className="form-error">{errors.cattle_count}</p>}
                </div>

                <div className="form-group">
                  <label className="form-label">Notas adicionales</label>
                  <textarea className="form-textarea" rows={3} placeholder="Observaciones del traslado..."
                    value={form.notes}
                    onChange={e => setForm({ ...form, notes: e.target.value })} />
                </div>

                {/* Puntos seleccionados */}
                <div style={{ background: 'var(--bg)', borderRadius: 'var(--radius-sm)', padding: '14px', marginBottom: '16px' }}>
                  <p style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px', color: 'var(--text-secondary)' }}>
                    📍 Puntos de Ruta
                  </p>
                  <div style={{ marginBottom: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px' }}>
                        {form.origin_lat ? `✅ Origen: ${form.origin_lat.toFixed(4)}, ${form.origin_lng.toFixed(4)}` : '⭕ Origen no seleccionado'}
                      </span>
                      <button className="btn btn-secondary btn-sm"
                        onClick={() => setSelectingPoint('origin')}
                        style={{ background: selectingPoint === 'origin' ? 'var(--primary)' : '', color: selectingPoint === 'origin' ? 'white' : '' }}>
                        {selectingPoint === 'origin' ? 'Hacé clic en el mapa...' : 'Seleccionar'}
                      </button>
                    </div>
                    {errors.origin && <p className="form-error">{errors.origin}</p>}
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px' }}>
                        {form.destination_lat ? `✅ Destino: ${form.destination_lat.toFixed(4)}, ${form.destination_lng.toFixed(4)}` : '⭕ Destino no seleccionado'}
                      </span>
                      <button className="btn btn-secondary btn-sm"
                        onClick={() => setSelectingPoint('destination')}
                        style={{ background: selectingPoint === 'destination' ? 'var(--primary)' : '', color: selectingPoint === 'destination' ? 'white' : '' }}>
                        {selectingPoint === 'destination' ? 'Hacé clic en el mapa...' : 'Seleccionar'}
                      </button>
                    </div>
                    {errors.destination && <p className="form-error">{errors.destination}</p>}
                  </div>
                  {distanceKm && (
                    <p style={{ marginTop: '10px', fontSize: '13px', fontWeight: 600, color: 'var(--primary)' }}>
                      📏 Distancia calculada: {distanceKm} km
                    </p>
                  )}
                </div>

                <button className="btn btn-primary" style={{ width: '100%' }}
                  onClick={handleSubmit} disabled={loading}>
                  {loading ? 'Guardando...' : '✅ Registrar Solicitud'}
                </button>
              </div>
            </div>

            {/* Mapa */}
            <div className="card">
              <div className="card-header">
                <h3>🗺️ Mapa de Ruta</h3>
                {selectingPoint && (
                  <span style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: 500 }}>
                    Hacé clic para marcar el {selectingPoint === 'origin' ? 'origen' : 'destino'}
                  </span>
                )}
              </div>
              <div style={{ height: '500px' }}>
                <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
                <div id="map" style={{ height: '100%', width: '100%', borderRadius: '0 0 10px 10px' }} />
              </div>
            </div>
          </div>
        </div>
      </main>

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  )
}