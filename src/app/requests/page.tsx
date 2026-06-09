'use client'

import { useEffect, useState } from 'react'
import Sidebar from '@/components/Sidebar'
import Toast from '@/components/Toast'
import { TransportRequest } from '@/lib/types'

const statusLabel: Record<string, string> = {
  pending:    'Pendiente',
  assigned:   'Asignada',
  in_transit: 'En Tránsito',
  completed:  'Completada',
  cancelled:  'Cancelada',
}

export default function RequestsPage() {
  const [requests, setRequests] = useState<TransportRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const fetchRequests = () => {
    setLoading(true)
    fetch('/api/requests')
      .then(res => res.json())
      .then(json => setRequests(json.data ?? []))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchRequests() }, [])

  const handleCancel = async (id: string) => {
    if (!confirm('¿Cancelar esta solicitud?')) return
    try {
      const res = await fetch(`/api/requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      })
      const json = await res.json()
      if (!res.ok) {
        setToast({ message: json.error ?? 'Error al cancelar', type: 'error' })
        return
      }
      setToast({ message: 'Solicitud cancelada', type: 'success' })
      fetchRequests()
    } catch {
      setToast({ message: 'Error de conexión', type: 'error' })
    }
  }

  return (
    <div className="layout">
      <Sidebar />
      <main className="main">
        <div className="topbar">
          <h2>📋 Solicitudes de Transporte</h2>
          <a href="/requests/new" className="btn btn-primary">+ Nueva Solicitud</a>
        </div>

        <div className="page-content">
          <div className="card">
            <div className="card-header">
              <h3>Todas las Solicitudes</h3>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                {requests.length} solicitud{requests.length !== 1 ? 'es' : ''}
              </span>
            </div>

            {loading ? (
              <div className="loading">Cargando solicitudes...</div>
            ) : requests.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📋</div>
                <h3>No hay solicitudes registradas</h3>
                <p>Creá la primera solicitud de transporte</p>
                <a href="/requests/new" className="btn btn-primary">+ Nueva Solicitud</a>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Cliente</th>
                      <th>Ganado</th>
                      <th>Origen</th>
                      <th>Destino</th>
                      <th>Distancia</th>
                      <th>Fecha</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map(req => (
                      <tr key={req.id}>
                        <td>
                          <strong>{req.client_name}</strong>
                          {req.client_phone && (
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              {req.client_phone}
                            </p>
                          )}
                        </td>
                        <td>🐄 {req.cattle_count} cab.</td>
                        <td style={{ maxWidth: '140px', fontSize: '13px' }}>{req.origin_address}</td>
                        <td style={{ maxWidth: '140px', fontSize: '13px' }}>{req.destination_address}</td>
                        <td>{req.distance_km ? `${req.distance_km} km` : '—'}</td>
                        <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {new Date(req.created_at).toLocaleDateString('es-PY')}
                        </td>
                        <td>
                          <span className={`badge badge-${req.status}`}>
                            {statusLabel[req.status]}
                          </span>
                        </td>
                        <td>
                          {req.status === 'pending' && (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleCancel(req.id)}
                            >
                              Cancelar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  )
}
