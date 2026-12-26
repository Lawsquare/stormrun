// Distances in metres. City pairs are rounded great-circle distances, not routes.
/** @type {Array<[number, number, string, string]>} */
const runScales = [
  [1, 1, '米尺', 'metre rulers'],
  [10, 10, '10 米跳台', '10 m diving platforms'],
  [50, 50, '50 米泳池', 'Olympic pool lengths'],
  [200, 105, '足球场', 'football pitches'],
  [600, 400, '跑道', 'track laps'],
  [21098, 21097.5, '半程马拉松', 'half marathons'],
  [42195, 42195, '全程马拉松', 'marathons'],
  [342000, 342000, '伦敦到巴黎', 'London to Paris'],
  [404000, 404000, '东京到大阪', 'Tokyo to Osaka'],
  [558000, 558000, '洛杉矶到旧金山', 'Los Angeles to San Francisco'],
  [1065000, 1065000, '上海到北京', 'Shanghai to Beijing'],
  [1147000, 1147000, '芝加哥到纽约', 'Chicago to New York'],
  [2102000, 2102000, '北京到东京', 'Beijing to Tokyo'],
  [3944000, 3944000, '纽约到洛杉矶', 'New York to Los Angeles'],
  [5585000, 5585000, '纽约到伦敦', 'New York to London'],
  [7790000, 7790000, '悉尼到东京', 'Sydney to Tokyo'],
  [10159000, 10159000, '芝加哥到东京', 'Chicago to Tokyo'],
  [40075000, 40075000, '地球赤道', 'Earth'],
]
// Prefer a small, nearly whole number of landmarks to a stack of fractions.
/** @type {Array<[number, string, string]>} */
const landmarks = [
  [828, '哈利法塔', 'the Burj Khalifa'],
  [2737, '金门大桥', 'the Golden Gate Bridge'],
  [8848.86, '珠峰', 'Everest'],
]
/**
 * @param {number} m
 * @param {boolean} zh
 */
function landmarkRun(m, zh) {
  let best = Infinity,
    /** @type {[number, string, string] | undefined} */
    chosen
  for (const ref of landmarks) {
    const ratio = m / ref[0]
    if (ratio < 0.95) continue
    const cost = Math.abs(ratio - Math.round(ratio)) + 0.009 * ratio
    if (cost < best) {
      chosen = ref
      best = cost
    }
  }
  const [length, name, en] = /** @type {[number, string, string]} */ (chosen),
    ratio = m / length,
    whole = Math.round(ratio)
  const close = Math.abs(ratio - whole) < 0.26 && Math.abs(ratio - whole) / ratio < 0.055
  const n = close ? whole : Number(ratio.toFixed(1))
  if (length === 2737) {
    if (n === 1) return zh ? '差不多能从金门大桥的一头飞到另一头' : 'About one flight across the Golden Gate Bridge'
    if (n === 2) return zh ? '差不多能在金门大桥上飞一个来回' : 'About a round trip across the Golden Gate Bridge'
    return zh ? '相当于约 ' + n + ' 座金门大桥首尾相接' : 'About ' + n + ' Golden Gate Bridges end to end'
  }
  if (n === 1)
    return zh
      ? length === 828
        ? '竖直向上飞，差不多能摸到哈利法塔塔尖'
        : '从海平面直冲云霄，差不多能到珠峰顶'
      : 'About the height of ' + en
  if (length === 828 && close)
    return zh ? '竖着飞，差不多有 ' + n + ' 座哈利法塔那么高' : 'About ' + n + ' Burj Khalifas stacked skyward'
  return zh ? '相当于' + name + '高度的约 ' + n + ' 倍' : 'About ' + n + ' times the height of ' + en
}
/**
 * @param {number} m
 * @param {boolean} zh
 * @param {boolean} [delivery]
 */
export function compareRun(m, zh, delivery = false) {
  if (delivery && m >= 3000 && m <= 6000)
    return zh ? '飞了这么远，还不及中国外卖小哥一趟远单' : 'A long food delivery in China can take you farther.'
  if (m >= 800 && m < 21098) return landmarkRun(m, zh)
  if (m >= 55000 && m < 342000) {
    const crossings = Number((m / 55000).toFixed(1))
    if (crossings === 2)
      return zh ? '差不多能沿港珠澳大桥飞一个来回' : 'About a round trip across the Hong Kong–Zhuhai–Macao Bridge'
    return zh
      ? '相当于沿港珠澳大桥全程飞了约 ' + crossings + ' 次'
      : 'About ' + crossings + ' × the Hong Kong–Zhuhai–Macao Bridge'
  }
  if (m < 1) return zh ? '离飞出第一米只差一点' : 'Just short of your first metre'
  const [start, length, name, en] = /** @type {[number, number, string, string]} */ (
    runScales.filter((row) => row[0] <= m).pop()
  )
  const ratio = m / length,
    n = Number(ratio.toFixed(1))
  const count = n.toLocaleString(zh ? 'zh-CN' : 'en-US')
  if (start === 40075000)
    return zh ? '沿赤道，约能绕地球 ' + count + ' 圈' : 'About ' + count + ' laps around Earth’s equator'
  if (start >= 342000)
    return zh
      ? '约等于从' + name + '的直线距离' + (n === 1 ? '' : ' × ' + count)
      : 'About ' + (n === 1 ? '' : count + ' × ') + en + ' as the crow flies'
  if (!zh) {
    const single = {
      'metre rulers': 'metre ruler',
      '10 m diving platforms': '10 m diving platform',
      'Olympic pool lengths': 'Olympic pool length',
      'football pitches': 'football pitch',
      'track laps': 'track lap',
    }
    return 'About ' + count + ' ' + (n === 1 ? single[en] || en.slice(0, -1) : en)
  }
  const approx = ratio === n ? '' : '约'
  if (name === '跑道') return '相当于在 400 米跑道上跑了' + approx + ' ' + count + ' 圈'
  if (name === '足球场' && Math.ceil(ratio) - ratio > 0 && Math.ceil(ratio) - ratio < 0.24)
    return '差不多能飞过 ' + Math.ceil(ratio) + ' 个首尾相接的足球场'
  if (start === 10) return '相当于约 ' + count + ' 个十米跳台叠起来的高度'
  if (start >= 21098) return '相当于跑了' + approx + ' ' + count + ' 场' + name
  if (start === 50) return '相当于' + approx + ' ' + count + ' 个 50 米泳池首尾相接'
  if (start === 1) return '相当于 ' + count + ' 把米尺首尾相接'
  return '相当于' + approx + ' ' + count + ' 个' + name + '的长度'
}
