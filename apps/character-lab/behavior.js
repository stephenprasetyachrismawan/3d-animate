const durations = { wave: 2.5, rest: 4, sit: 5, sleep: 8, eat: 4 }
const initial = { energy: 85, social: 68, curiosity: 52, hunger: 35 }

export function createBehavior(saved) {
  const valid = saved?.version === 1 && [0,6].includes(saved.progress) &&
    typeof saved.automatic === 'boolean' && typeof saved.bitten === 'boolean' &&
    (!saved.bitten || saved.progress === 6) &&
    Object.keys(initial).every(key => Number.isFinite(saved.needs?.[key]) &&
      saved.needs[key] >= 0 && saved.needs[key] <= 100)
  let automatic = valid && saved.automatic
  let progress = valid ? saved.progress : 0
  let bitten = valid && saved.bitten
  const needs = {...initial}
  if (valid) for (const key of Object.keys(initial)) needs[key] = saved.needs[key]
  let activity = 'idle', remaining = 0, queued = null

  function start(next) {
    activity = next
    remaining = durations[next] ?? 0
    if (next === 'wave') needs.social = 0
    if (next === 'take') needs.curiosity = 0
  }

  function choose() {
    const {energy, social, hunger, curiosity} = needs
    if (progress === 6) return start(!bitten && hunger >= 55 ? 'eat' : 'return')
    const scores = {
      sleep: energy < 28 ? 110 : 0,
      sit: energy < 55 ? 100-energy : 0,
      rest: energy < 70 ? 75-energy/2 : 0,
      wave: social*.9,
      take: Math.max(curiosity*.8,hunger),
    }
    start(Object.keys(scores).reduce((a,b) => scores[a] >= scores[b] ? a : b))
  }

  function busy() {
    return ['take','return','eat'].includes(activity) || queued !== null
  }

  function toggle() {
    automatic = !automatic
    if (!busy()) start('idle')
  }

  function manual(command = progress === 6 ? 'return' : 'take') {
    if (busy() || !['take','return','eat','sit','sleep','wave'].includes(command)) return false
    if (progress === 6 && (command === 'take' || (command === 'eat' && bitten))) return false
    if (!progress && command === 'return') return false
    automatic = false
    if (!progress && command === 'eat') {
      queued = 'eat'
      start('take')
    } else if (progress && ['sit','sleep'].includes(command)) {
      queued = command
      start('return')
    } else start(command)
    return true
  }

  function step(dt) {
    if (!Number.isFinite(dt) || dt < 0 || dt > 1) throw new RangeError('Invalid time step')
    if (!dt) return
    if (activity === 'idle') {
      if (!automatic) return
      remaining -= dt
      if (remaining <= 0) choose()
    }
    const rates = {sleep: 12, sit: 6, rest: 4, take: -5, return: -5}
    needs.energy = Math.max(0, Math.min(100, needs.energy + (rates[activity] ?? -1)*dt))
    needs.social = Math.min(100, needs.social + 3*dt)
    needs.curiosity = Math.min(100, needs.curiosity + 5*dt)
    needs.hunger = Math.min(100, needs.hunger + 1.1*dt)
    if (activity === 'idle') return
    if (activity === 'take' || activity === 'return') {
      const target = activity === 'take' ? 6 : 0
      progress = target ? Math.min(6,progress+dt) : Math.max(0,progress-dt)
      if (progress !== target) return
      if (!target) bitten = false
    } else {
      remaining -= dt
      if (remaining > 0) return
      if (activity === 'eat') {
        needs.hunger = Math.max(0,needs.hunger-75)
        bitten = true
      }
    }
    start(queued ?? 'idle')
    queued = null
    if (activity === 'idle') remaining = 1.8
  }

  return {
    toggle, manual, step, busy,
    snapshot() {
      // Resume interrupted transfers at the last completed location.
      const stable = activity === 'take' ? 0 : activity === 'return' ? 6 : progress
      return {version:1, progress:stable, automatic, bitten, needs:{...needs}}
    },
    get automatic() { return automatic },
    get activity() { return activity },
    get progress() { return progress },
    get bitten() { return bitten },
    get meal() { return activity === 'eat' ? 1-remaining/durations.eat : 0 },
  }
}
