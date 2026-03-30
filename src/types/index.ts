// Core domain types — mirrors the Supabase schema

export type UserRole = "owner" | "manager" | "family" | "guest"
export type MemberStatus = "pending" | "active"
export type DefectType = "defect" | "suggestion"
export type DefectStatus = "open" | "acknowledged" | "resolved"
export type GrillType = "gas" | "electric" | "charcoal"

export interface Profile {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  role: UserRole
  created_at: string
}

export interface Cottage {
  id: string
  owner_id: string
  name: string
  slug: string
  description: string | null
  // Location
  country: string
  city: string | null
  address: string
  latitude: number | null
  longitude: number | null
  // Info
  year_built: number | null
  nettimokki_url: string | null
  hero_image_url: string | null
  max_guests: number
  door_code: string | null
  // Dimensions
  size_m2: number | null
  beds: number | null
  // Amenities
  has_sauna: boolean
  has_hot_tub: boolean
  has_fridge: boolean
  has_freezer: boolean
  has_microwave: boolean
  has_grill: boolean
  grill_type: GrillType | null
  has_campfire_place: boolean
  has_pier: boolean
  // Activities
  activity_skiing: boolean
  activity_skiing_km: number | null
  activity_downhill: boolean
  activity_downhill_km: number | null
  activity_fishing: boolean
  activity_fishing_km: number | null
  activity_swimming: boolean
  activity_swimming_km: number | null
  activity_tennis: boolean
  activity_tennis_km: number | null
  activity_golf: boolean
  activity_golf_km: number | null
  // Base pricing
  price_per_night: number | null
  price_per_weekend: number | null
  price_per_week: number | null
  created_at: string
}

export interface CottageAttribute {
  id: string
  cottage_id: string
  label: string
  value: boolean
  sort_order: number
  created_at: string
}

export interface PricingRange {
  id: string
  cottage_id: string
  label: string
  starts_on: string   // ISO date
  ends_on: string
  price_per_night: number | null
  price_per_weekend: number | null
  price_per_week: number | null
  created_at: string
}

export interface CottageMember {
  id: string
  cottage_id: string
  user_id: string | null
  email: string
  status: MemberStatus
  invite_token: string | null
  invited_at: string
  joined_at: string | null
  profile?: Profile
}

export interface CottagePhoto {
  id: string
  cottage_id: string
  url: string
  caption: string | null
  is_hero: boolean
  sort_order: number
  created_at: string
}

export interface Reservation {
  id: string
  cottage_id: string
  guest_name: string
  guest_email: string
  check_in: string
  check_out: string
  status: "pending" | "confirmed" | "checked_in" | "checked_out" | "cancelled"
  booking_code: string
  notes: string | null
  created_at: string
}

export interface CottageTip {
  id: string
  cottage_id: string
  title: string
  description: string
  category: "important" | "info" | "activity" | "checkout_task"
  sort_order: number
  created_at: string
}

export interface ChecklistTemplate {
  id: string
  cottage_id: string
  title: string
  list_type: "checkin" | "checkout"
  sort_order: number
  created_at: string
}

export interface ChecklistCompletion {
  id: string
  reservation_id: string
  list_type: "checkin" | "checkout"
  completed_count: number
  total_count: number
  confirmed_at: string
}

export interface Task {
  id: string
  cottage_id: string
  reservation_id: string | null
  title: string
  assigned_to: string | null
  status: "open" | "in_progress" | "done"
  priority: "normal" | "urgent"
  due_date: string | null
  created_at: string
}

export interface Todo {
  id: string
  cottage_id: string
  title: string
  notes: string | null
  added_by: string | null
  assigned_to: string | null
  status: "open" | "done"
  priority: "normal" | "urgent"
  due_date: string | null
  created_at: string
  profile?: Profile
}

export interface Defect {
  id: string
  cottage_id: string
  reservation_id: string | null
  submitted_by: string | null
  submitter_name: string
  type: DefectType
  title: string
  description: string | null
  status: DefectStatus
  created_at: string
}

export interface Rating {
  id: string
  cottage_id: string
  reservation_id: string
  guest_name: string
  stars: number          // 1–5
  review: string | null
  created_at: string
}

export interface Message {
  id: string
  reservation_id: string
  sender_id: string | null
  sender_name: string
  body: string
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  title: string
  body: string
  type: "checkin" | "checkout" | "task_done" | "new_reservation" | "message"
  read: boolean
  reservation_id: string | null
  created_at: string
}

export interface FavoriteCottage {
  id: string
  user_id: string
  cottage_id: string
  created_at: string
  cottage?: Cottage
}

// Utility
export type WithCottage<T> = T & { cottage: Cottage }
