import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../convex/_generated/api'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { EventCard } from './components/EventCard'
import { Icon } from './components/Icon'
import { useTempleApp } from './state/use-temple-app'
import { getGuestProfile, saveGuestName } from './state/guest-profile'
import type { NewEventInput } from './types'

function AppShell({ children, guestName }: { children: ReactNode; guestName: string }) {
  const location = useLocation()
  const isNameEntry = location.pathname === '/' && !guestName

  return (
    <div className="app-frame">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="Saanidhya home">
          <span className="brand-mark" aria-hidden="true">ॐ</span>
          <span className="brand-copy"><strong>ಕನಿಕಾ</strong><small>ದೇವಸ್ಥಾನ ಸಿರಾ</small></span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>ಕಾರ್ಯಕ್ರಮಗಳು</NavLink>
          <NavLink to="/admin" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>Admin</NavLink>
        </nav>
        {guestName && <div className="topbar-greeting">ನಮಸ್ಕಾರ, {guestName}</div>}
      </header>

      <main className={`page-main${isNameEntry ? ' page-main-entry' : ''}`}>{children}</main>

      <nav className="mobile-nav" aria-label="App navigation">
        <NavLink to="/" end className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}>
          <Icon name="calendar" size={19} /><span>ಕಾರ್ಯಕ್ರಮಗಳು </span>
        </NavLink>
        <NavLink to="/admin" className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}>
          <Icon name="lock" size={19} /><span>Admin</span>
        </NavLink>
      </nav>
    </div>
  )
}

function AppRoutes() {
  const [profile, setProfile] = useState(() => getGuestProfile())
  const { registerGuest } = useTempleApp()

  const continueAsGuest = async (name: string) => {
    const savedProfile = saveGuestName(name)
    await registerGuest(savedProfile.id, savedProfile.name)
    setProfile(savedProfile)
  }

  return (
    <BrowserRouter>
      <AppShell guestName={profile?.name ?? ''}>
        <Routes>
          <Route path="/" element={profile ? <CommunityPage attendeeId={profile.id} name={profile.name} /> : <NameEntry onContinue={continueAsGuest} />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<NameEntry onContinue={continueAsGuest} />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  )
}

function NameEntry({ onContinue }: { onContinue: (name: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const attendeeName = name.trim()
    if (!attendeeName) {
      setError('Enter your name to continue.')
      return
    }
    setIsSaving(true)
    try {
      await onContinue(attendeeName)
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Your name could not be saved. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="name-entry">
      <span className="welcome-icon"><Icon name="people" size={26} /></span>
      <div className="eyebrow">ಕನಿಕಾ ದೇವಸ್ಥಾನ ಸಿರಾ</div>
      <h1>ನಿಮ್ಮ ಹೆಸರನ್ನು ಹಾಕಿ<br /><span></span></h1>
      <p>ನಿಮ್ಮ ಉಪಸ್ಥಿತಿಯನ್ನು ನಮಗೆ ತಿಳಿಸಿ</p>
      <form onSubmit={submit}>
        <label className="field-label" htmlFor="attendee-name">Your name</label>
        <input id="attendee-name" autoComplete="name" maxLength={50} placeholder="Enter your name" value={name} onChange={(event) => { setName(event.target.value); setError('') }} required />
        {error && <p className="inline-error" role="alert">{error}</p>}
        <button className="button button-primary" type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Continue'} <Icon name="arrow" size={17} /></button>
      </form>
      <small className="privacy-note">No password or account needed.</small>
    </section>
  )
}

function CommunityPage({ attendeeId, name }: { attendeeId: string; name: string }) {
  const { events, isLoading, isDemo, setAttendance } = useTempleApp()
  const [now] = useState(() => Date.now())
  const upcoming = events.filter((event) => event.startsAt >= now)

  return (
    <>
      <section className="dashboard-heading">
        <div className="eyebrow">ದೇವಸ್ಥಾನದಲ್ಲಿ ಬರಲಿದೆ</div>
        <h1>Welcome, {name}</h1>
        <p>ನಿಮ್ಮ ಉಪಸ್ಥಿತಿಯನ್ನು ನಮಗೆ ತಿಳಿಸಿ</p>
      </section>

      {isDemo && <p className="demo-note"><Icon name="sparkle" size={15} /> Preview events and RSVPs are saved on this device.</p>}

      <section className="event-list" aria-label="Upcoming temple events">
        {isLoading ? <div className="empty-state">Loading events…</div> : upcoming.length ? upcoming.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            onRespond={(eventId, partySize, response) => setAttendance(eventId, attendeeId, name, partySize, response)}
          />
        )) : (
          <div className="empty-state"><span className="empty-icon"><Icon name="calendar" size={22} /></span><h2>No upcoming events</h2><p>Check back for the next temple gathering.</p></div>
        )}
      </section>
    </>
  )
}

function AdminPage() {
  const { adminToken, isDemo } = useTempleApp()

  if (isDemo) {
    return <SetupMessage title="Connect the event database" detail="Add your Convex deployment URL to VITE_CONVEX_URL to unlock the shared admin PIN and publish shared events." />
  }
  return adminToken ? <AdminEventComposer /> : <AdminPinEntry />
}

function AdminPinEntry() {
  const { loginAdmin } = useTempleApp()
  const [password, setPassword] = useState('')
  const [isChecking, setIsChecking] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(password)) {
      setError('Enter all six digits of the shared admin PIN.')
      return
    }
    setIsChecking(true)
    try {
      await loginAdmin(password)
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'The PIN could not be checked. Try again.')
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <section className="admin-auth-card">
      <span className="welcome-icon"><Icon name="lock" size={24} /></span>
      <div className="eyebrow">ADMIN ONLY</div>
      <h1>Enter the shared PIN</h1>
      <p>Ask a temple administrator for the six-digit PIN to manage events.</p>
      <form className="admin-pin-form" onSubmit={submit}>
        <label className="field-label" htmlFor="admin-pin">6-digit admin PIN</label>
        <input
          id="admin-pin"
          type="password"
          inputMode="numeric"
          pattern="[0-9]{6}"
          autoComplete="current-password"
          maxLength={6}
          value={password}
          onChange={(event) => { setPassword(event.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }}
          placeholder="••••••"
          required
        />
        {error && <p className="inline-error" role="alert">{error}</p>}
        <button className="button button-primary" type="submit" disabled={isChecking}>{isChecking ? 'Checking…' : 'Unlock admin'} <Icon name="arrow" size={17} /></button>
      </form>
    </section>
  )
}

