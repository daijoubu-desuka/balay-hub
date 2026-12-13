export const peso = (n: number) => '₱' + Math.round(n).toLocaleString('en-PH')

export const pesoShort = (n: number) => peso(n)
export const formatNumber = (n: number) => n.toLocaleString('en-PH')

export const typeLabel: Record<string, string> = {
  condominium: 'Condominium Suite',
  'house-lot': 'House & Lot',
  townhouse: 'Townhouse / Duplex',
  commercial: 'Commercial / Office',
  land: 'Land',
  apartment: 'Apartment'
}

export const stageLabel: Record<string, string> = {
  rfo: 'Ready For Occupancy (RFO)',
  'pre-selling': 'Pre-selling (2025 - 2028)',
  resale: 'Secondary / Resale Market'
}
