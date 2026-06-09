'use client'

import { useEffect, useState } from 'react'
import Sidebar from '@/components/Sidebar'
import StatsCards from '@/components/StatsCards'
import AssignmentPanel from '@/components/AssignmentPanel'
import Toast from '@/components/Toast'
import { TransportRequest } from '@/lib/types'

const statusLabel: Record<string, string> = {
  pending:    'Pendiente',
  assigned:   'Asignada',
  in_transit: 'En Tránsito',
  completed:  'Completada',
  cancelled:  'Cancelada',
}

export default function DashboardPage() {
  const [requests, setRequests] = useState<TransportRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('')
  const [selectedRequest, setSelectedRequest] = useState<TransportRequest | null>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null)

  const fetchRequests = () => {
    setLoading(true)
    const url = filterStatus ? `/api/requests?status=${filterStatus}` : '/api/requests'
    fetch(url)
      .then(res => res.json())
      .then(json => setRequests(json.data ?? []))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchRequests() }, [filterStatus])

  const handleAssignSuccess = () => {
    setSelectedRequest(null)
    setToast({ message: 'Camión asignado exitosamente', type: 'success' })
    fetchRequests()
  }

  return (
    <div className="layout">
      <Sidebar />
      <main className="main">
        <div className="topbar">
          <h2>📊 Dashboard</h2>
          <select
            className="form-select"
            style={{ width: '180px' }}
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
          >
            <option value="">Todos los estados</option>
            <option value="pending">Pendientes</option>
            <option value="assigned">Asignadas</option>
            <option value="in_transit">En Tránsito</option>
            <option value="completed">Completadas</option>
            <option value="cancelled">Canceladas</option>
          </select>
        </div>

        <div className="page-content">
          <StatsCards />

          <div className="card">
            <div className="card-header">
              <h3>Solicitudes de Transporte</h3>
              <a href="/requests/new" className="btn btn-primary btn-sm">
                + Nueva Solicitud
              </a>
            </div>

            {loading ? (
              <div className="loading">Cargando solicitudes...</div>
            ) : requests.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📋</div>
                <h3>No hay solicitudes</h3>
                <p>Aún no se registraron solicitudes de transporte</p>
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
                            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{req.client_phone}</p>
                          )}
                        </td>
                        <td>🐄 {req.cattle_count} cab.</td>
                        <td style={{ maxWidth: '160px', fontSize: '13px' }}>{req.origin_address}</td>
                        <td style={{ maxWidth: '160px', fontSize: '13px' }}>{req.destination_address}</td>
                        <td>{req.distance_km ? `${req.distance_km} km` : '—'}</td>
                        <td>
                          <span className={`badge badge-${req.status}`}>
                            {statusLabel[req.status]}
                          </span>
                        </td>
                        <td>
                          {req.status === 'pending' && (
                            <button
                              className="btn btn-accent btn-sm"
                              onClick={() => setSelectedRequest(req)}
                            >
                              Asignar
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

      {/* Modal de asignación */}
      {selectedRequest && (
        <div className="modal-overlay" onClick={() => setSelectedRequest(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🚛 Asignar Camión</h3>
              <button
                onClick={() => setSelectedRequest(null)}
                style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}
              >×</button>
            </div>
            <div className="modal-body">
              <AssignmentPanel
                request={selectedRequest}
                onSuccess={handleAssignSuccess}
                onCancel={() => setSelectedRequest(null)}
              />
            </div>
          </div>
        </div>
      )}

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  )
}