function SetupMessage({ title, detail }: { title: string; detail: string }) {
  return (
    <section className="access-card">
      <span className="access-icon"><Icon name="key" size={23} /></span>
      <div className="eyebrow">ADMIN SETUP</div>
      <h1>{title}</h1>
      <p>{detail}</p>
      <Link className="button button-quiet" to="/">Back to events</Link>
    </section>
  )
}

function AdminEventComposer() {
  const { adminToken, createEvent, logoutAdmin } = useTempleApp()
  const adminEvents = useQuery(api.events.adminList, adminToken ? { adminToken } : 'skip')
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [date, setDate] = useState(() => dateAfter(7))
  const [time, setTime] = useState('09:00')
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [now] = useState(() => Date.now())

  useEffect(() => {
    if (adminEvents === null) void logoutAdmin().catch(() => undefined)
  }, [adminEvents, logoutAdmin])

  const submit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault()
    setMessage('')
    setError('')
    const startsAt = new Date(`${date}T${time}`).getTime()
    if (!Number.isFinite(startsAt) || startsAt <= Date.now()) {
      setError('Choose a future date and time.')
      return
    }

    const event: NewEventInput = { title: title.trim(), startsAt, details: details.trim() || undefined }
    setIsSaving(true)
    try {
      await createEvent(event)
      setTitle('')
      setDetails('')
      setMessage('Event posted.')
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'The event could not be posted.')
    } finally {
      setIsSaving(false)
    }
  }

  const upcoming = (adminEvents ?? []).filter((event) => event.startsAt >= now)

  return (
    <section className="admin-page">
      <div className="dashboard-heading">
        <div className="eyebrow">TEMPLE ADMIN</div>
        <h1>Post an event</h1>
        <p>Add the event name, details, and start time.</p>
        <button className="button button-quiet admin-logout" type="button" onClick={() => void logoutAdmin().catch(() => undefined)}>Lock admin</button>
      </div>

      <form className="admin-form" onSubmit={submit}>
        <label className="field-label" htmlFor="event-title">Event name</label>
        <input id="event-title" required maxLength={90} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Deepotsava" />
        <label className="field-label" htmlFor="event-details">Event details <span className="field-optional">(optional)</span></label>
        <textarea id="event-details" maxLength={500} rows={3} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Share a short note about the event" />
        <div className="field-row">
          <div><label className="field-label" htmlFor="event-date">Date</label><input id="event-date" required type="date" min={dateAfter(0)} value={date} onChange={(event) => setDate(event.target.value)} /></div>
          <div><label className="field-label" htmlFor="event-time">Time</label><input id="event-time" required type="time" value={time} onChange={(event) => setTime(event.target.value)} /></div>
        </div>
        {error && <p className="inline-error" role="alert">{error}</p>}
        {message && <p className="inline-success" role="status"><Icon name="check" size={16} />{message}</p>}
        <button className="button button-primary" type="submit" disabled={isSaving}>{isSaving ? 'Posting…' : 'Post event'} <Icon name="arrow" size={17} /></button>
      </form>

      <section className="admin-events" aria-label="Posted events">
        <div className="list-heading"><h2>Upcoming events</h2><span>{upcoming.length}</span></div>
        {adminEvents === undefined ? <p className="subtle-text">Loading events...</p> : upcoming.length ? upcoming.map((event) => (
          <article className="admin-event-row" key={event._id}>
            <div className="admin-event-summary"><strong>{event.title}</strong><span>{event.attendingCount} attending</span></div>
            {event.details && <p>{event.details}</p>}
            <ul className="admin-attendee-list" aria-label={`People attending ${event.title}`}>
              {event.attendees.length ? event.attendees.map((attendee, index) => (
                <li key={`${attendee.name}-${index}`}><span>{attendee.name}</span><small>{attendee.partySize} {attendee.partySize === 1 ? 'person' : 'people'}</small></li>
              )) : <li className="subtle-text">No yes responses yet.</li>}
            </ul>
          </article>
        )) : <p className="subtle-text">No events posted yet.</p>}
      </section>
    </section>
  )
}

function dateAfter(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export default function App() {
  return <AppRoutes />
}
