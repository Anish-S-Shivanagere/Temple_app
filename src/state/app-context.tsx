import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../../convex/_generated/api'
import { useAction, useMutation, useQuery } from 'convex/react'
import type { Id } from '../../convex/_generated/dataModel'
import { DEMO_EVENTS } from '../data/demo-events'
import { TempleAppContext, type TempleAppContextValue } from './temple-context'
import type { TempleEvent } from '../types'

const DEMO_STATE_KEY = 'saanidhya-demo-state-v2'
const ADMIN_TOKEN_KEY = 'saanidhya-admin-session-v1'

interface DemoResponse {
  name: string
  partySize: number
  response?: 'yes' | 'no'
}

interface DemoState {
  events: TempleEvent[]
  responses: Record<string, Record<string, DemoResponse>>
}

function readDemoState(): DemoState {
  try {
    const stored = localStorage.getItem(DEMO_STATE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<DemoState>
      if (Array.isArray(parsed.events) && parsed.responses && typeof parsed.responses === 'object') {
        return { events: parsed.events, responses: parsed.responses }
      }
    }
  } catch {
    // Fall through to the built-in preview events.
  }

  return { events: DEMO_EVENTS, responses: {} }
}

export function DemoAppProvider({ children, attendeeId }: { children: ReactNode; attendeeId: string }) {
  const [demoState, setDemoState] = useState<DemoState>(readDemoState)

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(demoState))
    } catch {
      // The preview remains usable for this session if storage is unavailable.
    }
  }, [demoState])

  const value = useMemo<TempleAppContextValue>(() => ({
    events: demoState.events.map((event) => {
      const responses = demoState.responses[event.id] ?? {}
      const addedPeople = Object.values(responses).reduce((sum, response) => (
        sum + (response.response === 'no' ? 0 : response.partySize)
      ), 0)
      const myResponse = responses[attendeeId]
      return {
        ...event,
        attendingCount: event.attendingCount + addedPeople,
        myPartySize: myResponse?.response === 'no' ? null : myResponse?.partySize ?? null,
        myResponse: myResponse?.response,
      }
    }),
    isLoading: false,
    isDemo: true,
    adminToken: null,
    registerGuest: async (guestId) => guestId,
    setAttendance: async (eventId, attendeeId, name, partySize, response) => {
      setDemoState((previous) => ({
        ...previous,
        responses: {
          ...previous.responses,
          [eventId]: {
            ...previous.responses[eventId],
            [attendeeId]: { name, partySize: response === 'yes' ? partySize : 0, response },
          },
        },
      }))
    },
    loginAdmin: async () => { throw new Error('Connect Convex before using admin tools.') },
    logoutAdmin: async () => undefined,
    createEvent: async () => { throw new Error('Connect Convex before posting events.') },
    deleteEvent: async () => { throw new Error('Connect Convex before deleting events.') },
    getMyPartySize: (eventId) => demoState.responses[eventId]?.[attendeeId]?.partySize ?? null,
  }), [attendeeId, demoState])

  return <TempleAppContext.Provider value={value}>{children}</TempleAppContext.Provider>
}

export function LiveAppProvider({ children, attendeeId }: { children: ReactNode; attendeeId: string }) {
  const [activeAttendeeId, setActiveAttendeeId] = useState(attendeeId)
  const posts = useQuery(api.events.list, { attendeeId: activeAttendeeId })
  const addPost = useMutation(api.events.create)
  const removeEvent = useMutation(api.events.remove)
  const updateAttendance = useMutation(api.events.setAttendance)
  const saveGuest = useMutation(api.events.registerGuest)
  const login = useAction(api.events.loginAdmin)
  const revokeAdminSession = useMutation(api.events.revokeAdminSession)
  const [adminToken, setAdminToken] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_TOKEN_KEY)
    } catch {
      return null
    }
  })

  const events = useMemo<TempleEvent[]>(() => (posts ?? []).map((event) => ({
    id: event._id,
    title: event.title,
    startsAt: event.startsAt,
    details: event.details,
    attendingCount: event.attendingCount,
    myPartySize: event.myPartySize,
    myResponse: event.myResponse,
  })), [posts])

  const value = useMemo<TempleAppContextValue>(() => ({
    events,
    isLoading: posts === undefined,
    isDemo: false,
    adminToken,
    registerGuest: async (guestId, name) => {
      const canonicalAttendeeId = await saveGuest({ attendeeId: guestId, name })
      setActiveAttendeeId(canonicalAttendeeId)
      return canonicalAttendeeId
    },
    setAttendance: async (eventId, guestId, name, partySize, response) => {
      await updateAttendance({ eventId: eventId as Id<'events'>, attendeeId: guestId, name, partySize, response })
    },
    loginAdmin: async (password) => {
      const token = await login({ password })
      setAdminToken(token)
      try {
        localStorage.setItem(ADMIN_TOKEN_KEY, token)
      } catch {
        // Keep the admin session available until this page closes if storage is unavailable.
      }
    },
    logoutAdmin: async () => {
      const token = adminToken
      setAdminToken(null)
      try {
        localStorage.removeItem(ADMIN_TOKEN_KEY)
      } catch {
        // Revoke the server session below even if local storage is unavailable.
      }
      if (token) await revokeAdminSession({ adminToken: token })
    },
    createEvent: async (input) => {
      if (!adminToken) throw new Error('Enter the shared admin PIN to continue.')
      await addPost({ ...input, adminToken })
    },
    deleteEvent: async (eventId) => {
      if (!adminToken) throw new Error('Enter the shared admin PIN to continue.')
      await removeEvent({ eventId: eventId as Id<'events'>, adminToken })
    },
    getMyPartySize: (eventId) => events.find((event) => event.id === eventId)?.myPartySize ?? null,
  }), [addPost, adminToken, events, login, posts, removeEvent, revokeAdminSession, saveGuest, updateAttendance])

  return <TempleAppContext.Provider value={value}>{children}</TempleAppContext.Provider>
}
