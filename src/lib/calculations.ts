export function calculateFuelCost(
  distanceKm: number,
  fuelConsumptionLPerKm: number,
  fuelPricePerLiter: number
): number {
  if (distanceKm <= 0 || fuelConsumptionLPerKm <= 0 || fuelPricePerLiter <= 0) {
    return 0
  }
  return distanceKm * fuelConsumptionLPerKm * fuelPricePerLiter
}

export function checkCapacity(
  cattleCount: number,
  truckMaxCapacity: number
): { sufficient: boolean; tripsRequired: number } {
  const tripsRequired = Math.ceil(cattleCount / truckMaxCapacity)
  return {
    sufficient: cattleCount <= truckMaxCapacity,
    tripsRequired,
  }
}

export function calculateHaversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c * 100) / 100
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180)
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-PY', {
    style: 'currency',
    currency: 'PYG',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}