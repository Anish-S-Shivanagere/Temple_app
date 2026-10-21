import { action, internalMutation, mutation, query } from './_generated/server'
import { internal } from './_generated/api'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { v } from 'convex/values'

const ADMIN_SESSION_DURATION = 7 * 24 * 60 * 60 * 1000

export const loginAdmin = action({
  args: { password: v.string() },
  handler: async (ctx, { password }) => {
    const configuredPassword = process.env.ADMIN_PASSWORD
    if (!configuredPassword || !/^\d{6}$/.test(configuredPassword)) {
      throw new Error('The shared admin PIN is not configured. Set ADMIN_PASSWORD in Convex to a six-digit number.')
    }
    if (!/^\d{6}$/.test(password) || password !== configuredPassword) {
      throw new Error('That admin PIN is incorrect.')
    }

    const tokenBytes = crypto.getRandomValues(new Uint8Array(32))
    const token = Array.from(tokenBytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    const tokenHash = await hashToken(token)
    const expiresAt = Date.now() + ADMIN_SESSION_DURATION
    await ctx.runMutation(internal.events.createAdminSession, { tokenHash, expiresAt })
    return token
  },
})

export const createAdminSession = internalMutation({
  args: { tokenHash: v.string(), expiresAt: v.number() },
  handler: async (ctx, { tokenHash, expiresAt }) => {
    const expiredSessions = await ctx.db.query('adminSessions')
      .withIndex('by_expires_at', (q) => q.lt('expiresAt', Date.now()))
      .take(100)
    await Promise.all(expiredSessions.map((session) => ctx.db.delete(session._id)))
    await ctx.db.insert('adminSessions', { tokenHash, createdAt: Date.now(), expiresAt })
  },
})

export const revokeAdminSession = mutation({
  args: { adminToken: v.string() },
  handler: async (ctx, { adminToken }) => {
    const tokenHash = await hashToken(adminToken)
    const session = await ctx.db.query('adminSessions')
      .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
      .unique()
    if (session) await ctx.db.delete(session._id)
  },
})

export const list = query({
  args: { attendeeId: v.string() },
  handler: async (ctx, { attendeeId }) => {
    const identity = await ctx.auth.getUserIdentity()
    const currentUser = await ctx.db.query('users')
      .withIndex('by_attendee_id', (q) => q.eq('attendeeId', attendeeId))
      .unique()
    const currentName = currentUser ? normalizeName(currentUser.normalizedName ?? currentUser.name) : null
    const events = await ctx.db.query('events').withIndex('by_start_time').order('asc').take(100)

    return await Promise.all(events.map(async (event) => {
      const responses = await ctx.db.query('responses')
        .withIndex('by_event', (q) => q.eq('eventId', event._id))
        .collect()
      const deduplicatedResponses = latestResponsesByName(responses)
      const current = deduplicatedResponses.find((response) => response.attendeeId === attendeeId)
        ?? (currentName
          ? deduplicatedResponses.find((response) => response.name && normalizeName(response.name) === currentName)
          : undefined)
        ?? (identity ? deduplicatedResponses.find((response) => response.userId === identity.subject) : undefined)

      return {
        _id: event._id,
        title: event.title,
        startsAt: event.startsAt,
        details: event.details,
        attendingCount: deduplicatedResponses.reduce((count, response) => (
          response.response === 'yes' ? count + (response.partySize ?? 1) : count
        ), 0),
        myPartySize: current?.response === 'yes' ? current.partySize ?? 1 : null,
        myResponse: current?.response,
      }
    }))
  },
})

export const adminList = query({
  args: { adminToken: v.string() },
  handler: async (ctx, { adminToken }) => {
    if (!await hasAdminSession(ctx, adminToken)) return null

    const events = await ctx.db.query('events').withIndex('by_start_time').order('asc').take(100)
    return await Promise.all(events.map(async (event) => {
      const responses = await ctx.db.query('responses')
        .withIndex('by_event', (q) => q.eq('eventId', event._id))
        .collect()
      const attendees = latestResponsesByName(responses)
        .filter((response) => response.response === 'yes')
        .map((response) => ({ name: response.name ?? 'Guest', partySize: response.partySize ?? 1 }))

      return {
        _id: event._id,
        title: event.title,
        startsAt: event.startsAt,
        details: event.details,
        attendingCount: attendees.reduce((total, attendee) => total + attendee.partySize, 0),
        attendees,
      }
    }))
  },
})

export const registerGuest = mutation({
  args: { attendeeId: v.string(), name: v.string() },
  handler: async (ctx, { attendeeId: rawAttendeeId, name: rawName }) => {
    const attendeeId = rawAttendeeId.trim()
    const name = rawName.trim()
    const normalizedName = normalizeName(name)
    if (!attendeeId || attendeeId.length > 100) throw new Error('The attendee session is invalid.')
    if (!name || name.length > 50) throw new Error('Enter your name to continue.')

    const existing = await ctx.db.query('users')
      .withIndex('by_attendee_id', (q) => q.eq('attendeeId', attendeeId))
      .unique()
    const now = Date.now()
    if (existing) {
      await ctx.db.patch(existing._id, { name, normalizedName, updatedAt: now })
      return attendeeId
    }

    const sameNameUser = await findGuestByName(ctx, name, normalizedName)
    if (sameNameUser?.attendeeId) {
      await ctx.db.patch(sameNameUser._id, { name, normalizedName, updatedAt: now })
      return sameNameUser.attendeeId
    }

    await ctx.db.insert('users', {
      attendeeId,
      name,
      normalizedName,
      role: 'guest',
      createdAt: now,
      updatedAt: now,
    })
    return attendeeId
  },
})

export const create = mutation({
  args: {
    adminToken: v.string(),
    title: v.string(),
    startsAt: v.number(),
    details: v.optional(v.string()),
  },
  handler: async (ctx, { adminToken, ...args }) => {
    if (!await hasAdminSession(ctx, adminToken)) throw new Error('Your admin session expired. Enter the shared PIN again.')
    if (args.startsAt <= Date.now()) throw new Error('Choose a date and time in the future.')

    const title = args.title.trim()
    const details = args.details?.trim()
    if (!title) throw new Error('Enter an event name.')
    if (title.length > 90) throw new Error('Event names must be 90 characters or fewer.')
    if (details && details.length > 500) throw new Error('Event details must be 500 characters or fewer.')

    return await ctx.db.insert('events', {
      title,
      startsAt: args.startsAt,
      ...(details ? { details } : {}),
      postedBy: 'shared-pin-admin',
      createdAt: Date.now(),
    })
  },
})

export const remove = mutation({
  args: {
    adminToken: v.string(),
    eventId: v.id('events'),
  },
  handler: async (ctx, { adminToken, eventId }) => {
    if (!await hasAdminSession(ctx, adminToken)) throw new Error('Your admin session expired. Enter the shared PIN again.')

    const event = await ctx.db.get(eventId)
    if (!event) throw new Error('This event is no longer available.')

    const responses = await ctx.db.query('responses')
      .withIndex('by_event', (q) => q.eq('eventId', eventId))
      .collect()
    await Promise.all(responses.map((response) => ctx.db.delete(response._id)))
    await ctx.db.delete(eventId)
    return eventId
  },
})

export const setAttendance = mutation({
  args: {
    eventId: v.id('events'),
    attendeeId: v.string(),
    name: v.string(),
    partySize: v.number(),
    response: v.union(v.literal('yes'), v.literal('no')),
  },
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId)
    if (!event) throw new Error('This event is no longer available.')

    let attendeeId = args.attendeeId.trim()
    const name = args.name.trim()
    const normalizedName = normalizeName(name)
    const partySize = args.partySize
    if (!attendeeId || attendeeId.length > 100) throw new Error('The attendee session is invalid.')
    if (!name || name.length > 50) throw new Error('Enter your name to RSVP.')
    if (args.response === 'yes' && (!Number.isSafeInteger(partySize) || partySize < 1)) {
      throw new Error('Enter a whole number of people greater than 0.')
    }

    let user = await ctx.db.query('users')
      .withIndex('by_attendee_id', (q) => q.eq('attendeeId', attendeeId))
      .unique()
    if (!user) user = await findGuestByName(ctx, name, normalizedName)
    const now = Date.now()
    if (user) {
      attendeeId = user.attendeeId ?? attendeeId
      await ctx.db.patch(user._id, { name, normalizedName, updatedAt: now })
    } else {
      await ctx.db.insert('users', { attendeeId, name, normalizedName, role: 'guest', createdAt: now, updatedAt: now })
    }

    const eventResponses = await ctx.db.query('responses')
      .withIndex('by_event', (q) => q.eq('eventId', args.eventId))
      .collect()
    const sameNameResponses = eventResponses.filter((response) => (
      Boolean(response.name && normalizeName(response.name) === normalizedName)
    ))
    const existing = eventResponses.find((response) => response.attendeeId === attendeeId)
      ?? sameNameResponses.reduce<typeof eventResponses[number] | undefined>((latest, response) => (
        !latest || response.updatedAt >= latest.updatedAt ? response : latest
      ), undefined)
    const values = {
      name,
      partySize: args.response === 'yes' ? partySize : 0,
      response: args.response,
      updatedAt: now,
    }

    if (existing) {
      await ctx.db.patch(existing._id, { ...values, attendeeId })
      await Promise.all(sameNameResponses
        .filter((response) => response._id !== existing._id)
        .map((response) => ctx.db.delete(response._id)))
      return existing._id
    }

    return await ctx.db.insert('responses', { eventId: args.eventId, attendeeId, ...values })
  },
})

