const adminHash='a23375f52ea4593b62de4b29eeca8b2ffd2def8e97591f178461c07ad24d3d11'
const prices=[99,499,1499,2999]
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
const reply=(data,status=200)=>Response.json(data,{headers,status})
async function digest(s){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
}
let init
export async function onRequest({request:r,env}){
 const db=env.ADS,u=new URL(r.url),q=u.searchParams,now=Date.now(),day=86400000
 if(!db)return reply({error:'Offline'},503)
 const sql=(s,...args)=>db.prepare(s).bind(...args)
 if(!init)init=db.exec("CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, token TEXT, created INTEGER, ip TEXT, email TEXT, name TEXT, description TEXT, url TEXT, tier INTEGER, cents INTEGER, image TEXT, state TEXT DEFAULT 'pending', paid INTEGER, start INTEGER, expires INTEGER, note TEXT DEFAULT '', receipt TEXT UNIQUE); CREATE INDEX IF NOT EXISTS active ON orders(state,expires); CREATE INDEX IF NOT EXISTS limits_ip ON orders(ip,created);").catch(e=>{init=null;throw e})
 await init
 const ensureStats=()=>db.exec("CREATE TABLE IF NOT EXISTS stats(id TEXT PRIMARY KEY,views INTEGER DEFAULT 0,clicks INTEGER DEFAULT 0)")
 if(r.method==='GET'){
  if(q.has('image')){
   const item=await sql("SELECT image FROM orders WHERE id=? AND state='live' AND expires>?",q.get('image'),now).first()
   if(!item)return reply({},404)
   return new Response(Uint8Array.from(atob(item.image),c=>c.charCodeAt(0)),{headers:{...headers,'Content-Type':'image/jpeg'}})
  }
  const rows=await sql("SELECT id,name,description,url,tier,expires FROM orders WHERE state='live' AND expires>? ORDER BY id",now).all()
  return reply(rows.results)
 }
 if(r.method!=='POST'||r.headers.get('Origin')!==u.origin||r.headers.get('Content-Type')!=='application/json')return reply({},403)
 if(!(Number(r.headers.get('Content-Length'))<=260000))return reply({},413)
 const raw=await r.text()
 if(raw.length>260000)return reply({},413)
 let b
 try{b=JSON.parse(raw)}catch{return reply({},400)}
 if(!b?.action)return reply({},400)
 const {action,id}=b
 if(action==='views'||action==='clicks'){
  if(typeof id!=='string'||id.length!==36)return reply({},400)
  await ensureStats()
  const col=action==='views'?'views':'clicks'
  await sql("INSERT INTO stats(id,"+col+") SELECT id,1 FROM orders WHERE id=? AND tier>=2 AND state='live' AND expires>? ON CONFLICT(id) DO UPDATE SET "+col+"="+col+"+1",id,now).run()
  return reply({})
 }
 if(action==='submit'){
  const {name,description,email,url,tier,image}=b
  if(![name,description,email,url,image].every(x=>typeof x==='string')||!name.trim()||name.length>48||description.length>100||email.length>160||!/^\S+@[^@\s]+\.\w+$/.test(email)||!Number.isInteger(tier)||!prices[tier]||!b.rights)return reply({},400)
  if(url&&(tier<2||url.length>350||!URL.canParse(url)||new URL(url).protocol!=='https:'||new URL(url).username))return reply({},400)
  if(!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image)||image.length%4||image.length>245000)return reply({},400)
  // Only accept baseline JPEGs at the fixed canvas dimensions.
  const bytes=atob(image),n=i=>bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1)
  let valid=false
  for(let i=2;i+9<bytes.length&&bytes.charCodeAt(i)===255;){
   if(n(i)===0xffc0){valid=n(i+5)===430&&n(i+7)===920;break}
   if(n(i)===0xffda||n(i+2)<2)break
   i+=2+n(i+2)
  }
  if(!valid)return reply({},422)
  const ip=await digest(r.headers.get('CF-Connecting-IP')+'|'+Math.floor(now/day))
  const key=crypto.randomUUID(),token=crypto.randomUUID()
  const result=await sql("INSERT INTO orders(id,token,created,ip,email,name,description,url,tier,cents,image) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM orders WHERE ip=? AND created>?)<5 AND (SELECT count(*) FROM orders WHERE state='pending')<250",key,await digest(token),now,ip,email,name,description,url,tier,prices[tier],image,ip,now-day).run()
  return result.meta.changes?reply({id:key,token}):reply({},429)
 }
 if(action==='status'){
  const row=await sql("SELECT id,name,cents,state,paid,start,expires,note FROM orders WHERE id=? AND token=?",String(id),await digest(String(b.token))).first()
  return row?reply(row):reply({},404)
 }
 if(await digest(r.headers.get('Authorization')||'')!==adminHash)return reply({},401)
 if(action==='list'){
  await ensureStats()
  return reply((await db.prepare('SELECT orders.id,name,email,description,url,tier,cents,state,created,paid,start,expires,note,receipt,views,clicks FROM orders LEFT JOIN stats USING(id) ORDER BY created DESC').all()).results)
 }
 if(action==='preview')return reply(await sql('SELECT image FROM orders WHERE id=?',id).first())
 const note=String(b.note||'').slice(0,240)
 const commands={
  trial:()=>sql("UPDATE orders SET cents=50 WHERE id=? AND state='pending' AND tier=0 AND cents=99 AND paid IS NULL AND receipt IS NULL",id),
  pay:()=>sql("UPDATE orders SET paid=?,state='paid',receipt=? WHERE id=? AND state='pending' AND NOT EXISTS(SELECT 1 FROM orders WHERE receipt=?)",now,b.ref,id,b.ref),
  approve:()=>sql("UPDATE orders SET state='live',start=?,expires=?+CASE WHEN tier=0 THEN ? ELSE ? END WHERE id=? AND state='paid' AND paid IS NOT NULL",now,now,day,30*day,id),
  reject:()=>sql("UPDATE orders SET state='rejected',note=?,image=NULL WHERE id=? AND state IN ('pending','paid')",note,id),
  stop:()=>sql("UPDATE orders SET state='stopped',note=? WHERE id=? AND state='live'",note,id),
  extend:()=>sql("UPDATE orders SET expires=expires+? WHERE id=? AND state='live' AND expires>?",day,id,now),
  refund:()=>sql("UPDATE orders SET state='refunded' WHERE id=? AND paid IS NOT NULL AND state IN ('stopped','rejected')",id)
 }
 if(!Object.hasOwn(commands,action)||!id||(action==='pay'&&!/^[A-Za-z0-9-]{6,50}$/.test(b.ref||''))||(['reject','stop'].includes(action)&&!note.trim()))return reply({},400)
 return (await commands[action]().run()).meta.changes?reply({ok:true}):reply({},409)
}
