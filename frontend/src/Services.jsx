import React from 'react'
import { useState, useEffect } from 'react'
import { SERVICES } from './hotel'

export default function Services({ api, run, auth, login, today, setMsg }) {
  const [date, setDate] = useState(today)
  const [mine, setMine] = useState([])
  useEffect(() => { if (auth) run(async () => setMine(await api('/requests'))) }, [])
  const ask = service => auth ? run(async () => {
    const r = await api('/requests', 'POST', { service, date })
    setMine(m => [...m, r]); setMsg('Request sent for ' + service)
  }) : login()
  const decide = (id, value) => run(async () => {
    const n = await api(`/requests/${id}/status?value=${value}`, 'POST')
    setMine(m => m.map(x => x.id === id ? n : x))
  })
  return <>
    <h1>Hotel services</h1>
    <label>Date needed<input type="date" min={today} value={date} onChange={e => setDate(e.target.value)} /></label>
    <ul>{SERVICES.map(([name, about, items]) => <li key={name}><h2>{name}</h2><p>{about}</p>
      {items.map(i => <p key={i}>{i} <button onClick={() => ask(i)}>Request</button></p>)}</li>)}</ul>
    {mine.length > 0 && <><h2>{auth?.role === 'ADMIN' ? 'All requests' : 'Your requests'}</h2>
      {mine.map(r => <p key={r.id}>{r.date}: {r.service} {auth?.role === 'ADMIN' && `(${r.guest})`} <b>{(r.status || 'PENDING').toLowerCase()}</b>
        {auth?.role === 'ADMIN' && <> <button onClick={() => decide(r.id, 'APPROVED')}>Approve</button> <button onClick={() => decide(r.id, 'REJECTED')}>Reject</button></>}</p>)}</>}
  </>
}

