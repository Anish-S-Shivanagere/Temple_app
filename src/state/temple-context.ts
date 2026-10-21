import { createContext } from 'react'
import type { NewEventInput, TempleEvent } from '../types'

export interface TempleAppContextValue {
  events: TempleEvent[]
  isLoading: boolean
  isDemo: boolean
  adminToken: string | null
  registerGuest: (attendeeId: string, name: string) => Promise<string>
  setAttendance: (eventId: string, attendeeId: string, name: string, partySize: number, response: 'yes' | 'no') => Promise<void>
  loginAdmin: (password: string) => Promise<void>
  logoutAdmin: () => Promise<void>
  createEvent: (input: NewEventInput) => Promise<void>
  deleteEvent: (eventId: string) => Promise<void>
  getMyPartySize: (eventId: string) => number | null
}

export const TempleAppContext = createContext<TempleAppContextValue | null>(null)
