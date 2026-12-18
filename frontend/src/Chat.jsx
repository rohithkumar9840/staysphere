import React from 'react'
import { useState } from 'react'
import { LOCATION, FREE, BEDS } from './hotel'

const INTENTS = {
  rooms: 'room available availability price cost cheap rate budget stay family couple solo people guest',
  amenities: 'amenity amenitie toothpaste brush toothbrush soap pillow bed free complimentary benefit',
  location: 'where location address map reach direction',
  booking: 'book booking reserve reservation cancel confirm payment hold',
  services: 'driver parking park cab taxi security safe food canteen meal breakfast sightseeing tour tourist package',
  greet: 'hi hello hey vanakkam'
}
const stem = t => t.toLowerCase().split(/\W+/).map(w => w.replace(/s$/, '')).filter(Boolean)

export function intent(text) {
  const words = stem(text)
  const [name, score] = Object.entries(INTENTS)
    .map(([n, k]) => [n, words.filter(w => stem(k).includes(w)).length])
    .sort((a, b) => b[1] - a[1])[0]
  return score ? name : null
}

async function reply(text, stay) {
  const i = intent(text), t = text.toLowerCase().replace(/,/g, '')
  if (i === 'greet') return 'Hello! Ask me about rooms, prices, amenities, location or booking.'
  if (i === 'amenities') return `Every room includes free ${FREE}. Beds: single room ${BEDS(1)}; double ${BEDS(2)}; suite ${BEDS(4)}.`
  if (i === 'services' && /driver/.test(t)) return 'Drivers can stay free in a shared common room. Request it on the Services page.'
  if (i === 'services') return 'We list parking, tourist cabs, canteen food, sightseeing packages and security on the Services page.'
  if (i === 'location') return `We are in ${LOCATION}. The map is at the bottom of the Rooms page.`
  if (i === 'booking') return 'Press Hold room, then confirm in My bookings within 10 minutes. You can cancel there too.'
  if (i !== 'rooms') return 'I did not understand that. Try "room for 2 under 4000".'
  const budget = Number(t.match(/(?:under|below|within)\D*(\d+)/)?.[1] || Infinity)
  const guests = Number(t.match(/(\d+)\s*(?:people|person|guest|adult)/)?.[1] || t.match(/for (\d+)\b/)?.[1]
    || (/family/.test(t) ? 4 : /couple/.test(t) ? 2 : 1))
  const res = await fetch('/api/rooms?' + new URLSearchParams({ ...stay, guests }))
  if (!res.ok) return 'Choose valid dates in the search panel first.'
  const found = (await res.json()).filter(r => r.price <= budget)
  return found.length ? `Free from ${stay.checkIn} to ${stay.checkOut}: ` + found.map(r => `${r.name} (₹${r.price}/night)`).join(', ')
    : 'No room matches. Try other dates or a higher budget.'
}

export default function Chat({ stay }) {
  const [open, setOpen] = useState(false)
  const [log, setLog] = useState([['bot', 'Hi! Try "room for 2 under 4000".']])
  const send = async e => {
    e.preventDefault()
    const q = e.target.q.value.trim(); if (!q) return
    e.target.reset(); setLog(l => [...l, ['me', q]])
    const a = await reply(q, stay).catch(() => 'I cannot reach the server right now.')
    setLog(l => [...l, ['bot', a]])
  }
  return <div className="chat">
    {open && <section aria-label="Hotel assistant">
      <div aria-live="polite">{log.map(([who, m], i) => <p key={i} className={who}>{m}</p>)}</div>
      <form onSubmit={send}><input name="q" aria-label="Your question" placeholder="Ask a question" /><button className="main">Send</button></form>
    </section>}
    <button className="main" onClick={() => setOpen(!open)}>{open ? 'Close chat' : 'Ask us'}</button>
  </div>
}

