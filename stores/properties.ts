import { defineStore } from 'pinia'
import { apiRequest, apiRequestAllPages } from '~/utils/api'

export interface Property {
  id: string; title: string; listing: 'sale' | 'rent'; type: string; price: number
  location: string; beds: number; baths: number; sqm: number; lot: number | null
  stage: string; status: 'available' | 'reserved' | 'sold' | 'rented'; hoa: number; development: boolean
  badge: string; tag: string; note: string | null; features: string[]
  agent: { id: string; name: string; initials: string; prcVerified: boolean }; images: string[]; description: string; cta: string | null
  imageRecords?: PropertyImageRecord[]
  address?: PropertyAddress
  typeId?: number
  amenityIds?: number[]
  developmentId?: number | null
  turnoverStage?: 'pre_selling' | 'ready_for_occupancy' | 'resale' | null
  reservationFee?: number | null
  moderationStatus?: string
  moderationNote?: string | null
  views?: number
  inquiries?: number
  createdAt?: string
}

export interface PropertyImageRecord {
  id: number
  propertyId: number
  imageUrl: string
  caption: string | null
  isPrimary: boolean
  sortOrder: number
}

export interface PropertyAddress {
  street: string
  barangay: string | null
  locality: string | null
  city: string
  province: string
  postalCode?: string
}
export interface Appointment {
  id: number
  propertyId: string
  agentId: string
  title: string
  scheduledAt: string
  notes: string
  status: string
  clientName: string
  clientPhone: string
  location: string
}

interface ApiAppointment {
  id: number
  propertyId: number
  scheduledAt: string
  notes?: string | null
  status: string
  property?: { title?: string; location?: string; agentId?: number }
  client?: { firstName?: string; lastName?: string; phone?: string | null }
}

const mapAppointment = (appointment: ApiAppointment): Appointment => {
  const property = usePropertyStore().items.find(item => item.id === String(appointment.propertyId))
  const status = appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)
  return {
    id: appointment.id,
    propertyId: String(appointment.propertyId),
    agentId: String(appointment.property?.agentId ?? ''),
    title: appointment.property?.title || property?.title || 'Property viewing',
    scheduledAt: appointment.scheduledAt,
    notes: appointment.notes || '',
    status,
    clientName: [appointment.client?.firstName, appointment.client?.lastName].filter(Boolean).join(' ') || 'Client',
    clientPhone: appointment.client?.phone || '',
    location: appointment.property?.location || property?.location || 'Butuan City'
  }
}

interface ApiProperty {
  id: number
  slug: string
  title: string
  description: string
  price: number
  listingType: 'sale' | 'rent'
  status: 'available' | 'reserved' | 'sold' | 'rented'
  isNewDevelopment: boolean
  turnoverStage?: 'pre_selling' | 'ready_for_occupancy' | 'resale' | null
  bedrooms: number
  bathrooms: number
  floorAreaSqm?: number | null
  lotAreaSqm?: number | null
  hoaDuesPerSqm?: number | null
  tagline?: string | null
  badge?: string | null
  location: string
  isFavorite?: boolean
  agent: { id: number | string; name: string; initials?: string; prcVerified?: boolean }
  type: { id?: number; key: string; name: string }
  amenities: { id: number; name: string }[]
  primaryImageUrl?: string | null
  images: PropertyImageRecord[]
  address?: PropertyAddress
  reservationFee?: number | null
  developmentId?: number | null
  moderationStatus?: string
  moderationNote?: string | null
  viewCount?: number
  inquiryCount?: number
  createdAt?: string
}

export interface PropertyType {
  id: number
  name: string
  key: string
}

export interface PropertyAmenity {
  id: number
  name: string
}

export interface PropertyDevelopment {
  id: number
  name: string
  stage: 'pre_selling' | 'ready_for_occupancy'
}

export interface PropertyStats {
  activeListings: number
  forSale: number
  forRent: number
  neighborhoods: number
  startingPrice: number
  startingRent: number
  propertyTypes: number
  commercialCount: number
  developments: number
  verifiedAgents: number
}

