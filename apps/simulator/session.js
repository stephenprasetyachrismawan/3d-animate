import {roomController} from './room-controller.js'
import {population} from '../../packages/population/world.js'
import {scenario,validateOutcome} from './scenario.js'
export {validateOutcome}

export const presets = [1,10,100,1000]
const commands = ['!wave','!dance','!jump','!walk','!run','!go pasar','!go danau','!go taman','!inventory','!drink']
function generator(seed) {
  let value=seed
  return n => {
    value=(Math.imul(value,1664525)+1013904223)>>>0
    return Math.floor(value/4294967296*n)
  }
}

export function simulation(seed=42) {
  if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw Error('Seed tidak sah')
  const random=generator(seed)
  const room=roomController()
  const game=scenario(seed)
  const world=population(game)
  const log=[], results=[], crowd=new Map()
  let randomCount=0
  let time=0, guest=0, id=0, cue='idle', cueAt=0
  function advance(t) {
    if (!Number.isSafeInteger(t) || t<time) throw Error('Waktu tidak sah')
    time=t
    room.advance(time)
    game.advance(time)
  }
  function send(name,message) {
    return world.send({id:String(++id),name,message},time)
  }
  function run(type,value,t=time) {
    if (log.length>=20000) throw Error('Batas sesi 20.000 perintah tercapai')
    advance(t)
    let event
    if (type==='room' && typeof value==='string' && value.length<=50) {
      event=room.command(value,t)
    } else if (type==='add' && presets.includes(value)) {
      let count=0
      while (count<value && guest<1000) {
        const result=send('Tamu'+(++guest),'!join')
        if (result.ok) count++
        else if (result.reason==='Kapasitas penuh') break
      }
      event={ok:count>0,text:count+' tamu baru',reason:count?'':'Kapasitas penuh'}
    } else if (type==='chat' && typeof value?.name==='string' && typeof value.message==='string' &&
        value.name.length<=20 && value.message.length<=100) {
      event=send(value.name,value.message)
      if (event.ok) {
        const raw=value.message.trim().toLowerCase().split(/\s+/)[0]
        if (raw && !['!join','!leave','!inventory','gabung'].includes(raw)) {
          const token=raw.startsWith('!')?raw:'saran'
          const entry=crowd.get(token) ?? {count:0,actors:new Set()}
          entry.count++
          entry.actors.add(value.name.toLowerCase())
          crowd.set(token,entry)
        }
      }
    } else if (type==='random') {
      if (randomCount>=4000) throw Error('Batas peristiwa acak tercapai')
      randomCount++
      const pool=world.snapshot().visible.filter(p=>time-p.at>=300)
      if (!pool.length) event={ok:false,reason:'Tambahkan peserta atau tunggu sebentar'}
      else {
        const actor=pool[random(pool.length)]
        event=send(actor.name,actor.action==='sleep'?'!wake':commands[random(commands.length)])
      }
    } else if ((['camera','scene'].includes(type) && Number.isInteger(value) && value>=0 && value<=2) ||
               (['resolve','director'].includes(type) && value==null)) {
      event=world.control(type,value)
      if (event.action) {
        // A cue affects animation only, never a story milestone.
        cue=event.action
        cueAt=t
      }
    } else throw Error('Operasi tidak dikenal')
    log.push({id:log.length+1,type,value,t})
    results.push({id:log.length,t,source:type,actor:type==='chat'?value.name:undefined,
      eventId:event.id,ok:event.ok,result:event.ok?event.text:event.reason})
    return event
  }
  function snapshot() {
    const state=world.snapshot()
    const extra=game.status()
    const top=[...crowd.entries()].map(([intent,v])=>({intent,count:v.count,unique:v.actors.size}))
      .sort((a,b)=>b.unique-a.unique || b.count-a.count).slice(0,3)
    return {...state,...extra,room:room.snapshot(),scene:extra.effects.night?2:state.scene,
      cue:extra.effects.at>cueAt?extra.effects.luna:cue,
      cueAt:Math.max(extra.effects.at,cueAt),time,crowd:top,results:results.slice(-20)}
  }
  return {run,advance,snapshot,profile:game.profile,trace:()=>structuredClone(results),save:()=>({version:1,seed,time,log:structuredClone(log)}),
    get time(){return time},get length(){return log.length}}
}

