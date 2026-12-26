const DAY = 86400000
let setup
export async function ready(db) {
  if (!setup)
    setup = db
      .exec(
        [
          'CREATE TABLE IF NOT EXISTS visits (sid TEXT PRIMARY KEY,visitor TEXT NOT NULL,day INTEGER NOT NULL,first INTEGER NOT NULL,seen INTEGER NOT NULL,active INTEGER NOT NULL,seconds INTEGER NOT NULL,runs INTEGER NOT NULL,deaths INTEGER NOT NULL,meters INTEGER NOT NULL)',
          'CREATE INDEX IF NOT EXISTS visits_seen ON visits(seen)',
          'CREATE INDEX IF NOT EXISTS visits_cohort ON visits(day,visitor)',
        ].join(';\n')
      )
      .catch((e) => {
        setup = null
        throw e
      })
  await setup
}
// Freeze the five pre-v1.38 all-time records. A later personal best is already in visits.
const legacyRuns = [37784, 7801, 4896, 4202, 3684]
const baseline = { runs: legacyRuns.length, meters: legacyRuns.reduce((sum, n) => sum + n, 0), initialDeaths: 100 }
export async function totals(db) {
  const actual = await db
    .prepare('SELECT COALESCE(SUM(deaths),0) deaths,COALESCE(SUM(meters),0) meters FROM visits')
    .first()
  return {
    deaths: actual.deaths + baseline.runs + baseline.initialDeaths,
    meters: actual.meters + baseline.meters,
    baseline,
  }
}
export async function report(db, now) {
  await ready(db)
  const today = Math.floor(now / DAY)
  const live = await db
    .prepare('SELECT COUNT(DISTINCT visitor) n FROM visits WHERE active=1 AND seen>?')
    .bind(now - 65000)
    .first()
  const days = await db
    .prepare(
      `SELECT day,COUNT(*) pv,COUNT(DISTINCT visitor) uv,
  COUNT(DISTINCT CASE WHEN runs>0 OR seconds>0 THEN visitor END) players,
  SUM(runs) runs,SUM(deaths) deaths,SUM(seconds) seconds,SUM(meters) meters
  FROM visits WHERE day>=? GROUP BY day ORDER BY day DESC`
    )
    .bind(today - 13)
    .all()
  const retention = await db
    .prepare(
      `WITH cohort AS (SELECT visitor,min(day) d FROM visits GROUP BY visitor)
  SELECT COUNT(*) eligible, SUM(EXISTS(SELECT 1 FROM visits v WHERE v.day=c.d+1 AND v.visitor=c.visitor)) retained
  FROM cohort c WHERE d<=?`
    )
    .bind(today - 2)
    .first()
  const ads = await db
    .prepare(`SELECT o.name,s.views,s.clicks FROM stats s JOIN orders o ON s.id=o.id ORDER BY s.views DESC`)
    .all()
  return { today, live: live.n, days: days.results, retention, ads: ads.results, ...(await totals(db)) }
}
