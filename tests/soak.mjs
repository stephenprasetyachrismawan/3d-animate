import { population } from '../packages/population/world.js'
import { createBehavior } from '../apps/character-lab/behavior.js'
import assert from 'node:assert/strict'
import { appendFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

mkdirSync('.local',{recursive:true})
const real = process.argv.includes('--realtime')
const world = population()
const luna = createBehavior()
luna.toggle()
const file = '.local/'+(real ? 'realtime' : 'accelerated')+'.jsonl'
const start = performance.now()
let frames = [], responses = [], hour = 0
const percentile = arr => arr.sort((a,b)=>a-b)[Math.floor(arr.length*.95)]
for (let i=0;i<1000;i++) {
  assert.ok(world.send({id:'join'+i,name:'P'+i,message:'!join'},0).ok)
  if (i === 99) assert.equal(world.snapshot().visible.length,100)
}
assert.equal(world.snapshot().visible.length,200)
const cmds = ['!wave','!jump','!dance','!walk','!go taman','!go pasar','!go danau','!vote 1','!sleep','!wake']
const trace = []
for (let i=0;i<10000;i++) {
  const now = 500+i*5
  const input = {name:'P'+(i%1000),message:cmds[(i+Math.floor(i/1000))%10],id:'chat'+i}
  const t = performance.now()
  assert.ok(world.send(input,now).ok)
  const ms = performance.now()-t
  responses.push(ms)
  trace.push([now,input.name,input.message,ms])
}
if (!real) writeFileSync('.local/chat-trace.json',JSON.stringify(trace))
const log = entry => {
  const line = JSON.stringify({...entry,utc:new Date().toISOString(),rss:process.memoryUsage().rss})
  console.log(line)
  appendFileSync(file,line+'\n')
}
log({real,comments:10000,active:world.snapshot().active,p95DispatchMs:percentile(responses)})
responses = []

for (let sec=0;sec<86400;sec++) {
  if (real) await delay(Math.max(0,start+1000*(sec+1)-performance.now()))
  const t = performance.now()
  for (let i=0;i<60;i++) luna.step(1/60)
  if (sec%30===0) world.control('scene',(sec/30)%3)
  const before = performance.now()
  assert.ok(world.send({id:'live'+sec,name:'P'+(sec%1000),message:cmds[sec%10]},60000+sec*1000).ok)
  responses.push(performance.now()-before)
  const state = world.snapshot()
  assert.equal(state.active,1000)
  assert.equal(state.visible.length,200)
  assert.ok(Object.values(luna.snapshot().needs).every(v=>v>=0&&v<=100))
  frames.push(performance.now()-t)
  if ((sec+1)%3600===0) {
    log({hour:++hour,p95SimulationSecondMs:percentile(frames),p95DispatchMs:percentile(responses),rejected:state.rejected})
    frames = []
    responses = []
  }
}
