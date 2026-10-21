import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export default defineSchema({
  events: defineTable({
    title: v.string(),
    startsAt: v.number(),
    details: v.optional(v.string()),
    // Optional legacy fields keep existing event documents valid after the simplified UI rollout.
    message: v.optional(v.string()),
    category: v.optional(v.union(v.literal('Festival'), v.literal('Puja'), v.literal('Seva'), v.literal('Announcement'))),
    venue: v.optional(v.string()),
    postedBy: v.string(),
    createdAt: v.number(),
  }).index('by_start_time', ['startsAt']),

  responses: defineTable({
    eventId: v.id('events'),
    userId: v.optional(v.string()),
    attendeeId: v.optional(v.string()),
    name: v.optional(v.string()),
    partySize: v.optional(v.number()),
    response: v.union(v.literal('yes'), v.literal('no')),
    updatedAt: v.number(),
  })
    .index('by_event', ['eventId'])
    .index('by_event_and_user', ['eventId', 'userId'])
    .index('by_event_and_attendee', ['eventId', 'attendeeId']),

  users: defineTable({
    attendeeId: v.optional(v.string()),
    clerkId: v.optional(v.string()),
    name: v.string(),
    normalizedName: v.optional(v.string()),
    email: v.optional(v.string()),
    role: v.union(v.literal('guest'), v.literal('admin')),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_attendee_id', ['attendeeId'])
    .index('by_clerk_id', ['clerkId'])
    .index('by_name', ['name'])
    .index('by_normalized_name', ['normalizedName']),

  adminSessions: defineTable({
    tokenHash: v.string(),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index('by_token_hash', ['tokenHash'])
    .index('by_expires_at', ['expiresAt']),
})
