import test from 'node:test'
import assert from 'node:assert/strict'
import {branches,restore,simulation,workload,presets} from '../apps/simulator/session.js'

function setup() {
  const sim=simulation(42)
  const chat=(message,name='Andi')=>sim.run('chat',{name,message},sim.time+400)
  for (const n of ['Andi','Sinta','Rina']) assert.ok(chat('!join',n).ok)
  return {sim,chat}
}

test('transfer cancels on leave before contact and commits exactly once after contact',()=>{
  for (const delay of [1499,1500,1501]) {
    const {sim,chat}=setup()
    assert.ok(chat('!give @Sinta apple').ok)
    const start=sim.time
    assert.equal(chat('!eat').ok,false)
    assert.ok(sim.run('chat',{name:'Sinta',message:'!leave'},start+delay).ok)
    sim.advance(sim.time+3000)
    assert.equal(sim.snapshot().transfers.length,0)
    assert.equal(sim.profile('Andi').apples,delay<1500?2:1)
    assert.equal(sim.profile('Andi').apples+sim.profile('Sinta').apples,4)
    assert.deepEqual(restore(sim.save()).snapshot(),sim.snapshot())
  }
})

test('consent, expired offers, identity, jobs and crafting',()=>{
  const {sim,chat}=setup()
  assert.ok(chat('!duet @Sinta').ok)
  sim.advance(sim.time+15000)
  assert.equal(chat('!accept','Sinta').ok,false)
  assert.ok(chat('!trade @Sinta').ok)
  chat('!farm','Sinta')
  assert.ok(chat('!accept','Sinta').ok)
  assert.equal(sim.profile('Andi').food,1)
  assert.equal(sim.profile('Sinta').apples,3)
  assert.ok(chat('!job fisherman').ok)
  assert.ok(chat('!work').ok)
  assert.equal(sim.profile('Andi').zone,2)
  const seed=sim.profile('Andi').seed
  chat('!leave')
  chat('!join','ANDI')
  assert.equal(sim.profile('Andi').seed,seed)
  assert.equal(sim.profile('Andi').job,'fisherman')
  assert.equal(chat('!build house').ok,false)
  for (const [i,name] of ['Andi','Rina','Sinta'].entries()) {
    for(let j=0;j<10;j++) assert.ok(chat(['!wood','!mine','!farm'][i],name).ok)
    assert.ok(chat('!donate',name).ok)
  }
  assert.ok(chat('!build house').ok)
  assert.equal(chat('!build house').ok,false)
  assert.equal(sim.snapshot().village.houses,1)
})

test('poll defaults safely, rejects late votes and changes no story goal',()=>{
  const {sim,chat}=setup()
  assert.ok(chat('!poll').ok)
  chat('!box 1')
  chat('!box 3')
  chat('!box 1','Rina')
  sim.advance(sim.time+16000)
  assert.equal(sim.snapshot().poll.result,'Abaikan')
  assert.equal(chat('!box 1').ok,false)
  assert.equal(sim.snapshot().quest.episode,3)
  assert.ok(chat('!order').ok)
  sim.advance(sim.time+30000)
  assert.equal(chat('!serve').ok,false)
  assert.equal(sim.snapshot().village.food,10)
})

test('story checkpoint migration, guarded endings and isolated replay',()=>{
  const {sim,chat}=setup()
  assert.equal(chat('!friend').ok,false)
  assert.ok(chat('!torch').ok)
  assert.equal(chat('!torch').ok,false)
  const previous=sim.save()
  const paths=branches(42)
  assert.equal(new Set(paths.map(p=>p.route)).size,3)
  for(const path of paths) {
    const replay=restore(path.save)
    assert.equal(replay.snapshot().quest.episode,4)
    assert.equal(replay.run('chat',{name:'Kevin',message:'!escape'},replay.time+400).ok,false)
  }
  assert.deepEqual(sim.save(),previous)
  assert.throws(()=>restore({...previous,version:3}))
  assert.throws(()=>restore({...previous,time:-1}))
  assert.throws(()=>restore({...previous,log:[{type:'execute',t:1}]}))
})

