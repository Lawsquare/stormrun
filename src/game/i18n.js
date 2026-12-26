import { STORAGE_KEYS } from './config.js'

export const I18N = {
  zh: {
    docTitle: '末日海啸',
    gameTitle: '末日海啸',
    flight: '飞行里程',
    survival: '生存时间',
    reach: '触手距离',
    start: '开始逃生',
    retry: '重新逃生',
    resume: '继续逃生',
    pause: '已暂停',
    washed: '被冲走',
    swallowed: '被吞噬',
    crushed: '被碾碎',
    score: (m, t) => '你的本局成绩 · ' + m.toLocaleString() + ' 米 / 生存 ' + t,
    works: [
      ['烟花大战', '烟花塔防 · 免费游玩'],
      ['烛光迷局：悲鸣', '黑白手绘克苏鲁解谜'],
      ['【互动视频】窗边 | 微恐猎奇', 'B站微恐互动视频'],
    ],
    toggle: 'EN / 中文',
  },
  en: {
    docTitle: 'STORMRUN',
    gameTitle: 'STORMRUN',
    flight: 'FLIGHT',
    survival: 'SURVIVAL',
    reach: 'NEAREST ARM',
    start: 'START ESCAPE',
    retry: 'RETRY ESCAPE',
    resume: 'RESUME',
    pause: 'PAUSED',
    washed: 'SWEPT AWAY',
    swallowed: 'SWALLOWED',
    crushed: 'CRUSHED',
    score: (m, t) => 'YOUR RUN · ' + m.toLocaleString() + ' M / ' + t,
    works: [
      ['Firework War', 'Free on Steam · Firework Tower Defense'],
      ['Candlelight: Lament', 'Steam · Lovecraftian Hand-Drawn Mystery'],
      ['[Interactive Video] By the Window', 'Bilibili · Mild Horror & Bizarre'],
    ],
    toggle: '中文 / EN',
  },
}

export function resolveLang() {
  const urlLang = new URLSearchParams(location.search).get('lang')
  if (urlLang === 'en' || urlLang === 'zh') return urlLang
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.lang)
    if (saved === 'en' || saved === 'zh') return saved
  } catch {}
  return (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

export function persistLang(lang) {
  try {
    localStorage.setItem(STORAGE_KEYS.lang, lang)
  } catch {}
}
