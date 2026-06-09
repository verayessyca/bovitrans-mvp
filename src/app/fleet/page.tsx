'use client'

import { useEffect, useState } from 'react'
import Sidebar from '@/components/Sidebar'
import TruckForm from '@/components/TruckForm'
import Toast from '@/components/Toast'
import { Truck } from '@/lib/types'

const statusLabel: Record<string, string> = {
  available:   'Disponible',
  on_trip:     'En Viaje',
  maintenance: 'Mantenimiento',
  inactive:    'Inactivo',
}

export default function FleetPage() {
  const [trucks, setTrucks] = useState<Truck[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingTruck, setEditingTruck] = useState<Truck | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null)

  const fetchTrucks = () => {
    setLoading(true)
    fetch('/api/trucks')
      .then(res => res.json())
      .then(json => setTrucks(json.data ?? []))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchTrucks() }, [])

  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar este camión?')) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/trucks/${id}`, { method: 'DELETE' })
      const json = await res.json()
      if (!res.ok) {
        setToast({ message: json.error ?? 'Error al eliminar', type: 'error' })
        return
      }
      setToast({ message: 'Camión eliminado exitosamente', type: 'success' })
      fetchTrucks()
    } catch {
      setToast({ message: 'Error de conexión', type: 'error' })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="layout">
      <Sidebar />
      <main className="main">
        <div className="topbar">
          <h2>🚛 Flota de Camiones</h2>
          <button
            className="btn btn-primary"
            onClick={() => { setEditingTruck(null); setShowForm(true) }}
          >
            + Registrar Camión
          </button>
        </div>

        <div className="page-content">
          <div className="card">
            <div className="card-header">
              <h3>Vehículos Registrados</h3>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                {trucks.length} camión{trucks.length !== 1 ? 'es' : ''}
              </span>
            </div>

            {loading ? (
              <div className="loading">Cargando flota...</div>
            ) : trucks.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🚛</div>
                <h3>Sin camiones registrados</h3>
                <p>Registrá tu primer vehículo para comenzar</p>
                <button
                  className="btn btn-primary"
                  onClick={() => setShowForm(true)}
                >
                  + Registrar Camión
                </button>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Patente</th>
                      <th>Capacidad</th>
                      <th>Consumo</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trucks.map(truck => (
                      <tr key={truck.id}>
                        <td>
                          <strong style={{ fontFamily: 'monospace', fontSize: '15px' }}>
                            {truck.license_plate}
                          </strong>
                        </td>
                        <td>🐄 {truck.max_capacity} cabezas</td>
                        <td>⛽ {truck.fuel_consumption} L/km</td>
                        <td>
                          <span className={`badge badge-${truck.status}`}>
                            {statusLabel[truck.status]}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => { setEditingTruck(truck); setShowForm(true) }}
                            >
                              ✏️ Editar
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(truck.id)}
                              disabled={deletingId === truck.id}
                            >
                              🗑️ Eliminar
                            </button>
                          </div>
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

      {/* Modal formulario */}
      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingTruck ? '✏️ Editar Camión' : '🚛 Registrar Camión'}</h3>
              <button
                onClick={() => setShowForm(false)}
                style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}
              >×</button>
            </div>
            <div className="modal-body">
              <TruckForm
                initialData={editingTruck ?? undefined}
                onSuccess={(truck) => {
                  setShowForm(false)
                  setToast({
                    message: editingTruck ? 'Camión actualizado' : 'Camión registrado exitosamente',
                    type: 'success'
                  })
                  fetchTrucks()
                }}
                onCancel={() => setShowForm(false)}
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