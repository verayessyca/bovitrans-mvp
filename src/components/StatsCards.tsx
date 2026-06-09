    'use client'

import { useEffect, useState } from 'react'
import { DashboardStats } from '@/lib/types'
import { formatCurrency } from '@/lib/calculations'

export default function StatsCards() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetch('/api/stats')
      .then(res => res.json())
      .then(json => setStats(json.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="stats-grid">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="stat-card">
            <div style={{ width: '100%', height: '60px', background: '#f0f0f0', borderRadius: '8px' }} />
          </div>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="alert alert-warning" style={{ marginBottom: '24px' }}>
        ⚠️ No se pudieron cargar las estadísticas. Verificá la conexión.
      </div>
    )
  }

  const cards = [
    {
      icon: '📋',
      iconClass: 'yellow',
      label: 'Solicitudes Pendientes',
      value: stats?.pending_requests ?? 0,
    },
    {
      icon: '🚛',
      iconClass: 'green',
      label: 'Camiones Disponibles',
      value: stats?.available_trucks ?? 0,
    },
    {
      icon: '🛣️',
      iconClass: 'blue',
      label: 'Viajes Activos',
      value: stats?.active_trips ?? 0,
    },
    {
      icon: '⛽',
      iconClass: 'brown',
      label: 'Costo Combustible Hoy',
      value: formatCurrency(stats?.total_fuel_cost_today ?? 0),
    },
  ]

  return (
    <div className="stats-grid">
      {cards.map((card, i) => (
        <div key={i} className="stat-card">
          <div className={`stat-icon ${card.iconClass}`}>
            {card.icon}
          </div>
          <div className="stat-info">
            <p>{card.label}</p>
            <h3>{card.value}</h3>
          </div>
        </div>
      ))}
    </div>
  )
}