export function restore(data,limit=data?.log?.length) {
  if (data?.version===0 && Array.isArray(data.events)) {
    data={version:1,seed:data.seed,time:data.time,log:data.events}
    limit ??= data.log.length
  }
  if (data?.version!==1 || !Number.isInteger(data.seed) || !Array.isArray(data.log) || data.log.length>20000 ||
      !Number.isInteger(limit) || limit<0 || limit>data.log.length) throw Error('Sesi tidak didukung')
  if (!Number.isSafeInteger(data.time) || data.time<0 || data.time>31536000000 ||
      data.log.filter(op=>op?.type==='random').length>4000) throw Error('Batas rekaman terlampaui')
  const sim=simulation(data.seed)
  const identified=data.log.some(op=>op?.id!==undefined)
  for (const op of data.log.slice(0,limit)) {
    if (identified && op?.id!==sim.length+1) throw Error('ID duplikat atau urutan salah')
    if (!Number.isSafeInteger(op?.t) || op.t>data.time) throw Error('Waktu rekaman tidak sah')
    sim.run(op.type,op.value,op.t)
  }
  if (limit===data.log.length) sim.advance(data.time)
  return sim
}

export function workload(seed,count,total=10000) {
  if (!presets.includes(count) || !Number.isInteger(total) || total<1 || total>10000) throw Error('Beban tidak sah')
  const sim=simulation(seed)
  sim.run('add',count)
  const random=generator(seed)
  let accepted=0, changes=0, last=new Map()
  const durations=[]
  const trace=[]
  let sample, batchStart
  for(let i=0;i<total;i++) {
    const t=500+i*Math.max(5,Math.ceil(310/count))
    const actor='Tamu'+(1+i%count)
    const message=i>=total-count && i%5===0?'!sleep':commands[random(commands.length)]
    if (i%100===0) batchStart=performance.now()
    const event=sim.run('chat',{name:actor,message},t)
    if ((i+1)%100===0 || i+1===total) durations.push((performance.now()-batchStart)/(1+i%100))
    if (event.ok) accepted++
    trace.push([t,actor,message,event.ok])
    if (i%100===0 || i===total-1) {
      sample=sim.snapshot()
      const next=new Map(sample.visible.map((p,j)=>[p.index,j<10?0:j<50?1:2]))
      for (const [key,level] of next) if (last.size && last.get(key)!==level) changes++
      for (const key of last.keys()) if (!next.has(key)) changes++
      last=next
    }
  }
  durations.sort((a,b)=>a-b)
  return {count,active:sample.active,visible:sample.visible.length,sleeping:sample.sleeping,
    changes,decisions:sample.decisions,accepted,rejected:total-accepted,p95:durations[Math.floor(durations.length*.95)],trace,sample}
}

export function branches(seed) {
  const sim=simulation(seed)
  const send=(name,message)=>{
    const response=sim.run('chat',{name,message},sim.time+400)
    if (!response.ok) throw Error(response.reason)
  }
  const party=['Andi','Sinta','Kevin','Rina']
  for (const name of party) send(name,'!join')
  for (const name of party.slice(0,3)) send(name,'ikut petualangan')
  send('Andi','buat obor')
  send('Sinta','ikuti jejak')
  send('Rina','cari kunci')
  const checkpoint=sim.save()
  return ['friend','relocate','escape'].map(ending=>{
    const copy=restore({version:0,seed,time:checkpoint.time,events:checkpoint.log})
    copy.run('chat',{name:'Rina',message:'buka peti'},copy.time+400)
    copy.run('chat',{name:'Kevin',message:'!'+ending},copy.time+400)
    const routeCommands={friend:[],relocate:['!job builder','!wood','!supply'],escape:['!explore']}
    for (const message of [...routeCommands[ending],'!cross']) {
      const result=copy.run('chat',{name:'Kevin',message},copy.time+400)
      if (!result.ok) throw Error(result.reason)
    }
    const {quest}=copy.snapshot()
    if (quest.ending!==ending || quest.episode!==4 || !quest.crossed) throw Error('Transisi gagal')
    return {route:quest.route,save:copy.save()}
  })
}
