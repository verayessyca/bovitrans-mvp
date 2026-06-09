'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const navItems = [
  { href: '/dashboard', icon: '📊', label: 'Dashboard' },
  { href: '/fleet',     icon: '🚛', label: 'Flota' },
  { href: '/requests',  icon: '📋', label: 'Solicitudes' },
]

export default function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h1>BOVITRANS</h1>
        <p>Gestión de Transporte Ganadero</p>
      </div>
      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-item ${pathname.startsWith(item.href) ? 'active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
      <div style={{ padding: '16px 20px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)' }}>
          BoviTrans MVP v1.0
        </p>
      </div>
    </aside>
  )
}