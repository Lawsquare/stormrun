import { STORAGE_KEYS } from './config.js'

// Global leaderboard, activity reporting, and ad campaign views (Cloudflare Pages Functions).
/**
 * @param {object} deps
 * @param {() => string} deps.getLang
 * @param {() => number} deps.getFlight
 * @param {() => number} deps.getAge
 * @param {() => string} deps.getMode
 */
export function createLeaderboard({ getLang, getFlight, getAge, getMode }) {
  /** @type {() => void} */
  let updateBoardLang = () => {}
  /** @type {(panel: string) => void} */
  let onBoardPanel = () => {}
  /** @type {() => void} */
  let resetBoardRun = () => {}

  const online = location.protocol === 'https:' || location.hostname === 'localhost'
  /** @param {string} id */
  const $ = (id) => /** @type {any} */ (document.getElementById(id))
  const box = $('boardBox'),
    listEl = $('rankList'),
    meEl = $('rankMe')
  const form = $('rankForm'),
    nameIn = $('rankName'),
    sendBtn = $('rankSend')
  const tabAll = $('tabAll'),
    tabWeek = $('tabWeek'),
    titleEl = $('boardTitle')
  if (online && box) {
    box.hidden = false
    let pid = '',
      scope = 'all',
      runSubmitted = false,
      lastData = null
    try {
      pid = localStorage.getItem(STORAGE_KEYS.pid) || ''
      if (!/^[A-Za-z0-9_-]{8,48}$/.test(pid)) {
        pid = crypto.randomUUID
          ? crypto.randomUUID().replace(/-/g, '')
          : Math.random().toString(36).slice(2) + Date.now().toString(36)
        localStorage.setItem(STORAGE_KEYS.pid, pid)
      }
      nameIn.value = localStorage.getItem(STORAGE_KEYS.nick) || ''
    } catch {
      pid = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
    }
    const stats = $('globalStats'),
      notice = $('rankNotice')
    let totals = null
    function showTotals() {
      if (!totals || (!totals.deaths && !totals.meters)) return
      stats.hidden = false
      const zh = getLang() === 'zh',
        locale = zh ? 'zh-CN' : 'en-US'
      stats.querySelector('h2 span').textContent = zh ? '全球玩家累计数据' : 'ALL PLAYERS · WORLDWIDE'
      const labels = stats.querySelectorAll('label'),
        values = stats.querySelectorAll('b')
      labels[0].textContent = zh ? '死亡总次数' : 'TOTAL DEATHS'
      labels[1].textContent = zh ? '逃亡总里程' : 'TOTAL DISTANCE'
      values[0].textContent = totals.deaths.toLocaleString(locale)
      values[1].textContent = (totals.meters / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })
      stats.querySelector('i').textContent = zh ? '次' : ''
      const note = stats.querySelector('.baseline'),
        base = totals.baseline
      note.hidden = !base
      if (base)
        note.textContent = zh
          ? '含历史上榜 ' + base.runs + ' 局，死亡数另含初始值 ' + base.initialDeaths + ' 次'
          : 'Includes ' + base.runs + ' past runs and ' + base.initialDeaths + ' extra starting deaths'
    }
    const codes =
      'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CP CR CU CV CW CX CY CZ DE DG DJ DK DM DO DZ EC EE EG EH ER ES ET EU FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PC PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM UN US UY UZ VA VC VE VG VI VN VU WF WS XK XX YE YT ZA ZM ZW'.split(
        ' '
      )
    function flag(region) {
      const el = document.createElement('span'),
        idx = codes.indexOf(region)
      el.className = 'regionFlag'
      if (idx < 0) {
        el.classList.add('unknown')
        el.textContent = '🌐'
        el.title = getLang() === 'zh' ? '地区未知' : 'Unknown region'
      } else {
        el.style.backgroundPosition = -20 * (idx % 16) + 'px ' + -15 * Math.floor(idx / 16) + 'px'
        el.title = region
        try {
          el.title = new Intl.DisplayNames([getLang() === 'zh' ? 'zh-CN' : 'en'], { type: 'region' }).of(region)
        } catch {}
      }
      el.setAttribute('role', 'img')
      el.setAttribute('aria-label', el.title)
      return el
    }
    // Use a separate pseudonymous visitor key. No nicknames or raw IPs in activity records.
    /** @type {(summary?: boolean, active?: boolean) => Promise<void>} */
    let reportActivity = async () => {}
    /** @type {() => void} */
    let beginRun = () => {}
    /** @type {() => void} */
    let endRun = () => {}
    if (window.crypto?.randomUUID && crypto.subtle) {
      let sid = crypto.randomUUID(),
        runs = 0,
        deaths = 0,
        seconds = 0,
        meters = 0,
        lastAge = 0,
        lastFlight = 0,
        inRun = false
      let day = Math.floor(Date.now() / 86400000)
      const visitor = crypto.subtle
        .digest('SHA-256', new TextEncoder().encode('visit:' + pid))
        .then((data) => Array.from(new Uint8Array(data), (n) => n.toString(16).padStart(2, '0')).join(''))
      function count() {
        if (!inRun) return
        seconds += Math.max(0, getAge() - lastAge)
        meters += Math.max(0, getFlight() - lastFlight)
        lastAge = getAge()
        lastFlight = getFlight()
      }
      reportActivity = async (summary = false, active = !document.hidden) => {
        const today = Math.floor(Date.now() / 86400000)
        if (today !== day) {
          day = today
          sid = crypto.randomUUID()
          runs = inRun ? 1 : 0
          seconds = meters = deaths = 0
        }
        count()
        const data = { sid, runs, deaths, seconds: Math.floor(seconds), meters: Math.floor(meters), active, summary }
        try {
          data.visitor = await visitor
          const res = await fetch('/api/activity', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
            keepalive: true,
          })
          if (res.ok && summary) {
            totals = await res.json()
            showTotals()
          }
        } catch {}
      }
      beginRun = () => {
        inRun = true
        runs++
        lastAge = lastFlight = 0
        reportActivity()
      }
      endRun = () => {
        if (!inRun) return
        count()
        inRun = false
        deaths++
      }
      document.addEventListener('visibilitychange', () => reportActivity(!document.hidden))
      window.addEventListener('pagehide', () => reportActivity(false, false))
      setInterval(() => {
        if (!document.hidden) reportActivity(getMode() !== 'play')
      }, 30000)
      reportActivity(true)
    }
    const renderBoard = (data) => {
      if (data) lastData = data
      const d = lastData
      listEl.replaceChildren()
      if (!d) {
        const li = document.createElement('li')
        li.textContent = getLang() === 'zh' ? '加载中…' : 'Loading…'
        listEl.append(li)
        meEl.textContent = ''
        return
      }
      if (!d.top?.length) {
        const li = document.createElement('li')
        li.style.gridTemplateColumns = '1fr'
        li.style.color = '#7fa8be'
        li.textContent = getLang() === 'zh' ? '暂无记录，成为第一名！' : 'No runs yet — claim #1!'
        listEl.append(li)
      } else {
        for (const r of d.top) {
          const li = document.createElement('li')
          if (r.me) li.classList.add('me')
          if (r.rank <= 3) li.classList.add('top3')
          const rk = document.createElement('span')
          rk.className = 'rk'
          rk.textContent = '#' + r.rank
          const nm = document.createElement('span')
          nm.className = 'nm'
          nm.append(flag(r.region), r.name)
          const sc = document.createElement('span')
          sc.className = 'sc'
          sc.textContent = r.meters.toLocaleString() + ' M'
          li.append(rk, nm, sc)
          listEl.append(li)
        }
      }
      meEl.replaceChildren()
      const left = document.createElement('span'),
        right = document.createElement('span')
      left.textContent = d.me
        ? getLang() === 'zh'
          ? '你的排名 #' + d.me.rank + '（' + d.me.meters.toLocaleString() + ' M）'
          : 'Your rank #' + d.me.rank + ' (' + d.me.meters.toLocaleString() + ' M)'
        : getLang() === 'zh'
          ? '尚未上榜'
          : 'Unranked'
      right.textContent = getLang() === 'zh' ? '共 ' + d.total + ' 人' : d.total + ' runners'
      meEl.append(left, right)
    }
    const fetchBoard = async () => {
      try {
        const res = await fetch('/api/scores?scope=' + scope + '&pid=' + encodeURIComponent(pid), {
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        })
        if (!res.ok) return
        renderBoard(await res.json())
      } catch {}
    }
    const setScope = (s) => {
      scope = s
      tabAll.setAttribute('aria-pressed', String(s === 'all'))
      tabWeek.setAttribute('aria-pressed', String(s === 'week'))
      fetchBoard()
    }
    tabAll.onclick = () => setScope('all')
    tabWeek.onclick = () => setScope('week')
    nameIn.addEventListener('keydown', (e) => e.stopPropagation())
    form.onsubmit = async (e) => {
      e.preventDefault()
      const nm = nameIn.value.trim()
      if (!nm) return
      sendBtn.disabled = true
      try {
        try {
          localStorage.setItem(STORAGE_KEYS.nick, nm)
        } catch {}
        const res = await fetch('/api/scores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pid,
            name: nm,
            meters: Math.floor(getFlight()),
            duration: Math.max(1, Math.round(getAge())),
            scope,
          }),
        })
        if (!res.ok) throw Error()
        const data = await res.json()
        runSubmitted = true
        notice.hidden = form.hidden = true
        renderBoard(data)
      } catch {
        sendBtn.textContent = getLang() === 'zh' ? '重试' : 'Retry'
      } finally {
        sendBtn.disabled = false
      }
    }
    updateBoardLang = () => {
      showTotals()
      notice.textContent =
        getLang() === 'zh'
          ? '上榜后将公开昵称、成绩和网络所在地区旗帜'
          : 'Submitting publishes your name, score and network region flag.'
      titleEl.textContent = getLang() === 'zh' ? '全球排行' : 'GLOBAL RANK'
      tabAll.textContent = getLang() === 'zh' ? '总榜' : 'ALL-TIME'
      tabWeek.textContent = getLang() === 'zh' ? '本周' : 'WEEKLY'
      nameIn.placeholder = getLang() === 'zh' ? '输入昵称提交成绩' : 'Enter nickname'
      sendBtn.textContent = getLang() === 'zh' ? '上榜' : 'Submit'
      renderBoard()
    }
    resetBoardRun = () => {
      runSubmitted = false
      notice.hidden = form.hidden = true
      beginRun()
    }
    onBoardPanel = (m) => {
      if (m === 'lost') endRun()
      reportActivity(true)
      form.hidden = !(m === 'lost' && !runSubmitted && Math.floor(getFlight()) >= 10)
      notice.hidden = form.hidden
      fetchBoard()
    }
    updateBoardLang()
    fetchBoard()
  }

  return { updateBoardLang, onBoardPanel, resetBoardRun }
}
