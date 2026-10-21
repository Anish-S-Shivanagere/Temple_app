import { useState } from 'react'
import { Icon } from './Icon'
import type { TempleEvent } from '../types'

export function EventCard({
  event,
  onRespond,
}: {
  event: TempleEvent
  onRespond: (eventId: string, partySize: number, response: 'yes' | 'no') => Promise<void>
}) {
  const [partySize, setPartySize] = useState(event.myPartySize ?? 1)
  const [customSize, setCustomSize] = useState(event.myPartySize && event.myPartySize > 5 ? String(event.myPartySize) : '')
  const [customSelected, setCustomSelected] = useState((event.myPartySize ?? 0) > 5)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const response = event.myResponse
  const date = new Date(event.startsAt)
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
  const timeLabel = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)

  const submit = async (nextResponse: 'yes' | 'no') => {
    setError('')
    const selectedPartySize = customSelected ? Number(customSize) : partySize
    if (nextResponse === 'yes' && customSelected && (!/^\d+$/.test(customSize) || !Number.isSafeInteger(selectedPartySize) || selectedPartySize < 6)) {
      setError('Enter a whole number greater than 5.')
      return
    }

    setIsSaving(true)
    try {
      await onRespond(event.id, selectedPartySize, nextResponse)
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Your response could not be saved.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <article className="event-card">
      <div className="event-date"><Icon name="calendar" size={21} /><div className="event-date-copy"><span>{dateLabel}</span><small>{timeLabel}</small></div></div>
      <div className="event-content">
        <h2>{event.title}</h2>
        {event.details && <p className="event-details">{event.details}</p>}
        <div className="attending-summary"><Icon name="people" size={17} /><strong>{event.attendingCount.toLocaleString('en-IN')}</strong><span>people attending</span></div>
        <div className="event-rsvp">
          <span className="counter-label">ಬರುವ ಭಕ್ತರ ಸಂಖ್ಯೆ ತಿಳಿಸಿ</span>
          <div className="group-size-options" role="group" aria-label="Number of people in your group">
            {[1, 2, 3, 4, 5].map((count) => (
              <button
                key={count}
                className={`group-size-button${!customSelected && partySize === count ? ' selected' : ''}`}
                type="button"
                aria-label={`${count} ${count === 1 ? 'person' : 'people'}`}
                aria-pressed={!customSelected && partySize === count}
                disabled={isSaving}
                onClick={() => { setPartySize(count); setCustomSelected(false); setError('') }}
              >
                {count}
              </button>
            ))}
            <button
              className={`group-size-button group-size-custom${customSelected ? ' selected' : ''}`}
              type="button"
              aria-pressed={customSelected}
              disabled={isSaving}
              onClick={() => { setCustomSelected(true); setError('') }}
            >
              Custom
            </button>
          </div>
          {customSelected && (
            <label className="custom-size-field" htmlFor={`custom-party-size-${event.id}`}>
              <span className="field-label">Number of people (6 or more)</span>
              <input
                id={`custom-party-size-${event.id}`}
                type="number"
                min={6}
                step={1}
                inputMode="numeric"
                value={customSize}
                onChange={(inputEvent) => { setCustomSize(inputEvent.target.value); setError('') }}
                placeholder="Enter a number"
                disabled={isSaving}
              />
            </label>
          )}
        </div>
        <div className="response-buttons" aria-label="Your attendance response">
          <button className={`response-button response-yes${response === 'yes' ? ' selected' : ''}`} type="button" onClick={() => void submit('yes')} disabled={isSaving} aria-pressed={response === 'yes'}>
            <Icon name="check" size={17} />{isSaving ? 'Saving...' : 'Yes, attending'}
          </button>
          <button className={`response-button response-no${response === 'no' ? ' selected' : ''}`} type="button" onClick={() => void submit('no')} disabled={isSaving} aria-pressed={response === 'no'}>
            <Icon name="close" size={17} />{isSaving ? 'Saving...' : 'No, not attending'}
          </button>
        </div>
        {error && <p className="inline-error" role="alert">{error}</p>}
      </div>
    </article>
  )
}
