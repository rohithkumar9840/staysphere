import React from 'react'
import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import Chat from './Chat'
import Services from './Services'
import { LOCATION, FREE, BEDS } from './hotel'

const hide = e => { e.target.style.display = 'none' }

const day = n => { const d = new Date(Date.now() + n * 864e5); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10) }
const form = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)) }

function App() {
  const [auth, setAuth] = useState(() => JSON.parse(localStorage.getItem('auth') || 'null'))
  const [view, setView] = useState('rooms')
  const [list, setList] = useState([])
  const [stay, setStay] = useState({ checkIn: day(1), checkOut: day(2), guests: 1 })
  const [msg, setMsg] = useState('')
  const keys = useRef({})
  const [ratings, setRatings] = useState([])
  const [busy, setBusy] = useState(false)
  const nights = Math.max(0, Math.round((new Date(stay.checkOut) - new Date(stay.checkIn)) / 864e5)) || 0
  const inr = n => '₹' + n.toLocaleString('en-IN')

  async function api(path, method = 'GET', body, extra) {
    const res = await fetch('/api' + path, { method, body: body && JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: 'Bearer ' + auth.token }), ...extra } })
    const text = await res.text()
    let data = null
    try { data = text ? JSON.parse(text) : null } catch {}
    if (res.status === 401 && auth) signOut()
    if (!res.ok) throw new Error(data?.message || 'Request failed. Sign in again or check the server.')
    return data
  }
  const run = async fn => { setMsg(''); setBusy(true); try { await fn() } catch (e) { setMsg(e.message) } finally { setBusy(false) } }
  const search = (s = stay) => run(async () => { setList(await api('/rooms?' + new URLSearchParams(s))) })
  const show = v => { setView(v); setList([]); setMsg('')
    if (v === 'rooms') search()
    if (v === 'mine' || v === 'all') run(async () => setList(await api(v === 'mine' ? '/bookings/me' : '/bookings'))) }
  useEffect(() => { search() }, [])
  useEffect(() => { fetch('/api/ratings').then(r => r.ok ? r.json() : []).then(setRatings).catch(() => {}) }, [view])

  function signOut() { localStorage.removeItem('auth'); setAuth(null); setView('login'); setList([]) }
  const sign = e => { const body = form(e); const kind = e.nativeEvent.submitter.value
    run(async () => { const a = await api('/auth/' + kind, 'POST', body)
      localStorage.setItem('auth', JSON.stringify(a)); setAuth(a); setView('rooms'); setList([]); setMsg('Signed in. Search to see rooms.') }) }
  const book = room => auth ? run(async () => {
    const id = [auth.token, room.id, stay.checkIn, stay.checkOut].join()
    keys.current[id] ||= Date.now() + '-' + Math.random().toString(36).slice(2)
    const b = await api('/bookings', 'POST', { roomId: room.id, checkIn: stay.checkIn, checkOut: stay.checkOut }, { 'Idempotency-Key': keys.current[id] })
    delete keys.current[id]
    if (b.status === 'EXPIRED') throw new Error('Hold expired. Book the room again.')
    setList(await api('/rooms?' + new URLSearchParams(stay))); setMsg(room.name + ' held for 10 minutes. Confirm it in My bookings.') }) : show('login')
  const cancel = id => run(async () => { await api('/bookings/' + id, 'DELETE'); setList(list.filter(b => b.id !== id)); setMsg('Booking cancelled') })
  const confirm = id => run(async () => { const b = await api('/bookings/' + id + '/confirm', 'POST')
    setList(list.map(x => x.id === id ? b : x)); setMsg('Booking confirmed') })
  const addRoom = e => { const body = form(e); run(async () => { await api('/rooms', 'POST', body); e.target.reset(); setMsg('Room added') }) }
  const field = (k, type, label, min) => <label>{label}<input type={type} min={min} required value={stay[k]}
    onChange={e => { setStay({ ...stay, [k]: e.target.value }); setList([]) }} /></label>

  return <>
    <nav><b><i className="logo" />StaySphere</b>
      <button aria-current={view === 'rooms'} onClick={() => show('rooms')}>Rooms</button>
      <button aria-current={view === 'services'} onClick={() => show('services')}>Services</button>
      {auth && <button aria-current={view === 'mine'} onClick={() => show('mine')}>My bookings</button>}
      {auth?.role === 'ADMIN' && <><button aria-current={view === 'all'} onClick={() => show('all')}>All bookings</button><button aria-current={view === 'add'} onClick={() => show('add')}>Add room</button></>}
      <button onClick={auth ? signOut : () => show('login')}>{auth ? 'Sign out' : 'Sign in'}</button>
    </nav>
    {view === 'rooms' && <header><div className="hero"><div><h1>Your room is waiting</h1>
      <p>Pick your dates, hold a room for 10 minutes, then confirm.</p></div>
      <div className="facade" aria-hidden="true">{[...Array(8)].map((_, i) => <span key={i} />)}</div></div>
      <form onSubmit={e => { e.preventDefault(); search() }}>
        {field('checkIn', 'date', 'Check-in', day(0))}{field('checkOut', 'date', 'Check-out', stay.checkIn)}
        {field('guests', 'number', 'Guests', 1)}<button className="main">Search</button>
      </form></header>}
    <main>
      {msg && <p role="status" className="toast">{msg}</p>}
      {busy && <p className="loading" role="status">Loading…</p>}
      {view === 'services' && <Services api={api} run={run} auth={auth} login={() => show('login')} today={day(0)} setMsg={setMsg} />}
      {view === 'login' && <form className="stack" onSubmit={sign}>
        <label>Email<input name="email" type="email" required /></label>
        <label>Password<input name="password" type="password" minLength="8" required /></label>
        <button className="main" value="login">Sign in</button><button value="register">Create account</button></form>}
      {view === 'add' && <form className="stack" onSubmit={addRoom}>
        <label>Room name<input name="name" required /></label>
        <label>Guests<input name="capacity" type="number" min="1" required /></label>
        <label>Price per night (₹)<input name="price" type="number" min="1" required /></label><label>Image link, for example /rooms/room_1.jpg<input name="imageUrl" /></label>
        <button className="main">Add room</button></form>}
      <ul>{view === 'rooms' && list.map(r => <li key={r.id} className="room">
        <div className={'window w' + Math.min(r.capacity, 4)} >
          <img src={r.imageUrl || `/photos/room-${r.id}.jpg`} alt={r.name} onError={hide} /></div>
        <div className="info"><h2>{r.name}</h2><p>Up to {r.capacity} {r.capacity > 1 ? 'guests' : 'guest'}</p>
          <p>{(x => x ? `★ ${x[1].toFixed(1)} (${x[2]})` : 'No ratings yet')(ratings.find(x => x[0] === r.id))}</p>
          <p>{BEDS(r.capacity)}. Free {FREE}.</p>
          <video src={`/videos/room-${r.id}.mp4`} controls preload="metadata" onError={hide} />
          <p className="price">{inr(r.price)} <small>a night</small></p>
          {nights > 0 && <p>{inr(r.price * nights)} for {nights} {nights > 1 ? 'nights' : 'night'}</p>}
          <button className="main" disabled={busy} onClick={() => book(r)}>Hold room</button></div></li>)}
        {(view === 'mine' || view === 'all') && list.map(b => <li key={b.id}><h2>{b.room.name}</h2>
        <p>{b.checkIn} to {b.checkOut}</p><p>Status: {b.status.toLowerCase()}</p>
        {view === 'mine' && b.status === 'HELD' && <button className="main" onClick={() => confirm(b.id)}>Confirm (demo payment)</button>}
        {view === 'mine' && b.status === 'CONFIRMED' && b.checkIn <= day(0) && <label>Your rating
          <select value={b.stars || ''} onChange={e => run(async () => { const n = await api(`/bookings/${b.id}/rate?stars=${e.target.value}`, 'POST'); setList(list.map(x => x.id === n.id ? n : x)) })}>
            <option value="" disabled>Choose</option>{[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}</select></label>}{view === 'all' ? <p>{b.guest}</p> : <button onClick={() => cancel(b.id)}>Cancel booking</button>}</li>)}</ul>
      {['rooms', 'mine', 'all'].includes(view) && !list.length && !busy && <p className="empty">Nothing to show. {view === 'rooms' ? 'Search, or try other dates.' : 'No bookings yet.'}</p>}
      {view === 'rooms' && <section className="place"><h2>Our hotel in {LOCATION}</h2>
        <img src="/hotels/hotel_1.jpg" alt="The hotel" onError={hide} />
        <video src="/videos/tour.mp4" controls preload="metadata" onError={hide} />
        <iframe title="Hotel location" loading="lazy" src={'https://maps.google.com/maps?output=embed&q=' + encodeURIComponent(LOCATION)} /></section>}
    </main><Chat stay={stay} /></>
}
createRoot(document.getElementById('root')).render(<App />)

