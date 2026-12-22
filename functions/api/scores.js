const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
const reply=(data,status=200)=>Response.json(data,{headers,status})

function weekKey(now){
 // UTC Monday 00:00:00
 const week=604800000,offset=345600000
 return Math.floor((now-offset)/week)*week+offset
}
async function digest(s){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
}

let init
async function ensure(db){
 if(!init){
  init=db.exec(
   "CREATE TABLE IF NOT EXISTS score_regions(pid TEXT PRIMARY KEY,region TEXT NOT NULL);\n"+
   "CREATE TABLE IF NOT EXISTS scores(pid TEXT PRIMARY KEY, name TEXT NOT NULL, meters INTEGER NOT NULL, duration INTEGER NOT NULL, updated INTEGER NOT NULL, week_meters INTEGER NOT NULL DEFAULT 0, week_duration INTEGER NOT NULL DEFAULT 0, week_start INTEGER NOT NULL DEFAULT 0, ip TEXT);" +
   "CREATE INDEX IF NOT EXISTS scores_all ON scores(meters DESC, updated ASC);" +
   "CREATE INDEX IF NOT EXISTS scores_week ON scores(week_start, week_meters DESC, updated ASC);"
  ).then(async()=>{
   // Archive the confirmed December probe batch atomically. Keep the original
   // scores and flags together for recovery, without affecting visit counters.
   const cutoff=Date.parse('2026-12-22T12:23:55Z')
   await db.exec("CREATE TABLE IF NOT EXISTS score_archive_20261222 AS SELECT scores.*,region FROM scores LEFT JOIN score_regions USING(pid) WHERE 0;\nCREATE UNIQUE INDEX IF NOT EXISTS archive_20261222_key ON score_archive_20261222(pid,updated);")
   await db.batch([
    db.prepare(`INSERT OR IGNORE INTO score_archive_20261222
     SELECT s.*,r.region FROM scores s JOIN score_regions r USING(pid)
     WHERE s.name='probe' AND r.region='SG' AND s.updated<=?
     AND (s.meters>=300000 OR s.ip IN (SELECT ip FROM scores WHERE name='probe' AND meters>=300000 AND updated<=?))`).bind(cutoff,cutoff),
    db.prepare(`DELETE FROM score_regions WHERE pid IN (SELECT pid FROM scores JOIN score_archive_20261222 USING(pid,updated,name,meters))`),
    db.prepare(`DELETE FROM scores WHERE EXISTS (SELECT 1 FROM score_archive_20261222 a WHERE a.pid=scores.pid AND a.updated=scores.updated AND a.name=scores.name AND a.meters=scores.meters)`)
   ])
  }).catch(e=>{init=null;throw e})
 }
 await init
}

async function queryBoard(db,scope,pid,wk){
 const isWeek=scope==='week'
 const topSql=isWeek
  ?"SELECT pid,name,(SELECT region FROM score_regions WHERE pid=scores.pid) region,week_meters AS meters,week_duration AS duration FROM scores WHERE week_start=? AND week_meters>0 ORDER BY week_meters DESC, updated ASC LIMIT 15"
  :"SELECT pid,name,(SELECT region FROM score_regions WHERE pid=scores.pid) region,meters,duration FROM scores WHERE meters>0 ORDER BY meters DESC, updated ASC LIMIT 15"
 const topRes=isWeek?await db.prepare(topSql).bind(wk).all():await db.prepare(topSql).all()
 const top=topRes.results.map((r,i)=>({rank:i+1,region:r.region||null,name:r.name,meters:r.meters,duration:r.duration,me:!!pid&&r.pid===pid}))
 const totalRow=isWeek
  ?await db.prepare("SELECT count(*) AS c FROM scores WHERE week_start=? AND week_meters>0").bind(wk).first()
  :await db.prepare("SELECT count(*) AS c FROM scores WHERE meters>0").first()
 let me=null
 if(pid){
  const mine=await db.prepare("SELECT name,meters,duration,updated,week_meters,week_duration,week_start FROM scores WHERE pid=?").bind(pid).first()
  if(mine){
   if(isWeek){
    if(mine.week_start===wk&&mine.week_meters>0){
     const above=await db.prepare("SELECT count(*) AS c FROM scores WHERE week_start=? AND (week_meters>? OR (week_meters=? AND updated<?))").bind(wk,mine.week_meters,mine.week_meters,mine.updated).first()
     me={rank:(above?.c||0)+1,name:mine.name,meters:mine.week_meters,duration:mine.week_duration}
    }
   }else if(mine.meters>0){
    const above=await db.prepare("SELECT count(*) AS c FROM scores WHERE meters>? OR (meters=? AND updated<?)").bind(mine.meters,mine.meters,mine.updated).first()
    me={rank:(above?.c||0)+1,name:mine.name,meters:mine.meters,duration:mine.duration}
   }
  }
 }
 return {scope:isWeek?'week':'all',top,me,total:totalRow?.c||0}
}

