import { ConvexProvider, ConvexReactClient } from 'convex/react'
import { DemoAppProvider, LiveAppProvider } from './state/app-context'
import { getOrCreateGuestId } from './state/guest-profile'
import App from './App'

const convexUrl = import.meta.env.VITE_CONVEX_URL
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null

export default function Root() {
  const attendeeId = getOrCreateGuestId()
  if (!convex) {
    return <DemoAppProvider attendeeId={attendeeId}><App /></DemoAppProvider>
  }

  return (
    <ConvexProvider client={convex}>
      <LiveAppProvider attendeeId={attendeeId}><App /></LiveAppProvider>
    </ConvexProvider>
  )
}
