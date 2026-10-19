export interface TempleEvent {
  id: string
  title: string
  startsAt: number
  details?: string
  attendingCount: number
  myPartySize: number | null
  myResponse?: 'yes' | 'no'
}

export interface NewEventInput {
  title: string
  startsAt: number
  details?: string
}

export interface GuestProfile {
  id: string
  name: string
}
