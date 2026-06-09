export const REQUEST_STATUS_LABELS: Record<string, string> = {
  pending:    'Pendiente',
  assigned:   'Asignada',
  in_transit: 'En Tránsito',
  completed:  'Completada',
  cancelled:  'Cancelada',
}

export const TRUCK_STATUS_LABELS: Record<string, string> = {
  available:   'Disponible',
  on_trip:     'En Viaje',
  maintenance: 'Mantenimiento',
  inactive:    'Inactivo',
}