export async function onRequest({request:r,env}){
 const db=env.ADS,u=new URL(r.url),q=u.searchParams,now=Date.now(),wk=weekKey(now)
 if(!db)return reply({error:'Offline'},503)
 await ensure(db)
 if(r.method==='GET'){
  const scope=q.get('scope')==='week'?'week':'all'
  const pid=String(q.get('pid')||'').trim()
  return reply(await queryBoard(db,scope,/^[A-Za-z0-9_-]{8,48}$/.test(pid)?pid:'',wk))
 }
 if(r.method!=='POST'||r.headers.get('Origin')!==u.origin||r.headers.get('Content-Type')!=='application/json')return reply({},403)
 if(!(Number(r.headers.get('Content-Length'))<=1024))return reply({},413)
 let b
 try{b=JSON.parse(await r.text())}catch{return reply({},400)}
 const pid=String(b?.pid||'').trim()
 const name=String(b?.name||'').replace(/[\u0000-\u001F\u007F]/g,'').replace(/\s+/g,' ').trim().slice(0,16)
 const meters=Math.floor(Number(b?.meters))
 const duration=Math.max(1,Math.floor(Number(b?.duration)))
 const scope=b?.scope==='week'?'week':'all'
 if(!/^[A-Za-z0-9_-]{8,48}$/.test(pid)||!name||!Number.isFinite(meters)||meters<10||meters>500000||!Number.isFinite(duration)||duration>86400)return reply({error:'Invalid score'},400)
 // Anti-cheat sanity check: average speed cannot exceed 260 m/s
 if(meters/duration>260)return reply({error:'Invalid run'},400)
 const ip=await digest((r.headers.get('CF-Connecting-IP')||'')+'|'+Math.floor(now/3600000))
 const recent=await db.prepare("SELECT count(*) AS c FROM scores WHERE ip=? AND updated>?").bind(ip,now-3600000).first()
 const existing=await db.prepare("SELECT meters,duration,updated,week_meters,week_duration,week_start FROM scores WHERE pid=?").bind(pid).first()
 if(!existing&&(recent?.c||0)>=25)return reply({error:'Too many submissions'},429)
 if(existing&&now-existing.updated<3000)return reply({error:'Too fast'},429)
 if(!existing){
  await db.prepare("INSERT INTO scores(pid,name,meters,duration,updated,week_meters,week_duration,week_start,ip) VALUES(?,?,?,?,?,?,?,?,?)")
   .bind(pid,name,meters,duration,now,meters,duration,wk,ip).run()
 }else{
  const bestAll=meters>existing.meters
  const newMeters=bestAll?meters:existing.meters
  const newDur=bestAll?duration:existing.duration
  const sameWeek=existing.week_start===wk
  const prevWm=sameWeek?existing.week_meters:0
  const bestWeek=!sameWeek||meters>prevWm
  const newWm=bestWeek?meters:prevWm
  const newWd=bestWeek?duration:existing.week_duration
  await db.prepare("UPDATE scores SET name=?,meters=?,duration=?,updated=?,week_meters=?,week_duration=?,week_start=?,ip=? WHERE pid=?")
   .bind(name,newMeters,newDur,now,newWm,newWd,wk,ip,pid).run()
 }
 const region=r.cf?.country
 if(/^[A-Z]{2}$/.test(region)&&region!=="XX")await db.prepare("INSERT OR REPLACE INTO score_regions(pid,region) VALUES(?,?)").bind(pid,region).run()
 return reply({ok:true,...(await queryBoard(db,scope,pid,wk))})
}
