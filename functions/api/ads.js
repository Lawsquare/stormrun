const adminHash='a23375f52ea4593b62de4b29eeca8b2ffd2def8e97591f178461c07ad24d3d11'
const prices=[99,499,1499,2999]
function enabled(e){
 return !!(e.WC_URL?.startsWith('https://')&&e.WC_KEY&&e.WC_SECRET&&e.WC_HOOK&&/^[1-9]\d*$/.test(e.WC_PRODUCT))
}
async function store(e,path,data){
 const res=await fetch(e.WC_URL.replace(/\/$/,'')+'/wp-json/wc/v3/orders'+path,{
  method:data?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Basic '+btoa(e.WC_KEY+':'+e.WC_SECRET),'Content-Type':'application/json'},
  body:data?JSON.stringify(data):undefined
 })
 if(!res.ok)throw Error('Store response '+res.status)
 return res.json()
}
const usd=o=>(o.cents/100).toFixed(2)
function verifyOrder(order,o){
 if(order.currency!=='USD'||order.total!==usd(o)||!order.meta_data?.some(m=>m.key==='stormrun_id'&&m.value===o.id)||!Number.isSafeInteger(order.id)||o.receipt&&o.receipt!=='wc:'+order.id)throw Error('Order mismatch')
}
async function checkout(env,o){
 const db=env.ADS
 let order
 if(o.state==='checkout'){
  const locked=await db.prepare("UPDATE orders SET state='creating' WHERE id=? AND state='checkout'").bind(o.id).run()
  if(!locked.meta.changes)return reply({},409)
  order=await store(env,'',{
   currency:'USD',status:'pending',billing:{email:o.email},payment_method:'ppcp-gateway',
   meta_data:[{key:'stormrun_id',value:o.id}],
   line_items:[{product_id:Number(env.WC_PRODUCT),name:'Stormrun / '+['24h','Standard','Plus','Gold'][o.tier],quantity:1,total:usd(o),subtotal:usd(o)}]
  })
  verifyOrder(order,o)
  await db.prepare("UPDATE orders SET receipt=?,state='unpaid' WHERE id=? AND state='creating'").bind('wc:'+order.id,o.id).run()
 }else if(o.state==='unpaid'&&o.receipt?.startsWith('wc:')){
  order=await store(env,'/'+Number(o.receipt.slice(3)))
  verifyOrder(order,o)
 }else return reply({},409)
 if(order.status!=='pending'||new URL(order.payment_url).origin!==new URL(env.WC_URL).origin)return reply({},409)
 return reply({url:order.payment_url})
}
async function reconcile(env,wid){
 const db=env.ADS,receipt='wc:'+wid
 const o=await db.prepare('SELECT id,cents,state,receipt FROM orders WHERE receipt=?').bind(receipt).first()
 if(!o)return
 const order=await store(env,'/'+wid)
 verifyOrder(order,o)
 if(order.status==='refunded'){
  await db.prepare("UPDATE orders SET state='refunded',image=NULL WHERE receipt=?").bind(receipt).run()
 }else if(order.status==='cancelled'){
  await db.prepare("UPDATE orders SET state='stopped' WHERE receipt=? AND state IN ('live','paid','unpaid')").bind(receipt).run()
 }else if(['processing','completed'].includes(order.status)&&order.date_paid&&order.transaction_id&&order.payment_method==='ppcp-gateway'&&!order.refunds?.length){
  await db.prepare("UPDATE orders SET state='paid',paid=? WHERE receipt=? AND state='unpaid'").bind(Date.now(),receipt).run()
 }
}
async function webhook(request,env){
 if(!enabled(env))return reply({},503)
 const raw=await request.text()
 if(/^webhook_id=\d+$/.test(raw))return reply({})
 const sig=request.headers.get('X-WC-Webhook-Signature')||''
 if(!/^[A-Za-z0-9+/]{43}=$/.test(sig))return reply({},401)
 const enc=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',enc.encode(env.WC_HOOK),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(atob(sig),c=>c.charCodeAt(0)),enc.encode(raw)))return reply({},401)
 const {id}=JSON.parse(raw)
 if(!Number.isSafeInteger(id))return reply({},400)
 await reconcile(env,id)
 return reply({})
}
async function decline(env,o,note){
 const db=env.ADS,wid=Number(o.receipt.slice(3))
 const locked=await db.prepare("UPDATE orders SET state='refunding',note=? WHERE id=? AND state='paid'").bind(note,o.id).run()
 if(!locked.meta.changes)return reply({},409)
 try{
  const order=await store(env,'/'+wid)
  verifyOrder(order,o)
  if(order.payment_method!=='ppcp-gateway'||!order.transaction_id||order.refunds?.length)throw Error('Review')
  await store(env,'/'+wid+'/refunds',{amount:usd(o),reason:'Stormrun ad declined',api_refund:true})
  await reconcile(env,wid)
 }catch{
  await db.prepare("UPDATE orders SET state='refund_check' WHERE id=? AND state='refunding'").bind(o.id).run()
 }
 return reply({ok:true})
}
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
 if(r.method==='POST'&&q.has('wc'))return webhook(r,env)
 if(r.method==='GET'&&q.has('checkout'))return reply({online:enabled(env)})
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
  if(Boolean(b.online)!==enabled(env))return reply({},409)
  const result=await sql("INSERT INTO orders(id,token,created,ip,email,name,description,url,tier,cents,image,state) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM orders WHERE ip=? AND created>?)<5 AND (SELECT count(*) FROM orders WHERE state IN ('pending','checkout','creating','unpaid') AND created>?)<250",key,await digest(token),now,ip,email,name,description,url,tier,prices[tier],image,enabled(env)?'checkout':'pending',ip,now-day,now-7*day).run()
  return result.meta.changes?reply({id:key,token}):reply({},429)
 }
 if(action==='checkout'&&enabled(env)){
  const o=await sql('SELECT id,state,email,tier,cents,receipt FROM orders WHERE id=? AND token=?',String(id),await digest(String(b.token))).first()
  if(!o)return reply({},404)
  try{return await checkout(env,o)}catch{return reply({},502)}
 }
 if(action==='status'){
  const row=await sql("SELECT id,name,cents,state,paid,start,expires,note FROM orders WHERE id=? AND token=?",String(id),await digest(String(b.token))).first()
  return row?reply(row):reply({},404)
 }
 if(await digest(r.headers.get('Authorization')||'')!==adminHash)return reply({},401)
 if(action==='queue')return reply((await db.prepare("SELECT id FROM orders WHERE state='paid' ORDER BY created DESC").all()).results)
 if(action==='list'){
  await ensureStats()
  return reply((await db.prepare('SELECT orders.id,name,email,description,url,tier,cents,state,created,paid,start,expires,note,receipt,views,clicks FROM orders LEFT JOIN stats USING(id) ORDER BY created DESC').all()).results)
 }
 if(action==='preview')return reply(await sql('SELECT image FROM orders WHERE id=?',id).first())
 const note=String(b.note||'').slice(0,240)
 if(action==='reject'&&id&&note.trim()){
  const o=await sql("SELECT id,receipt,cents FROM orders WHERE id=? AND state='paid'",id).first()
  if(o?.receipt?.startsWith('wc:'))return decline(env,o,note)
 }
 const commands={
  trial:()=>sql("UPDATE orders SET cents=50 WHERE id=? AND state='pending' AND tier=0 AND cents=99 AND paid IS NULL AND receipt IS NULL",id),
  pay:()=>sql("UPDATE orders SET paid=?,state='paid',receipt=? WHERE id=? AND state='pending' AND NOT EXISTS(SELECT 1 FROM orders WHERE receipt=?)",now,b.ref,id,b.ref),
  approve:()=>sql("UPDATE orders SET state='live',start=?,expires=?+CASE WHEN tier=0 THEN ? ELSE ? END WHERE id=? AND state='paid' AND paid IS NOT NULL",now,now,day,30*day,id),
  reject:()=>sql("UPDATE orders SET state='rejected',note=?,image=NULL WHERE id=? AND state IN ('pending','paid') AND COALESCE(receipt,'') NOT LIKE 'wc:%'",note,id),
  stop:()=>sql("UPDATE orders SET state='stopped',note=? WHERE id=? AND state='live'",note,id),
  extend:()=>sql("UPDATE orders SET expires=expires+? WHERE id=? AND state='live' AND expires>?",day,id,now),
  refund:()=>sql("UPDATE orders SET state='refunded' WHERE id=? AND paid IS NOT NULL AND state IN ('stopped','rejected')",id)
 }
 if(!Object.hasOwn(commands,action)||!id||(action==='pay'&&!/^[A-Za-z0-9-]{6,50}$/.test(b.ref||''))||(['reject','stop'].includes(action)&&!note.trim()))return reply({},400)
 return (await commands[action]().run()).meta.changes?reply({ok:true}):reply({},409)
}
