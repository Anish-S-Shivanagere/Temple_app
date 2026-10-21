import type { GuestProfile } from '../types'

const GUEST_PROFILE_KEY = 'saanidhya-guest-profile-v1'

function readStoredProfile(): GuestProfile | null {
  try {
    const stored = localStorage.getItem(GUEST_PROFILE_KEY)
    if (!stored) return null
    const profile = JSON.parse(stored) as Partial<GuestProfile>
    if (typeof profile.id !== 'string' || typeof profile.name !== 'string') return null
    return { id: profile.id, name: profile.name }
  } catch {
    return null
  }
}

function createGuestId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function getOrCreateGuestId() {
  const profile = readStoredProfile()
  if (profile) return profile.id

  const id = createGuestId()
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify({ id, name: '' }))
  } catch {
    // Keep the app usable if browser storage is disabled.
  }
  return id
}

export function getGuestProfile() {
  const profile = readStoredProfile()
  return profile?.name.trim() ? profile : null
}

export function saveGuestName(name: string, attendeeId?: string) {
  const profile = { id: attendeeId ?? getOrCreateGuestId(), name: name.trim() }
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // The current session can still continue even without persistent storage.
  }
  return profile
}

export function clearGuestProfile() {
  try {
    localStorage.removeItem(GUEST_PROFILE_KEY)
  } catch {
    // The current page can still return to name entry if storage is unavailable.
  }
}
