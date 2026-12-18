const names = /^[a-z][a-z0-9_]{0,19}$/i
const actions = new Map([
  ['!wave','wave'],['halo','wave'],['hai','wave'],['!jump','jump'],['lompat','jump'],
  ['!dance','dance'],['menari','dance'],['!sleep','sleep'],['tidur','sleep'],
  ['!wake','idle'],['bangun','idle'],['!walk','walk'],['jalan','walk'],
])
const phrases = {wave:'melambaikan tangan',jump:'melompat',dance:'menari',sleep:'tidur',idle:'bangun',walk:'berjalan'}
export const zones = ['taman','pasar','danau']
export const scenes = ['Pagi','Senja','Malam']
export const cameras = ['Panggung','Luna','Penonton']

export function population(scenario) {
  const players = new Map()
  const seen = new Set()
  const last = new Map()
  const votes = new Map()
  let scene = 0, camera = 0, sequence = 0, rejected = 0
  let story = ['wave','dance','jump'], node = 0, episode = 1
  const history = []
  function reject(reason) {
    rejected++
    return {ok:false,reason}
  }
  function commit(text,actor = '') {
    const event = {ok:true,id:++sequence,text,actor}
    history.push(event)
    if (history.length > 20) history.shift()
    return event
  }
  scenario?.connect(players,commit,reject)
  function send(input,now) {
    if (!input || typeof input !== 'object' || !Number.isFinite(now)) return reject('Format salah')
    const {name,message,id} = input
    if (typeof name !== 'string' || !names.test(name) || typeof message !== 'string' ||
        message.length > 100 || typeof id !== 'string' || !id || id.length > 80) return reject('Periksa nama atau pesan')
    if (seen.has(id)) return reject('Pesan duplikat')
    const key = name.toLowerCase()
    if (now-(last.get(key) ?? -Infinity) < 300) return reject('Tunggu 300 ms')
    const cmd = message.trim().toLowerCase().replace(/[.!?]+$/,'')
      .replace(/^(tolong |ayo )/,'').replace(/ (dong|yuk)$/,'')
      .replace(/^beri (?:satu )?apel (?:ke|kepada) @?([a-z0-9_]+)$/, '!give @$1 apple')
      .replace(/^pergi ke /,'!go ')
    const p = players.get(key)
    if (!p && !['!join','gabung'].includes(cmd)) return reject('Ketik !join dahulu')
    if (!p && players.size >= 1000) return reject('Kapasitas penuh')
    seen.add(id)
    if (seen.size > 20000) seen.delete(seen.values().next().value)
    last.set(key,now)
    if (!p) {
      const index = players.size
      players.set(key,{name,index,zone:index%3,apples:2,active:true,action:'wave',at:now})
      scenario?.join(players.get(key),key)
      return commit(name+' bergabung',key)
    }
    if (cmd === '!join' || cmd === 'gabung') {
      if (p.active) return reject('Sudah bergabung')
      p.active = true
      p.action = 'wave'
      p.at = now
      return commit(p.name+' kembali',key)
    }
    if (!p.active) return reject('Ketik !join untuk kembali')
    if (cmd === '!leave') {
      scenario?.leave(key)
      p.active = false
      votes.delete(key)
      return commit(p.name+' keluar',key)
    }
    const handled = scenario?.command(p,key,cmd,now,id)
    if (handled) return handled
    if (cmd === '!inventory') return commit(p.name+' memiliki '+p.apples+' apel',key)
    const gift = /^!give @([a-z][a-z0-9_]{0,19}) apple$/.exec(cmd)
    if (gift) {
      const other = players.get(gift[1])
      if (!other?.active || other.action === 'sleep' || p === other || !p.apples) return reject('Tujuan atau stok tidak tersedia')
      p.apples--
      other.apples++
      p.action = other.action = 'wave'
      p.at = other.at = now
      return commit(p.name+' memberi satu apel kepada '+other.name,key)
    }
    const zone = zones.indexOf(cmd.replace(/^!go /,''))
    if (zone >= 0) {
      p.zone = zone
      p.action = 'walk'
      p.at = now
      return commit(p.name+' menuju '+zones[zone],key)
    }
    const vote = /^!vote ([123])$/.exec(cmd)
    if (vote) {
      votes.set(key,Number(vote[1])-1)
      return commit(p.name+' memilih '+scenes[votes.get(key)],key)
    }
    const action = actions.get(cmd)
    if (!action) return reject('Perintah tidak dikenal')
    p.action = action
    p.at = now
    return commit(p.name+' '+phrases[action],key)
  }
  function control(type,value) {
    if (type === 'guests' && typeof value === 'boolean') {
      for (const [key,p] of players) {
        if (!/^tamu\d+$/.test(key)) continue
        p.active = value
        if (!value) votes.delete(key)
      }
      return commit(value ? 'Tamu simulasi kembali' : 'Tamu simulasi beristirahat')
    }
    if (type === 'director') {
      const crowd = [...players.values()].filter(p=>p.active)
      const candidates = ['wave','dance','jump']
      const trend = candidates.map(action=>crowd.filter(p=>p.action===action).length)
      const best = Math.max(...trend)
      const action = best ? candidates[trend.indexOf(best)] : 'wave'
      return {...commit('Luna '+phrases[action]+' bersama penonton'),action}
    }
    if (type === 'camera' && Object.hasOwn(cameras,value) && Number.isInteger(value)) {
      camera = value
      return commit('Kamera '+cameras[camera])
    }
    if (type === 'scene' && Number.isInteger(value) && scenes[value]) {
      scene = value
      return commit('Suasana '+scenes[scene])
    }
    if (type === 'edit' && Array.isArray(value) && value.length >= 1 && value.length <= 8 &&
        value.every(a=>['wave','dance','jump','idle'].includes(a))) {
      story = [...value]
      node = 0
      return commit('Urutan adegan diperbarui')
    }
    if (type === 'next') {
      const action = story[node++]
      const title = 'Episode '+episode+' · Luna '+phrases[action]
      if (node === story.length) { node = 0; episode++ }
      return {...commit(title),action}
    }
    if (type === 'resolve' && votes.size) {
      const tally = counts()
      const winners = tally.filter(n=>n===Math.max(...tally))
      if (winners.length !== 1) return reject('Suara seri')
      scene = tally.indexOf(winners[0])
      votes.clear()
      return commit('Penonton memilih '+scenes[scene])
    }
    return reject('Kontrol tidak valid atau belum ada suara')
  }
  function counts() {
    const tally = [0,0,0]
    for (const v of votes.values()) tally[v]++
    return tally
  }
  function snapshot() {
    const active = [...players.values()].filter(p=>p.active)
    const visible = active.length > 200 ? active.sort((a,b)=>b.at-a.at).slice(0,200) : active
    return {scene,camera,sequence,rejected,episode,node,story:[...story],tally:counts(),
      total:players.size,active:active.length,sleeping:active.filter(p=>p.action==='sleep').length,zones:zones.map((_,i)=>active.filter(p=>p.zone===i).length),
      visible:visible.map(p=>({...p})),history:[...history]}
  }
  return {send,control,snapshot}
}
