// Run with the backend up:  node concurrency-test.mjs
const BASE = 'http://localhost:8080/api'
const N = 100

async function call(path, body, token, extra) {
  const res = await fetch(BASE + path, {
    method: body ? 'POST' : 'GET',
    body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }), ...extra }
  })
  return { status: res.status, data: await res.json().catch(() => null) }
}

const date = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)

const user = await call('/auth/register', { email: `test${Date.now()}@example.com`, password: 'test-password' })
if (user.status !== 200) throw new Error('Registration failed: ' + user.status)

const offset = 30 + Math.floor(Math.random() * 3000)
const checkIn = date(offset), checkOut = date(offset + 2)
const rooms = await call(`/rooms?checkIn=${checkIn}&checkOut=${checkOut}`)
if (!rooms.data?.length) throw new Error('No free room for the test dates. Run again.')
const roomId = rooms.data[0].id

const results = await Promise.all(Array.from({ length: N }, () =>
  call('/bookings', { roomId, checkIn, checkOut }, user.data.token)))

const count = {}
for (const r of results) count[r.status] = (count[r.status] || 0) + 1
console.log('Responses by status:', count)

const passed = count[200] === 1 && count[409] === N - 1
console.log(passed ? 'PASS: exactly one booking succeeded' : 'FAIL: check the backend log')
// Same Idempotency-Key sent 10 times must give one booking
const d1 = date(offset + 5), d2 = date(offset + 6)
const free = await call(`/rooms?checkIn=${d1}&checkOut=${d2}`)
const key = 'k' + Date.now()
const same = await Promise.all(Array.from({ length: 10 }, () =>
  call('/bookings', { roomId: free.data[0].id, checkIn: d1, checkOut: d2 }, user.data.token, { 'Idempotency-Key': key })))
const ok = same.every(r => r.status === 200) && new Set(same.map(r => r.data.id)).size === 1
console.log(ok ? 'PASS: repeated requests made one booking' : 'FAIL: idempotency')
process.exit(passed && ok ? 0 : 1)
