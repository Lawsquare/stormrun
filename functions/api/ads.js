import { report } from '../metrics.js'
const adminHash = 'a23375f52ea4593b62de4b29eeca8b2ffd2def8e97591f178461c07ad24d3d11'
// 3 tiers (30 days each): 1 = Standard ($4.99), 2 = Plus ($14.99), 3 = Gold ($29.99)
const prices = { 1: 499, 2: 1499, 3: 2999 }
const cnyMins = { 1: 30, 2: 95, 3: 190 }
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
}
const reply = (data, status = 200) => Response.json(data, { headers, status })

function parseUrls(raw) {
  if (!raw) return []
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.startsWith('https://'))
  return list.length === 3 ? list : []
}
function channels(env) {
  const gr = parseUrls(env.GUMROAD_URLS),
    af = parseUrls(env.AFDIAN_URLS)
  return {
    gumroad: gr.length === 3 && !!env.GUMROAD_SELLER_ID,
    afdian: af.length === 3,
    grUrls: gr,
    afUrls: af,
  }
}
async function digest(s) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('')
}
// Pure JS MD5 for optional Afdian API order verification
function md5(str) {
  const bytes = new TextEncoder().encode(str),
    len = bytes.length
  const words = new Uint32Array((((len + 8) >> 6) + 1) << 4)
  for (let i = 0; i < len; i++) words[i >> 2] |= bytes[i] << ((i & 3) << 3)
  words[len >> 2] |= 0x80 << ((len & 3) << 3)
  words[words.length - 2] = len << 3
  words[words.length - 1] = len >>> 29
  let a = 0x67452301,
    b = 0xefcdab89,
    c = 0x98badcfe,
    d = 0x10325476
  const s = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
  const k = Uint32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296))
  for (let o = 0; o < words.length; o += 16) {
    let A = a,
      B = b,
      C = c,
      D = d
    for (let i = 0; i < 64; i++) {
      let f, g
      if (i < 16) {
        f = (B & C) | (~B & D)
        g = i
      } else if (i < 32) {
        f = (D & B) | (~D & C)
        g = (5 * i + 1) & 15
      } else if (i < 48) {
        f = B ^ C ^ D
        g = (3 * i + 5) & 15
      } else {
        f = C ^ (B | ~D)
        g = (7 * i) & 15
      }
      const shift = s[((i >> 4) << 2) + (i & 3)]
      const tmp = (A + f + k[i] + words[o + g]) >>> 0
      A = D
      D = C
      C = B
      B = (B + ((tmp << shift) | (tmp >>> (32 - shift)))) >>> 0
    }
    a = (a + A) >>> 0
    b = (b + B) >>> 0
    c = (c + C) >>> 0
    d = (d + D) >>> 0
  }
  return [a, b, c, d]
    .map((v) => [0, 8, 16, 24].map((sh) => ((v >>> sh) & 255).toString(16).padStart(2, '0')).join(''))
    .join('')
}

async function handleGumroad(request, env) {
  if (!env.GUMROAD_SELLER_ID) return reply({}, 503)
  const form = await request.formData()
  if (form.get('seller_id') !== env.GUMROAD_SELLER_ID) return reply({}, 401)
  const saleId = String(form.get('sale_id') || '').trim()
  let orderId = String(form.get('url_params[stormrun_id]') || form.get('stormrun_id') || '').trim()
  if (!orderId && form.get('url_params')) {
    try {
      orderId = String(JSON.parse(String(form.get('url_params')))?.stormrun_id || '').trim()
    } catch {}
  }
  if (!saleId || !orderId) return reply({ ok: true })
  const db = env.ADS,
    receipt = 'gr:' + saleId
  if (form.get('refunded') === 'true') {
    await db
      .prepare("UPDATE orders SET state='refunded',image=NULL WHERE receipt=? OR id=?")
      .bind(receipt, orderId)
      .run()
    return reply({ ok: true })
  }
  const o = await db.prepare('SELECT id,cents,state,receipt FROM orders WHERE id=?').bind(orderId).first()
  if (!o || !['unpaid', 'pending', 'checkout'].includes(o.state)) return reply({ ok: true })
  const paidCents = Number(form.get('price') || 0)
  if (paidCents < o.cents) return reply({ ok: true })
  await db
    .prepare("UPDATE orders SET state='paid',paid=?,receipt=? WHERE id=? AND state IN ('unpaid','pending','checkout')")
    .bind(Date.now(), receipt, o.id)
    .run()
  return reply({ ok: true })
}

