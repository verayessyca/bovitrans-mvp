export type TruckStatus = 'available' | 'on_trip' | 'maintenance' | 'inactive'
export type RequestStatus = 'pending' | 'assigned' | 'in_transit' | 'completed' | 'cancelled'
export type AssignmentStatus = 'active' | 'completed' | 'cancelled'

export interface Truck {
  id: string
  license_plate: string
  max_capacity: number
  fuel_consumption: number
  status: TruckStatus
  created_at: string
  updated_at: string
}

export interface TransportRequest {
  id: string
  client_name: string
  client_phone: string | null
  cattle_count: number
  origin_address: string
  origin_lat: number
  origin_lng: number
  destination_address: string
  destination_lat: number
  destination_lng: number
  distance_km: number | null
  status: RequestStatus
  notes: string | null
  created_at: string
  updated_at: string
  assignment?: Assignment
}

export interface Assignment {
  id: string
  request_id: string
  truck_id: string
  fuel_price_per_liter: number
  fuel_cost_total: number
  trips_required: number
  capacity_warning: boolean
  status: AssignmentStatus
  assigned_at: string
  updated_at: string
  truck?: Truck
  request?: TransportRequest
}

export interface Setting {
  key: string
  value: string
  updated_at: string
}

export interface DashboardStats {
  pending_requests: number
  available_trucks: number
  active_trips: number
  total_fuel_cost_today: number
}

export interface CreateTruckInput {
  license_plate: string
  max_capacity: number
  fuel_consumption: number
}

export interface CreateRequestInput {
  client_name: string
  client_phone?: string
  cattle_count: number
  origin_address: string
  origin_lat: number
  origin_lng: number
  destination_address: string
  destination_lat: number
  destination_lng: number
  distance_km?: number
  notes?: string
}

export interface CreateAssignmentInput {
  request_id: string
  truck_id: string
  fuel_price_per_liter: number
}

export interface ApiResponse<T = any> {
  data?: T
  error?: string
  message?: string
}