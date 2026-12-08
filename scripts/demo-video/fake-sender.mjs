const realFetch = globalThis.fetch
let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const subs = []
const today = new Date()
const tags = [
  { id: 'g1', title: 'Waitlist' },
  { id: 'g2', title: 'Pricing page' },
  { id: 'g3', title: 'Reddit' },
]
for (let d = 89; d >= 0; d--) {
  const day = new Date(today.getTime() - d * 86400000).toISOString().slice(0, 10)
  const n = Math.round(1 + (90 - d) / 12 + rand() * 4 + (d === 20 ? 14 : 0))
  for (let i = 0; i < n; i++) {
    const r = rand()
    subs.push({
      created: `${day} 12:00:00`,
      status: { email: r < 0.88 ? 'active' : 'non-subscribed' },
      subscriber_tags: [tags[r < 0.5 ? 0 : r < 0.8 ? 1 : 2]],
    })
  }
}
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://api.sender.net/v2/subscribers')) {
    return new Response(JSON.stringify({ data: subs, meta: { last_page: 1 } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  return realFetch(url, init)
}