const imageFromApi = (image: PropertyImageRecord): PropertyImageRecord => ({
  id: image.id,
  propertyId: image.propertyId,
  imageUrl: image.imageUrl,
  caption: image.caption,
  isPrimary: image.isPrimary,
  sortOrder: image.sortOrder
})

const withImageRecords = (property: Property, imageRecords: PropertyImageRecord[]): Property => {
  const sorted = [...imageRecords].sort((a, b) => a.sortOrder - b.sortOrder)
  return {
    ...property,
    imageRecords: sorted,
    images: sorted.map(image => image.imageUrl)
  }
}

const mapProperty = (property: ApiProperty): Property => {
  const imageRecords = (property.images || []).map(imageFromApi).sort((a, b) => a.sortOrder - b.sortOrder)
  const imageList = imageRecords.map(image => image.imageUrl).filter(Boolean)
  if (!imageList.length && property.primaryImageUrl) imageList.push(property.primaryImageUrl)
  const stage = property.turnoverStage === 'pre_selling'
    ? 'pre-selling'
    : property.turnoverStage === 'ready_for_occupancy'
      ? 'rfo'
      : 'resale'

  return {
    id: String(property.id),
    title: property.title,
    listing: property.listingType,
    type: property.type.key,
    price: property.price,
    location: property.location,
    beds: property.bedrooms,
    baths: property.bathrooms,
    sqm: property.floorAreaSqm ?? 0,
    lot: property.lotAreaSqm ?? null,
    stage,
    turnoverStage: property.turnoverStage,
    status: property.status,
    hoa: property.hoaDuesPerSqm ?? 0,
    development: property.isNewDevelopment,
    badge: property.badge || (property.isNewDevelopment ? 'New development' : ''),
    tag: property.tagline || '',
    note: null,
    features: property.amenities.map(amenity => amenity.name),
    amenityIds: property.amenities.map(amenity => amenity.id),
    agent: {
      id: String(property.agent.id),
      name: property.agent.name,
      initials: property.agent.initials || property.agent.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase(),
      prcVerified: !!property.agent.prcVerified
    },
    images: imageList,
    imageRecords,
    description: property.description,
    cta: null,
    address: property.address,
    typeId: property.typeId ?? property.type.id,
    developmentId: property.developmentId,
    reservationFee: property.reservationFee,
    moderationStatus: property.moderationStatus,
    moderationNote: property.moderationNote,
    views: property.viewCount ?? 0,
    inquiries: property.inquiryCount ?? 0,
    createdAt: property.createdAt
  }
}

export const BOUNDS = {
  sale: { min: 1_000_000, max: 100_000_000, step: 500_000 },
  rent: { min: 5_000, max: 200_000, step: 1_000 }
}
export const LOCATIONS = ['Baan Riverside', 'Libertad', 'Villa Kananga', 'Bancasi', 'J.C. Aquino Avenue', 'Ampayon', 'Taguibo', 'Langihan', 'Doongan', 'Ong Yiu', 'Agao']

const freshFilters = (mode: 'sale' | 'rent' = 'sale') => ({
  mode,
  query: '',
  location: 'all',
  type: 'all',
  minPrice: BOUNDS[mode].min,
  maxPrice: BOUNDS[mode].max,
  beds: 'any',
  baths: 0,
  minSqm: null as number | null,
  maxSqm: null as number | null,
  stages: [] as string[],
  hoaMax: 0
})