test('all lab sizes handle 10000 deterministic messages and stay isolated',()=>{
  for (const n of presets) {
    const run=workload(42,n)
    assert.equal(run.active,n)
    assert.equal(run.visible,Math.min(n,200))
    assert.equal(run.accepted,10000)
    assert.equal(run.trace.length,10000)
    assert.deepEqual(run.trace,workload(42,n).trace)
  }
})

test('room cancellation before and after contact preserves liquids and food exactly once',()=>{
  for (const action of ['drink','eat']) {
    for (const t of [7999,8000,8001]) {
      const sim=simulation()
      assert.ok(sim.run('room','!move cup').ok)
      assert.ok(sim.run('room','!'+action).ok)
      assert.equal(sim.run('room','!sleep').ok,false)
      assert.ok(sim.run('room','!cancel',t).ok)
      sim.advance(20000)
      const room=sim.snapshot().room
      assert.equal(room.servings,action==='drink' && t>=8000?2:3)
      assert.equal(room.apples,action==='eat' && t>=8000?0:1)
      assert.deepEqual(restore(sim.save()).snapshot(),sim.snapshot())
    }
  }
})

test('clock jumps reproduce guest decisions, delayed exchanges and sleep',()=>{
  const {sim,chat}=setup()
  sim.run('add',10)
  chat('!give @Sinta apple')
  for(let t=sim.time;t<=90000;t+=50) sim.advance(t)
  assert.deepEqual(restore(sim.save()).snapshot(),sim.snapshot())
  assert.equal(sim.profile('Sinta').action,'sleep')
  assert.ok(sim.snapshot().decisions>0)
  assert.ok(chat('!wake','Sinta').ok)
})

test('room cues and natural language are restricted to registered behavior',()=>{
  const {sim,chat}=setup()
  assert.ok(sim.run('room','!sleep').ok)
  assert.equal(sim.run('room','!dance').ok,false)
  assert.ok(sim.run('room','!noise').ok)
  assert.equal(sim.snapshot().room.asleep,false)
  assert.ok(chat('Luna kayaknya lapar, kasih dia apel dong').ok)
  assert.equal(sim.profile('Andi').apples,1)
  assert.equal(chat('Aku juga mau ikut dia.').ok,false)
  assert.equal(chat('Jangan buka peti').ok,false)
  assert.equal(sim.snapshot().quest.opened,false)
  assert.ok(chat('!rain').ok)
  assert.equal(sim.snapshot().effects.rain,true)
  assert.equal(sim.snapshot().room.rain,false)
})

test('a duplicate or malformed replay entry cannot reapply a transfer',()=>{
  const {sim,chat}=setup()
  chat('!give @Sinta apple')
  sim.advance(4000)
  const save=sim.save()
  save.log.push({...save.log.at(-1),t:4000})
  assert.throws(()=>restore(save),/duplikat/)
  save.log.pop()
  save.log[0].value.name='Tampered'
  assert.equal(sim.save().log[0].value.name,'Andi')
  assert.equal(sim.profile('Andi').apples,1)
})

test('a long replay gap preserves deadline order and eligible scene actions',()=>{
  const {sim,chat}=setup()
  chat('!order')
  chat('!poll')
  chat('!invite @Rina')
  chat('!give @Sinta apple')
  for(let t=sim.time;t<=48000;t+=100) sim.advance(t)
  assert.deepEqual(sim.snapshot(),restore(sim.save()).snapshot())
  const fork=restore(sim.save(),3)
  assert.equal(fork.snapshot().transfers.length,0)
  assert.equal(fork.profile('Andi').apples,2)
  assert.equal(sim.profile('Andi').apples,1)
})
