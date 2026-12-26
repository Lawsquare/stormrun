import { ready, totals } from '../metrics.js'
const reply = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin' },
  })
export async function onRequest({ request: r, env }) {
  const db = env.ADS
  if (!db) return reply({}, 503)
  if (
    r.method !== 'POST' ||
    r.headers.get('Origin') !== new URL(r.url).origin ||
    r.headers.get('Content-Type') !== 'application/json'
  )
    return reply({}, 403)
  if (Number(r.headers.get('Content-Length')) > 1024) return reply({}, 413)
  const b = await r.json().catch(() => null)
  if (!b || !/^[0-9a-f-]{36}$/.test(b.sid) || !/^[a-f0-9]{64}$/.test(b.visitor)) return reply({}, 400)
  const { sid, visitor, seconds, runs, deaths, meters, active } = b
  if (
    ![seconds, runs, deaths, meters].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    seconds > 86400 ||
    runs > 10000 ||
    deaths > runs ||
    meters > 260 * (seconds + 1) ||
    typeof active !== 'boolean'
  )
    return reply({}, 400)
  await ready(db)
  const now = Date.now()
  // A page starts with zero counters. Retries replace cumulative counters, never add them twice.
  const result = await db
    .prepare(
      `INSERT INTO visits(sid,visitor,day,first,seen,active,seconds,runs,deaths,meters)
 SELECT ?,?,?,?,?,?,?,?, ?,? WHERE (?<=3 AND ?<=1) OR EXISTS(SELECT 1 FROM visits WHERE sid=?)
 ON CONFLICT(sid) DO UPDATE SET seen=excluded.seen,active=excluded.active,
 seconds=MAX(seconds,excluded.seconds),runs=MAX(runs,excluded.runs),
 deaths=MAX(deaths,excluded.deaths),meters=MAX(meters,excluded.meters)
 WHERE visitor=excluded.visitor AND excluded.seconds<=(excluded.seen-first)/1000+4
 AND excluded.runs<=(excluded.seen-first)/500+3`
    )
    .bind(
      sid,
      visitor,
      Math.floor(now / 86400000),
      now,
      now,
      +active,
      seconds,
      runs,
      deaths,
      meters,
      seconds,
      runs,
      sid
    )
    .run()
  if (!result.meta.changes) return reply({}, 409)
  return reply(b.summary ? await totals(db) : { ok: true })
}