export const usePropertyStore = defineStore('properties', {
  state: () => ({
    items: [] as Property[],
    myListings: [] as Property[],
    reviewQueue: [] as Property[],
    propertyTypes: [] as PropertyType[],
    amenities: [] as PropertyAmenity[],
    developments: [] as PropertyDevelopment[],
    catalogError: '',
    listingsError: '',
    reviewQueueError: '',
    loaded: false,
    loading: false,
    error: '' as string,
    stats: null as PropertyStats | null,
    statsLoading: false,
    statsError: '',
    filters: freshFilters(),
    preset: { mode: 'sale' as 'sale' | 'rent', type: 'all', developmentOnly: false },
    sort: 'price-desc',
    view: 'grid' as 'grid' | 'list',
    page: 1,
    pageSize: 6,
    saved: [] as string[],
    favorites: [] as Property[],
    favoritesError: '',
    appointmentsError: '',
    appointments: [] as Appointment[]
  }),
  getters: {
    bounds: s => BOUNDS[s.filters.mode],
    byId: s => (id: string) => s.items.find(i => i.id === id),
    chips(s): { key: string; label: string }[] {
      const f = s.filters
      const b = BOUNDS[f.mode]
      const out: { key: string; label: string }[] = []
      if (f.query.trim()) out.push({ key: 'query', label: `“${f.query.trim()}”` })
      if (f.location !== 'all') out.push({ key: 'location', label: f.location })
      if (f.type !== 'all') out.push({ key: 'type', label: typeLabel[f.type] })
      if (f.minPrice !== b.min || f.maxPrice !== b.max) out.push({ key: 'price', label: `${peso(f.minPrice)} – ${peso(f.maxPrice)}${f.maxPrice === b.max ? '+' : ''}` })
      if (f.beds !== 'any') out.push({ key: 'beds', label: f.beds === 'studio' ? 'Studio' : f.beds === '4' ? '4+ bedrooms' : `${f.beds} bedroom${f.beds === '1' ? '' : 's'}` })
      if (f.baths) out.push({ key: 'baths', label: `${f.baths}+ bathrooms` })
      if (f.minSqm !== null || f.maxSqm !== null) out.push({ key: 'sqm', label: `${f.minSqm ?? 0}–${f.maxSqm ?? '∞'} sqm` })
      f.stages.forEach(st => out.push({ key: 'stage:' + st, label: stageLabel[st].replace(/ \(.*\)/, '') }))
      if (f.hoaMax) out.push({ key: 'hoa', label: `HOA ≤ ₱${f.hoaMax}/sqm` })
      return out
    },
    filtered(s): Property[] {
      const f = s.filters
      const q = f.query.trim().toLowerCase()
      let list = s.items.filter(p => {
        if (p.listing !== f.mode) return false
        if (s.preset.developmentOnly && !p.development) return false
        if (f.location !== 'all' && p.location !== f.location) return false
        if (f.type !== 'all' && p.type !== f.type) return false
        const b = BOUNDS[f.mode]
        if (p.price < f.minPrice) return false
        if (f.maxPrice < b.max && p.price > f.maxPrice) return false
        if (f.beds === 'studio' && p.beds !== 0) return false
        if (f.beds !== 'any' && f.beds !== 'studio') {
          const n = Number(f.beds)
          if (n === 4 ? p.beds < 4 : p.beds !== n) return false
        }
        if (f.baths && p.baths < f.baths) return false
        if (f.minSqm !== null && p.sqm < f.minSqm) return false
        if (f.maxSqm !== null && p.sqm > f.maxSqm) return false
        if (f.stages.length && !f.stages.includes(p.stage)) return false
        if (f.hoaMax && p.hoa > f.hoaMax) return false
        if (q && !(`${p.title} ${p.location} ${p.type} ${typeLabel[p.type]} ${p.features.join(' ')} butuan`).toLowerCase().includes(q)) return false
        return true
      })
      const sorters: Record<string, (a: Property, b: Property) => number> = {
        'price-desc': (a, b) => b.price - a.price,
        'price-asc': (a, b) => a.price - b.price,
        'area-desc': (a, b) => b.sqm - a.sqm,
        newest: (a, b) => s.items.indexOf(b) - s.items.indexOf(a)
      }
      return list.sort(sorters[s.sort] || sorters['price-desc'])
    },
    pageCount(): number { return Math.max(1, Math.ceil(this.filtered.length / this.pageSize)) },
    paged(): Property[] {
      const start = (this.page - 1) * this.pageSize
      return this.filtered.slice(start, start + this.pageSize)
    },
    savedItems: s => s.favorites
  },
  actions: {
    async load() {
      if (this.loaded || this.loading) return
      this.loading = true
      this.error = ''
      try {
        const data = await apiRequestAllPages<ApiProperty>(page => `/properties?limit=50&page=${page}`, {
          token: useAuthStore().accessToken || undefined
        }, 50)
        this.items = data.map(mapProperty)
        this.loaded = true
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'We could not load properties from the server.'
      } finally {
        this.loading = false
      }
    },
    async loadStats() {
      if (this.stats || this.statsLoading || import.meta.server) return
      this.statsLoading = true
      this.statsError = ''
      try {
        this.stats = await apiRequest<PropertyStats>('/properties/stats')
      } catch (error) {
        this.statsError = error instanceof Error ? error.message : 'Live property statistics could not be loaded.'
      } finally {
        this.statsLoading = false
      }
    },
    async loadMine(token: string) {
      if (!token || import.meta.server) return
      this.listingsError = ''
      try {
        const data = await apiRequestAllPages<ApiProperty>(page => `/properties/mine?limit=50&page=${page}`, { token }, 50)
        this.myListings = data.map(mapProperty)
      } catch (error) {
        this.listingsError = error instanceof Error ? error.message : 'Your listings could not be loaded.'
      }
    },
    async loadReviewQueue(token: string) {
      if (!token || import.meta.server) return
      this.reviewQueueError = ''
      try {
        const data = await apiRequestAllPages<ApiProperty>(page => `/properties/review-queue?limit=50&page=${page}&moderationStatus=awaiting_review`, { token }, 50)
        this.reviewQueue = data.map(mapProperty)
      } catch (error) {
        this.reviewQueueError = error instanceof Error ? error.message : 'The listing review queue could not be loaded.'
      }
    },
    async moderateListing(id: string, status: 'published' | 'needs_revision' | 'rejected', note: string, token: string) {
      await apiRequest(`/properties/${encodeURIComponent(id)}/moderation`, {
        method: 'PATCH',
        token,
        body: { status, ...(note.trim() ? { note: note.trim() } : {}) }
      })
      this.reviewQueue = this.reviewQueue.filter(property => property.id !== id)
    },
    async loadPropertyTypes(token: string) {
      if (!token || import.meta.server || this.propertyTypes.length) return
      this.propertyTypes = await apiRequest<PropertyType[]>('/property-types', { token })
    },
    async loadAmenities(token: string) {
      if (!token || import.meta.server || this.amenities.length) return
      this.amenities = await apiRequest<PropertyAmenity[]>('/amenities', { token })
    },
    async loadDevelopments(token: string) {
      if (!token || import.meta.server || this.developments.length) return
      const developments = await apiRequestAllPages<PropertyDevelopment>(
        page => `/developments?limit=50&page=${page}`,
        { token },
        50
      )
      this.developments = developments
    },
    async createListing(input: {
      title: string
      description: string
      price: number
      listingType: 'sale' | 'rent'
      typeId: number
      bedrooms: number
      bathrooms: number
      floorAreaSqm?: number | null
      lotAreaSqm?: number | null
      reservationFee?: number | null
      isNewDevelopment?: boolean
      developmentId?: number | null
      turnoverStage?: 'pre_selling' | 'ready_for_occupancy' | 'resale'
      hoaDuesPerSqm?: number | null
      tagline?: string
      badge?: string
      address: { street: string; barangay: string; locality?: string; city: string; province: string }
      saveAsDraft: boolean
    }, token: string) {
      const property = await apiRequest<ApiProperty>('/properties', { method: 'POST', token, body: input })
      const mapped = mapProperty(property)
      this.myListings.unshift(mapped)
      return mapped
    },
    async updateListing(id: string, input: {
      title: string
      description: string
      price: number
      listingType: 'sale' | 'rent'
      typeId: number
      bedrooms: number
      bathrooms: number
      floorAreaSqm?: number | null
      lotAreaSqm?: number | null
      reservationFee?: number | null
      isNewDevelopment?: boolean
      developmentId?: number | null
      turnoverStage?: 'pre_selling' | 'ready_for_occupancy' | 'resale'
      hoaDuesPerSqm?: number | null
      tagline?: string
      badge?: string
      address: { street: string; barangay: string; locality?: string; city: string; province: string }
    }, token: string) {
      const property = await apiRequest<ApiProperty>(`/properties/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        token,
        body: input
      })
      const mapped = mapProperty(property)
      this.replaceListing(mapped)
      return mapped
    },
    async updateListingAmenities(id: string, amenityIds: number[], token: string) {
      const property = await apiRequest<ApiProperty>(`/properties/${encodeURIComponent(id)}/amenities`, {
        method: 'PUT',
        token,
        body: { amenityIds }
      })
      const mapped = mapProperty(property)
      this.replaceListing(mapped)
      return mapped
    },
    async uploadListingImage(id: string, file: File, caption: string, sortOrder: number, isPrimary: boolean, token: string) {
      const body = new FormData()
      body.append('file', file)
      body.append('caption', caption)
      body.append('sortOrder', String(sortOrder))
      body.append('isPrimary', String(isPrimary))
      const image = await apiRequest<PropertyImageRecord>(`/properties/${encodeURIComponent(id)}/images`, {
        method: 'POST',
        token,
        body
      })
      this.updateImageInListings(id, image)
      return image
    },
    async updateListingImage(id: string, imageId: number, changes: { caption?: string; sortOrder?: number; isPrimary?: boolean }, token: string) {
      const image = await apiRequest<PropertyImageRecord>(`/properties/${encodeURIComponent(id)}/images/${imageId}`, {
        method: 'PATCH',
        token,
        body: changes
      })
      this.updateImageInListings(id, image)
      return image
    },
    async deleteListingImage(id: string, imageId: number, token: string) {
      await apiRequest<void>(`/properties/${encodeURIComponent(id)}/images/${imageId}`, {
        method: 'DELETE',
        token
      })
      for (const list of [this.myListings, this.items, this.reviewQueue]) {
        const index = list.findIndex(item => item.id === id)
        if (index < 0) continue
        const current = list[index]
        const remaining = (current.imageRecords || []).filter(image => image.id !== imageId)
        list.splice(index, 1, withImageRecords(current, remaining))
      }
    },
    async updateListingStatus(id: string, status: Property['status'], token: string) {
      const property = await apiRequest<ApiProperty>(`/properties/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        token,
        body: { status }
      })
      const mapped = mapProperty(property)
      this.replaceListing(mapped)
      return mapped
    },
    async unpublishListing(id: string, token: string) {
      await apiRequest<void>(`/properties/${encodeURIComponent(id)}`, { method: 'DELETE', token })
      this.myListings = this.myListings.filter(property => property.id !== id)
      this.items = this.items.filter(property => property.id !== id)
      this.reviewQueue = this.reviewQueue.filter(property => property.id !== id)
      this.favorites = this.favorites.filter(property => property.id !== id)
      this.saved = this.saved.filter(savedId => savedId !== id)
    },
    replaceListing(property: Property) {
      for (const list of [this.myListings, this.items, this.reviewQueue, this.favorites]) {
        const index = list.findIndex(item => item.id === property.id)
        if (index >= 0) list.splice(index, 1, property)
      }
    },
    updateImageInListings(id: string, image: PropertyImageRecord) {
      const normalizedImage = imageFromApi(image)
      for (const list of [this.myListings, this.items, this.reviewQueue]) {
        const index = list.findIndex(item => item.id === id)
        if (index < 0) continue
        const current = list[index]
        let records = current.imageRecords || []
        if (normalizedImage.isPrimary) {
          records = records.map(record => ({ ...record, isPrimary: false }))
        }
        records = [...records.filter(record => record.id !== normalizedImage.id), normalizedImage]
        list.splice(index, 1, withImageRecords(current, records))
      }
    },
    async submitListing(id: string, token: string) {
      await apiRequest(`/properties/${encodeURIComponent(id)}/submit`, { method: 'POST', token })
      await this.loadMine(token)
      if (this.listingsError) throw new Error(`The listing was submitted, but the latest status could not be loaded: ${this.listingsError}`)
    },
    async loadFavorites(token: string) {
      if (!token || import.meta.server) return
      this.favoritesError = ''
      try {
        const favorites = await apiRequestAllPages<ApiProperty>(page => `/favorites?limit=50&page=${page}`, { token }, 50)
        this.favorites = favorites.map(mapProperty)
        this.saved = this.favorites.map(property => property.id)
      } catch (error) {
        this.favoritesError = error instanceof Error ? error.message : 'Saved properties could not be loaded.'
        throw error
      }
    },
    async loadAppointments(token: string) {
      if (!token || import.meta.server) return
      this.appointmentsError = ''
      try {
        const appointments = await apiRequestAllPages<ApiAppointment>(page => `/appointments?limit=50&page=${page}`, { token }, 50)
        this.appointments = appointments.map(mapAppointment)
      } catch (error) {
        this.appointmentsError = error instanceof Error ? error.message : 'Appointments could not be loaded.'
        throw error
      }
    },
    async createAppointment(propertyId: string, scheduledAt: string, notes: string, token: string) {
      const appointment = await apiRequest<ApiAppointment>(`/properties/${encodeURIComponent(propertyId)}/appointments`, {
        method: 'POST',
        token,
        body: { scheduledAt, ...(notes.trim() ? { notes: notes.trim() } : {}) }
      })
      const mapped = mapAppointment(appointment)
      this.appointments.unshift(mapped)
      this.appointmentsError = ''
      return mapped
    },
    async updateAppointment(id: number, status: 'confirmed' | 'completed' | 'cancelled', token: string) {
      const appointment = await apiRequest<ApiAppointment>(`/appointments/${id}`, {
        method: 'PATCH',
        token,
        body: { status }
      })
      const mapped = mapAppointment(appointment)
      const index = this.appointments.findIndex(item => item.id === id)
      if (index >= 0) this.appointments.splice(index, 1, mapped)
      else this.appointments.unshift(mapped)
    },
    retry() {
      this.loaded = false
      return this.load()
    },
    applyPreset(p: { mode?: 'sale' | 'rent'; type?: string; developmentOnly?: boolean }) {
      this.preset = { mode: p.mode || 'sale', type: p.type || 'all', developmentOnly: !!p.developmentOnly }
      this.resetFilters()
    },
    resetFilters() {
      this.filters = freshFilters(this.preset.mode)
      this.filters.type = this.preset.type
      this.page = 1
    },
    setMode(mode: 'sale' | 'rent') {
      this.filters.mode = mode
      this.filters.minPrice = BOUNDS[mode].min
      this.filters.maxPrice = BOUNDS[mode].max
      this.filters.hoaMax = 0
      this.page = 1
    },
    removeChip(key: string) {
      const f = this.filters
      if (key === 'query') f.query = ''
      else if (key === 'location') f.location = 'all'
      else if (key === 'type') f.type = 'all'
      else if (key === 'price') { f.minPrice = BOUNDS[f.mode].min; f.maxPrice = BOUNDS[f.mode].max }
      else if (key === 'beds') f.beds = 'any'
      else if (key === 'baths') f.baths = 0
      else if (key === 'sqm') { f.minSqm = null; f.maxSqm = null }
      else if (key === 'hoa') f.hoaMax = 0
      else if (key.startsWith('stage:')) f.stages = f.stages.filter(s => s !== key.slice(6))
      this.page = 1
    },
    async toggleSaved(id: string, property?: Property) {
      const auth = useAuthStore()
      if (!auth.accessToken || !/^\d+$/.test(id)) throw new Error('Sign in to save properties.')
      if (this.saved.includes(id)) {
        await apiRequest(`/favorites/${id}`, { method: 'DELETE', token: auth.accessToken })
        this.saved = this.saved.filter(savedId => savedId !== id)
        this.favorites = this.favorites.filter(savedProperty => savedProperty.id !== id)
        return false
      }

      await apiRequest('/favorites', { method: 'POST', token: auth.accessToken, body: { propertyId: Number(id) } })
      this.saved = [...this.saved, id]
      const savedProperty = property ?? this.items.find(item => item.id === id)
      if (savedProperty) this.favorites = [...this.favorites.filter(item => item.id !== id), savedProperty]
      return true
    }
  }
})
