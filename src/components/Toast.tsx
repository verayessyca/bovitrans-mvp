'use client'

import { useEffect } from 'react'

interface ToastProps {
  message: string
  type: 'success' | 'error' | 'warning'
  onClose: () => void
  duration?: number
}

export default function Toast({ message, type, onClose, duration = 3000 }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, duration)
    return () => clearTimeout(timer)
  }, [onClose, duration])

  return (
    <div className="toast-container">
      <div className={`toast toast-${type}`}>
        <span>
          {type === 'success' && '✅ '}
          {type === 'error'   && '❌ '}
          {type === 'warning' && '⚠️ '}
          {message}
        </span>
      </div>
    </div>
  )
}