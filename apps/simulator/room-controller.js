export const roomCommands = ['!hello','!dance','!drink','!eat','!sleep','!wake','!rain','!night','!light','!pet','!angry','!happy','!noise','!move cup','!cancel','!refill']

export function roomController() {
  const state={action:'idle',start:0,until:0,night:false,light:true,rain:false,asleep:false,
    servings:3,apples:1,distance:0,consumed:false,expression:'happy',energy:80,clock:0}
  let energyAt=0, baseline=state.energy
  function advance(time) {
    const elapsed=(time-energyAt)/1000
    state.clock=time
    state.energy=Math.min(100,Math.max(0,baseline+(state.asleep?2:-.05)*elapsed))
    if (['drink','eat'].includes(state.action) && !state.consumed && time>=state.start+8000) {
      if (state.action==='drink') state.servings--
      else state.apples--
      state.consumed=true
    }
    if (time>=state.until) state.action='idle'
  }
  function command(message,t) {
    const fail=reason=>({ok:false,reason})
    if (!roomCommands.includes(message)) return fail('Aksi kamar tidak tersedia')
    const action=message.slice(1)
    const ok=text=>({ok:true,text})
    if (['rain','night','light'].includes(action)) {
      state[action]=!state[action]
      return ok(action+(state[action]?' aktif':' mati'))
    }
    if (action==='cancel') {
      state.action='idle'
      state.until=t
      return ok('Aksi dibatalkan, benda dikembalikan')
    }
    if (['drink','eat'].includes(state.action)) return fail('Tangan sibuk. Gunakan !cancel dahulu.')
    if (action==='refill') {
      state.servings=3
      state.apples=1
      return ok('Air dan apel tersedia')
    }
    if (action==='move cup') {
      state.distance=state.distance?0:18
      return ok('Cangkir berpindah')
    }
    if (state.asleep && !['wake','noise'].includes(action)) return fail('Luna sedang tidur')
    if (action==='sleep' || action==='wake' || action==='noise') {
      baseline=state.energy
      energyAt=t
      state.asleep=action==='sleep'
    }
    if (action==='drink' && !state.servings) return fail('Cangkir kosong')
    if (action==='eat' && !state.apples) return fail('Apel habis')
    if (action==='angry' || action==='happy') state.expression=action
    state.action=action
    state.start=t
    state.until=t+(['drink','eat'].includes(action)?16000:3500)
    state.consumed=false
    return ok('Luna · '+action)
  }
  return {advance,command,snapshot:()=>({...state})}
}