async function afdianQuery(env, payload) {
  if (!env.AFDIAN_USER_ID || !env.AFDIAN_TOKEN) return null
  const ts = Math.floor(Date.now() / 1000),
    params = JSON.stringify(payload)
  const sign = md5(env.AFDIAN_TOKEN + 'params' + params + 'ts' + ts + 'user_id' + env.AFDIAN_USER_ID)
  const res = await fetch('https://ifdian.net/api/open/query-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: env.AFDIAN_USER_ID, params, ts, sign }),
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) return null
  const j = await res.json()
  return j?.data?.list || null
}
async function verifyAfdianOrder(env, outTradeNo) {
  const list = await afdianQuery(env, { out_trade_no: outTradeNo })
  return list?.find((x) => x.out_trade_no === outTradeNo) || null
}
async function applyAfdianOrder(db, src) {
  if (!src || Number(src.status) !== 2 || !src.out_trade_no) return false
  const uuidMatch = (String(src.custom_order_id || '') + ' ' + String(src.remark || '')).match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
  )
  if (!uuidMatch) return false
  const orderId = uuidMatch[0],
    receipt = 'af:' + src.out_trade_no
  const o = await db.prepare('SELECT id,tier,state FROM orders WHERE id=?').bind(orderId).first()
  if (!o || !['unpaid', 'pending', 'checkout'].includes(o.state)) return false
  const paidCny = Number(src.total_amount || 0)
  if (paidCny < (cnyMins[o.tier] ?? 30)) return false
  const res = await db
    .prepare("UPDATE orders SET state='paid',paid=?,receipt=? WHERE id=? AND state IN ('unpaid','pending','checkout')")
    .bind(Date.now(), receipt, o.id)
    .run()
  return !!res.meta.changes
}
let lastAfSync = 0
async function syncAfdianOrders(env, db, force = false) {
  if (!env.AFDIAN_USER_ID || !env.AFDIAN_TOKEN) return
  const now = Date.now()
  if (!force && now - lastAfSync < 5000) return
  lastAfSync = now
  try {
    const list = await afdianQuery(env, { page: 1, per_page: 50 })
    if (!list) return
    for (const src of list) await applyAfdianOrder(db, src)
  } catch {}
}

async function handleAfdian(request, env) {
  let body
  try {
    body = await request.json()
  } catch {
    return Response.json({ ec: 400, em: 'bad json' })
  }
  const ord = body?.data?.order
  if (!ord?.out_trade_no) return Response.json({ ec: 200, em: '' })
  const verified = await verifyAfdianOrder(env, ord.out_trade_no)
  await applyAfdianOrder(env.ADS, verified || ord)
  return Response.json({ ec: 200, em: '' })
}

function buildCheckoutUrl(env, o, provider) {
  const ch = channels(env),
    idx = o.tier - 1
  if (idx < 0 || idx > 2) return null
  if (provider === 'gumroad' && ch.gumroad) {
    const u = new URL(ch.grUrls[idx])
    u.searchParams.set('stormrun_id', o.id)
    if (o.email) u.searchParams.set('email', o.email)
    return u.toString()
  }
  if (provider === 'afdian' && ch.afdian) {
    const u = new URL(ch.afUrls[idx])
    u.searchParams.set('custom_order_id', o.id)
    return u.toString()
  }
  return null
}