async function hasAdminSession(ctx: QueryCtx | MutationCtx, token: string) {
  const tokenHash = await hashToken(token)
  const session = await ctx.db.query('adminSessions')
    .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
    .unique()
  return session !== null && session.expiresAt > Date.now()
}

function normalizeName(name: string) {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

async function findGuestByName(ctx: QueryCtx | MutationCtx, name: string, normalizedName: string) {
  const [normalizedMatches, exactNameMatches] = await Promise.all([
    ctx.db.query('users')
      .withIndex('by_normalized_name', (q) => q.eq('normalizedName', normalizedName))
      .collect(),
    ctx.db.query('users')
      .withIndex('by_name', (q) => q.eq('name', name))
      .collect(),
  ])
  const candidates = new Map([...normalizedMatches, ...exactNameMatches].map((user) => [user._id, user]))

  return [...candidates.values()]
    .filter((user) => user.role === 'guest' && Boolean(user.attendeeId))
    .sort((left, right) => left.createdAt - right.createdAt)[0] ?? null
}

function latestResponsesByName<T extends { _id: unknown; attendeeId?: string; name?: string; updatedAt: number }>(responses: T[]) {
  const latestByName = new Map<string, T>()
  for (const response of responses) {
    const name = response.name?.trim()
    const key = name ? `name:${normalizeName(name)}` : `attendee:${response.attendeeId ?? String(response._id)}`
    const previous = latestByName.get(key)
    if (!previous || response.updatedAt >= previous.updatedAt) latestByName.set(key, response)
  }
  return [...latestByName.values()]
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
