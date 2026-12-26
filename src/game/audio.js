// Web Audio graph and procedural sound effects.
/**
 * @param {AudioContext} ctx
 */
export function makeAmbience(ctx) {
  const hz = ctx.sampleRate,
    rand = (a, b) => a + (b - a) * Math.random()
  const master = ctx.createGain(),
    limit = ctx.createDynamicsCompressor()
  master.gain.value = 0
  limit.threshold.value = -14
  limit.ratio.value = 4
  limit.knee.value = 7
  limit.attack.value = 0.006
  limit.release.value = 0.32
  master.connect(limit).connect(ctx.destination)
  const echo = ctx.createDelay(),
    walls = ctx.createBiquadFilter(),
    ret = ctx.createGain()
  echo.delayTime.value = 0.237
  walls.frequency.value = 1190
  ret.gain.value = 0.23
  echo.connect(walls).connect(ret).connect(master)
  // Only raw excitation repeats. Filters keep their state across every wrap.
  const noise = ctx.createBuffer(1, Math.floor(hz * 6.37), hz),
    samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = rand(-1, 1)
  function band(freq, q, pan, rate) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner()
    src.buffer = noise
    src.loop = true
    src.playbackRate.value = rate
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = q
    gain.gain.value = 0
    stereo.pan.value = pan
    src.connect(filter).connect(gain).connect(stereo).connect(master)
    src.start(0, rand(0, 6))
    return (t, level, f = freq, s = 0.45) => {
      gain.gain.setTargetAtTime(level, t, s)
      filter.frequency.setTargetAtTime(f, t, s)
    }
  }
  const rain = [],
    wind = [],
    wash = [],
    steel = []
  for (const s of [-1, 1]) {
    rain.push(band(3710, 0.84, s * 0.84, rand(0.82, 1.08)))
    wind.push(band(350, 1.58, s * 0.72, rand(0.41, 0.68)))
    wash.push(band(730, 0.68, s * 0.91, rand(0.53, 0.86)))
    steel.push(band(195, 8, s * 0.44, rand(0.32, 0.54)))
  }
  const depth = band(66, 1.1, 0, 0.427),
    engine = band(103, 4.4, 0, 0.283)
  // A short, irregular train of impacts excites the inharmonic modes of a steel plate.
  const plates = []
  for (let k = 0; k < 3; k++) {
    const b = ctx.createBuffer(1, Math.floor(hz * 1.65), hz),
      data = b.getChannelData(0)
    for (const [f, amp, decay] of [
      [62, 0.47, 4],
      [129, 0.26, 5],
      [287, 0.21, 3.6],
      [533, 0.13, 6],
      [921, 0.07, 8],
      [1882, 0.05, 16],
    ]) {
      const step = (2 * Math.PI * f * rand(0.89, 1.14)) / hz,
        fall = Math.exp(-decay / hz)
      let a = 0,
        b1 = 0,
        feedback = 2 * Math.cos(step) * fall
      for (let i = 0; i < data.length; i++) {
        const t = i / hz
        const force = t < 0.14 ? (Math.random() - 0.5) * Math.exp(-t * 29) : 0
        const v = force + feedback * a - fall * fall * b1
        b1 = a
        a = v
        data[i] += amp * v * Math.sin(step)
      }
    }
    let peak = 0.0001
    for (let i = 0; i < data.length; i++) {
      data[i] *= Math.min(1, i / (hz * 0.003), (data.length - i) / (hz * 0.08))
      peak = Math.max(peak, Math.abs(data[i]))
    }
    for (let i = 0; i < data.length; i++) data[i] /= peak
    plates.push(b)
  }
  function strike(t, pan, level, rate) {
    const src = ctx.createBufferSource(),
      g = ctx.createGain(),
      panner = ctx.createStereoPanner()
    src.buffer = plates[Math.floor(rand(0, 3))]
    src.playbackRate.value = rate
    g.gain.value = level
    panner.pan.value = pan
    src.connect(g).connect(panner).connect(master)
    panner.connect(echo)
    src.start(t)
  }
  function hiss(t, pan, level, f, duration) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      panner = ctx.createStereoPanner()
    src.buffer = noise
    filter.type = 'bandpass'
    filter.Q.value = 2.8
    filter.frequency.setValueAtTime(f, t)
    filter.frequency.exponentialRampToValueAtTime(f * 0.37, t + duration)
    panner.pan.value = pan
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(level, t + duration * 0.12)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    src.connect(filter).connect(g).connect(panner).connect(master)
    src.start(t, rand(0, 4), duration)
  }
  let due = 0,
    gustAt = 0,
    surgeAt = 0,
    grindAt = 0,
    gust = 0.4,
    surge = 0.5,
    drift = 0,
    proximity = 0.2
  function update(t, water, near, velocity, bank) {
    if (t < due) return
    due = t + 0.14
    proximity = near
    if (t >= gustAt) {
      gustAt = t + rand(1.2, 5.4)
      gust = rand(0.08, 1)
      drift = rand(-0.66, 0.66)
    }
    if (t >= surgeAt) {
      surgeAt = t + rand(2.3, 6.7)
      surge = rand(0.18, 1)
    }
    const strength = 0.37 + 0.63 * water
    depth(t, (0.14 + surge * 0.24) * strength, 52 + 26 * surge, 1.2)
    engine(t, 0.09 + 0.44 * near, 78 + near * 31, 0.75)
    for (let i = 0; i < 2; i++) {
      const s = 2 * i - 1,
        push = gust * (1 + s * drift)
      rain[i](t, 0.052 + 0.022 * push, 3400 + rand(-370, 650))
      wind[i](t, 0.078 + 0.16 * push + 0.085 * velocity, 185 + 230 * push + 187 * velocity, 0.75)
      wash[i](t, (0.032 + 0.062 * surge) * strength * (1 + s * bank * 0.46), 425 + surge * 550, 1.05)
      steel[i](t, (0.06 + 0.28 * near) * rand(0.7, 1.2), i ? 257 + 24 * near : 157 + 16 * near, 0.52)
    }
    if (t >= grindAt) {
      grindAt = t + rand(2.3, 6.8) - near * 1.3
      const pan = rand(-0.81, 0.81)
      hiss(t, pan, 0.07 + 0.16 * near, rand(780, 1700), rand(0.65, 1.84))
      strike(t + rand(0.12, 0.48), pan, 0.04 + 0.12 * near, rand(0.56, 0.84))
    }
    if (Math.random() < 0.55)
      hiss(t + rand(0, 0.11), rand(-1, 1), rand(0.034, 0.115), rand(2600, 6200), rand(0.024, 0.088))
  }
  function stepMetal(pan, t = ctx.currentTime) {
    let power = (0.042 + 0.17 * proximity) * rand(0.72, 1.12)
    strike(t, pan, power, rand(0.62, 0.97))
    if (Math.random() < 0.72) strike(t + rand(0.074, 0.2), pan, power * 0.46, rand(1, 1.46))
  }
  function fade(level, t = ctx.currentTime) {
    master.gain.setTargetAtTime(level, t, level ? 0.36 : 0.055)
  }
  return { update, stepMetal, fade }
}
/**
 * @param {AudioContext} ctx
 * @param {{ fade: (level: number, t?: number) => void }} ambience
 */