let init
export async function onRequest({ request: r, env }) {
  const db = env.ADS,
    u = new URL(r.url),
    q = u.searchParams,
    now = Date.now(),
    day = 86400000
  if (!db) return reply({ error: 'Offline' }, 503)
  const sql = (s, ...args) => db.prepare(s).bind(...args)
  if (!init)
    init = db
      .exec(
        "CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, token TEXT, created INTEGER, ip TEXT, email TEXT, name TEXT, description TEXT, url TEXT, tier INTEGER, cents INTEGER, image TEXT, state TEXT DEFAULT 'pending', paid INTEGER, start INTEGER, expires INTEGER, note TEXT DEFAULT '', receipt TEXT UNIQUE); CREATE INDEX IF NOT EXISTS active ON orders(state,expires); CREATE INDEX IF NOT EXISTS limits_ip ON orders(ip,created);"
      )
      .catch((e) => {
        init = null
        throw e
      })
  await init
  if (r.method === 'POST' && q.has('gumroad')) return handleGumroad(r, env)
  if (r.method === 'POST' && q.has('afdian')) return handleAfdian(r, env)
  if (r.method === 'GET' && q.has('checkout')) {
    const ch = channels(env)
    return reply({ online: ch.gumroad || ch.afdian, gumroad: ch.gumroad, afdian: ch.afdian })
  }
  const ensureStats = () =>
    db.exec('CREATE TABLE IF NOT EXISTS stats(id TEXT PRIMARY KEY,views INTEGER DEFAULT 0,clicks INTEGER DEFAULT 0)')
  if (r.method === 'GET') {
    if (q.has('image')) {
      const item = await sql(
        "SELECT image FROM orders WHERE id=? AND state='live' AND expires>?",
        q.get('image'),
        now
      ).first()
      if (!item) return reply({}, 404)
      return new Response(
        Uint8Array.from(atob(item.image), (c) => c.charCodeAt(0)),
        { headers: { ...headers, 'Content-Type': 'image/jpeg' } }
      )
    }
    const rows = await sql(
      "SELECT id,name,description,url,tier,expires FROM orders WHERE state='live' AND expires>? ORDER BY id",
      now
    ).all()
    return reply(rows.results)
  }
  if (
    r.method !== 'POST' ||
    r.headers.get('Origin') !== u.origin ||
    r.headers.get('Content-Type') !== 'application/json'
  )
    return reply({}, 403)
  if (!(Number(r.headers.get('Content-Length')) <= 260000)) return reply({}, 413)
  const raw = await r.text()
  if (raw.length > 260000) return reply({}, 413)
  let b
  try {
    b = JSON.parse(raw)
  } catch {
    return reply({}, 400)
  }
  if (!b?.action) return reply({}, 400)
  const { action, id } = b
  if (action === 'views' || action === 'clicks') {
    if (typeof id !== 'string' || id.length !== 36) return reply({}, 400)
    await ensureStats()
    const col = action === 'views' ? 'views' : 'clicks'
    await sql(
      'INSERT INTO stats(id,' +
        col +
        ") SELECT id,1 FROM orders WHERE id=? AND tier>=2 AND state='live' AND expires>? ON CONFLICT(id) DO UPDATE SET " +
        col +
        '=' +
        col +
        '+1',
      id,
      now
    ).run()
    return reply({})
  }
  if (action === 'submit') {
    const { name, description, email, url, tier, image } = b
    const ch = channels(env)
    if (
      ![name, description, email, url, image].every((x) => typeof x === 'string') ||
      !name.trim() ||
      name.length > 48 ||
      description.length > 100 ||
      email.length > 160 ||
      !/^\S+@[^@\s]+\.\w+$/.test(email) ||
      !Number.isInteger(tier) ||
      !prices[tier] ||
      !b.rights
    )
      return reply({}, 400)
    if (
      url &&
      (tier < 2 ||
        url.length > 350 ||
        !URL.canParse(url) ||
        new URL(url).protocol !== 'https:' ||
        new URL(url).username)
    )
      return reply({}, 400)
    if (!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length % 4 || image.length > 245000) return reply({}, 400)
    // Only accept baseline JPEGs at the fixed landscape (920x430) or portrait (430x920) dimensions.
    const bytes = atob(image),
      n = (i) => bytes.charCodeAt(i) * 256 + bytes.charCodeAt(i + 1)
    let valid = false
    for (let i = 2; i + 9 < bytes.length && bytes.charCodeAt(i) === 255;) {
      if (n(i) === 0xffc0) {
        const ih = n(i + 5),
          iw = n(i + 7)
        valid = (iw === 920 && ih === 430) || (iw === 430 && ih === 920)
        break
      }
      if (n(i) === 0xffda || n(i + 2) < 2) break
      i += 2 + n(i + 2)
    }
    if (!valid) return reply({}, 422)
    const ip = await digest(r.headers.get('CF-Connecting-IP') + '|' + Math.floor(now / day))
    const key = crypto.randomUUID(),
      token = crypto.randomUUID()
    const hasOnline = ch.gumroad || ch.afdian
    const result = await sql(
      "INSERT INTO orders(id,token,created,ip,email,name,description,url,tier,cents,image,state) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM orders WHERE ip=? AND created>? AND paid IS NOT NULL)<5 AND (SELECT count(*) FROM orders WHERE ip=? AND created>? AND paid IS NULL)<30 AND (SELECT count(*) FROM orders WHERE state IN ('pending','checkout','creating','unpaid') AND created>?)<250",
      key,
      await digest(token),
      now,
      ip,
      email,
      name,
      description,
      url,
      tier,
      prices[tier],
      image,
      hasOnline ? 'unpaid' : 'pending',
      ip,
      now - day,
      ip,
      now - day,
      now - 7 * day
    ).run()
    return result.meta.changes ? reply({ id: key, token }) : reply({}, 429)
  }
  if (action === 'checkout') {
    const o = await sql(
      'SELECT id,state,email,tier,cents FROM orders WHERE id=? AND token=?',
      String(id),
      await digest(String(b.token))
    ).first()
    if (!o) return reply({}, 404)
    if (!['checkout', 'unpaid', 'pending'].includes(o.state)) return reply({}, 409)
    const url = buildCheckoutUrl(env, o, b.provider)
    if (!url) return reply({}, 503)
    await sql("UPDATE orders SET state='unpaid' WHERE id=? AND state IN ('pending','checkout')", o.id).run()
    return reply({ url })
  }
  if (action === 'status') {
    let row = await sql(
      'SELECT id,name,tier,cents,state,paid,start,expires,note FROM orders WHERE id=? AND token=?',
      String(id),
      await digest(String(b.token))
    ).first()
    if (row && ['unpaid', 'pending', 'checkout'].includes(row.state)) {
      await syncAfdianOrders(env, db)
      row = await sql(
        'SELECT id,name,tier,cents,state,paid,start,expires,note FROM orders WHERE id=? AND token=?',
        String(id),
        await digest(String(b.token))
      ).first()
    }
    return row ? reply(row) : reply({}, 404)
  }
  if ((await digest(r.headers.get('Authorization') || '')) !== adminHash) return reply({}, 401)
  if (action === 'metrics') {
    await ensureStats()
    return reply(await report(db, now))
  }
  if (action === 'queue') {
    await syncAfdianOrders(env, db)
    return reply((await db.prepare("SELECT id FROM orders WHERE state='paid' ORDER BY created DESC").all()).results)
  }
  if (action === 'list') {
    await syncAfdianOrders(env, db, true)
    await ensureStats()
    return reply(
      (
        await db
          .prepare(
            'SELECT orders.id,name,email,description,url,tier,cents,state,created,paid,start,expires,note,receipt,views,clicks FROM orders LEFT JOIN stats USING(id) ORDER BY created DESC'
          )
          .all()
      ).results
    )
  }
  if (action === 'preview') return reply(await sql('SELECT image FROM orders WHERE id=?', id).first())
  const note = String(b.note || '').slice(0, 240)
  const commands = {
    pay: () =>
      sql(
        "UPDATE orders SET paid=?,state='paid',receipt=? WHERE id=? AND state IN ('pending','unpaid','checkout') AND NOT EXISTS(SELECT 1 FROM orders WHERE receipt=?)",
        now,
        b.ref,
        id,
        b.ref
      ),
    approve: () =>
      sql(
        "UPDATE orders SET state='live',start=?,expires=?+? WHERE id=? AND state='paid' AND paid IS NOT NULL",
        now,
        now,
        30 * day,
        id
      ),
    reject: () =>
      sql(
        "UPDATE orders SET state='rejected',note=?,image=NULL WHERE id=? AND state IN ('pending','unpaid','checkout','paid')",
        note,
        id
      ),
    stop: () => sql("UPDATE orders SET state='stopped',note=? WHERE id=? AND state='live'", note, id),
    extend: () => sql("UPDATE orders SET expires=expires+? WHERE id=? AND state='live' AND expires>?", day, id, now),
    refund: () =>
      sql("UPDATE orders SET state='refunded' WHERE id=? AND paid IS NOT NULL AND state IN ('stopped','rejected')", id),
  }
  if (
    !Object.hasOwn(commands, action) ||
    !id ||
    (action === 'pay' && !/^[A-Za-z0-9:_-]{4,64}$/.test(b.ref || '')) ||
    (['reject', 'stop'].includes(action) && !note.trim())
  )
    return reply({}, 400)
  return (await commands[action]().run()).meta.changes ? reply({ ok: true }) : reply({}, 409)
}
