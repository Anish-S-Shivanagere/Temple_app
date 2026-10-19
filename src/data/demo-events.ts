import type { TempleEvent } from '../types'

function dateFromNow(days: number, hour: number, minute = 0) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.getTime()
}

export const DEMO_EVENTS: TempleEvent[] = [
  {
    id: 'deepotsava',
    title: 'Kartika Deepotsava',
    startsAt: dateFromNow(3, 18, 30),
    attendingCount: 84,
    myPartySize: null,
  },
  {
    id: 'annakuta-seva',
    title: 'Annadana Seva',
    startsAt: dateFromNow(7, 9),
    attendingCount: 32,
    myPartySize: null,
  },
  {
    id: 'sankashti-puja',
    title: 'Sankashti Chaturthi Puja',
    startsAt: dateFromNow(12, 17, 45),
    attendingCount: 46,
    myPartySize: null,
  },
]