export function makeSfx(ctx, ambience) {
  const master = ctx.createGain(),
    comp = ctx.createDynamicsCompressor()
  master.gain.value = 1.0
  comp.threshold.value = -8
  comp.ratio.value = 4
  comp.knee.value = 6
  comp.attack.value = 0.003
  comp.release.value = 0.15
  master.connect(comp).connect(ctx.destination)
  // Urban canyon stereo reverb for colossal weight & spatial depth
  const revLen = Math.floor(ctx.sampleRate * 1.85),
    ir = ctx.createBuffer(2, revLen, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    let lp = 0
    for (let i = 0; i < revLen; i++) {
      const u = i / revLen,
        env = Math.pow(1 - u, 2.7) * (i < ctx.sampleRate * 0.025 ? i / (ctx.sampleRate * 0.025) : 1)
      const n = Math.random() * 2 - 1
      lp += (n - lp) * (0.24 - 0.17 * u)
      d[i] = lp * env
    }
    for (const [ms, amp] of [
      [38, 0.42],
      [82, 0.31],
      [145, 0.22],
      [230, 0.15],
    ]) {
      const idx = Math.floor((ctx.sampleRate * (ms + c * 9)) / 1000)
      if (idx < revLen) d[idx] += amp * (c ? -0.85 : 0.85)
    }
  }
  const reverb = ctx.createConvolver()
  reverb.buffer = ir
  const revLP = ctx.createBiquadFilter()
  revLP.type = 'lowpass'
  revLP.frequency.value = 1350
  const revOut = ctx.createGain()
  revOut.gain.value = 0.82
  reverb.connect(revLP).connect(revOut).connect(master)
  const subBoost = ctx.createBiquadFilter()
  subBoost.type = 'lowshelf'
  subBoost.frequency.value = 135
  subBoost.gain.value = 6.5
  subBoost.connect(master)
  const bufs = {}
  const zipGain = ctx.createGain()
  zipGain.gain.value = 0
  zipGain.connect(master)
  let zipSrc = null
  const seaGain = ctx.createGain()
  seaGain.gain.value = 0
  seaGain.connect(master)
  let diving = false,
    muted = false
  // Overlap shifted stereo grains with equal-power windows, including the wrap.
  function seaLoop(clip) {
    const hop = Math.floor(clip.length * 0.35),
      n = hop * 24
    const bed = ctx.createBuffer(clip.numberOfChannels, n, clip.sampleRate)
    for (let k = 0; k < 24; k++) {
      const start = Math.floor(Math.random() * (clip.length - hop * 2))
      for (let ch = 0; ch < clip.numberOfChannels; ch++) {
        const src = clip.getChannelData(ch),
          dst = bed.getChannelData(ch)
        for (let i = 0; i < hop * 2; i++) dst[(k * hop + i) % n] += src[start + i] * Math.sin((Math.PI * i) / (2 * hop))
      }
    }
    const source = ctx.createBufferSource()
    source.buffer = bed
    source.loop = true
    source.connect(seaGain)
    source.start()
  }
  function water(depth) {
    const next = depth > (diving ? 0 : 0.06)
    if (next === diving && !muted) return
    if (next !== diving) play(next ? 'dive' : 'surface', 0.88, 1, 0, 0.12)
    muted = false
    diving = next
    seaGain.gain.setTargetAtTime(next ? 1.45 : 0, ctx.currentTime, next ? 0.09 : 0.045)
    ambience.fade(next ? 0.23 : 1)
  }
  function muteWater(paused) {
    if (!paused) diving = false
    muted = true
    seaGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04)
  }
  async function load(name) {
    try {
      let arr
      if (window.__SFX_B64__?.[name]) {
        const bin = atob(window.__SFX_B64__[name]),
          u8 = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
        arr = u8.buffer
      } else {
        const res = await fetch('sfx/' + name + '.wav')
        if (!res.ok) return
        arr = await res.arrayBuffer()
      }
      bufs[name] = await ctx.decodeAudioData(arr)
      if (name === 'submerged') seaLoop(bufs[name])
      if (name === 'zip' && !zipSrc) {
        zipSrc = ctx.createBufferSource()
        zipSrc.buffer = bufs.zip
        zipSrc.loop = true
        zipSrc.connect(zipGain)
        zipSrc.start()
      }
    } catch {}
  }
  load('dive')
  load('submerged')
  load('surface')
  load('fire')
  load('zip')
  load('jump')
  load('grab')
  load('step')
  function play(name, vol, rate, pan = 0, wet = 0, heavyBus = false, cutoff = 0) {
    const b = bufs[name]
    if (!b) return
    const s = ctx.createBufferSource(),
      g = ctx.createGain()
    s.buffer = b
    s.playbackRate.value = rate
    g.gain.value = vol
    const dest = heavyBus ? subBoost : master
    /** @type {GainNode | StereoPannerNode} */
    let out = g
    if (cutoff > 0) {
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = cutoff
      s.connect(lp).connect(g)
    } else s.connect(g)
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.value = pan
      g.connect(p)
      out = p
    }
    out.connect(dest)
    if (wet > 0) {
      const wg = ctx.createGain()
      wg.gain.value = wet
      out.connect(wg).connect(reverb)
    }
    s.start()
  }
  return {
    water,
    muteWater,
    fire() {
      play('fire', 1.15, 0.96 + Math.random() * 0.08)
    },
    jump(air) {
      play('jump', air ? 0.75 : 0.88, (air ? 1.12 : 0.95) + Math.random() * 0.06)
    },
    grab(caught) {
      play('grab', caught ? 1.25 : 0.85, caught ? 0.84 : 1 + Math.random() * 0.06, 0, 0.28)
    },
    step(pan, heavy, near = 1) {
      const d = near * near
      const vol = heavy ? 1.4 : 0.08 + 1.14 * d
      const cutoff = heavy ? 10000 : 420 + 9080 * d
      const wet = heavy ? 0.88 : 1.05 - 0.35 * near
      play('step', vol, heavy ? 0.64 : 0.76 + Math.random() * 0.1, pan, wet, true, cutoff)
    },
    zip(level) {
      const t = ctx.currentTime,
        active = level > 0.01
      const vol = active ? (level > 0.6 ? 0.72 * level : 0.28) : 0
      zipGain.gain.setTargetAtTime(vol, t, active ? 0.035 : 0.06)
      if (zipSrc) zipSrc.playbackRate.setTargetAtTime(level > 0.6 ? (level > 1.1 ? 1.16 : 1.0) : 1.15, t, 0.05)
    },
  }
}
