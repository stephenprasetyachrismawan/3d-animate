import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {studio,serve} from '../apps/studio/server.mjs'
import {population} from '../packages/population/world.js'

test('bounded population, actor isolation, rate limits and atomic inventory',()=>{
  const w=population()
  let id=0
  const send=(name,message,t=++id*500)=>w.send({id:String(id),name,message},t)
  assert.ok(send('Andi','!join').ok)
  assert.ok(send('Sinta','gabung').ok)
  assert.ok(send('Andi','beri apel ke Sinta').ok)
  assert.equal(w.send({id:'3',name:'Andi',message:'!give @Sinta apple'},2000).ok,false)
  assert.equal(w.send({id:'burst',name:'Andi',message:'!give @Sinta apple'},1510).ok,false)
  assert.deepEqual(w.snapshot().visible.map(p=>p.apples),[1,3])
  assert.ok(send('Sinta','!leave').ok)
  assert.equal(send('Andi','!give @Sinta apple').ok,false)
  assert.ok(send('Sinta','!join').ok)
  assert.ok(send('Sinta','tolong menari dong').ok)
  assert.ok(send('Andi','pergi ke danau').ok)
  assert.equal(w.control('director').action,'dance')
  assert.deepEqual(w.snapshot().visible.map(p=>p.apples),[1,3])
  assert.equal(send('<b>','!join').ok,false)
  assert.equal(send('Andi','!dance @Sinta').ok,false)
  for(let i=0;i<998;i++) assert.ok(send('U'+i,'!join').ok)
  assert.equal(send('extra','!join').ok,false)
  assert.equal(w.snapshot().active,1000)
  assert.equal(w.snapshot().visible.length,200)
})

test('one vote per voter and no automatic story progression',()=>{
  const w=population()
  for (const [i,name] of ['A','B'].entries()) {
    w.send({id:'j'+i,name,message:'!join'},0)
    w.send({id:'v'+i,name,message:'!vote '+(i+1)},500)
  }
  assert.equal(w.control('resolve').ok,false)
  w.send({id:'new',name:'A',message:'!vote 2'},1000)
  assert.deepEqual(w.snapshot().tally,[0,2,0])
  assert.ok(w.control('resolve').ok)
  assert.equal(w.snapshot().scene,1)
  assert.equal(w.snapshot().node,0)
  assert.equal(w.control('edit',['bad']).ok,false)
  assert.ok(w.control('edit',['jump','dance']).ok)
  for (let i=0;i<4;i++) w.control('next')
  assert.equal(w.snapshot().episode,3)
})

test('journal restores state once and public feed excludes identities',()=>{
  const dir=mkdtempSync(join(tmpdir(),'luna-'))
  const path=join(dir,'studio.sqlite')
  let db=studio(path)
  try {
    const op={type:'chat',value:{name:'Andi',message:'!join'},id:'1'}
    assert.ok(db.execute(op).ok)
    assert.ok(db.execute({type:'add',value:100,id:'2'}).ok)
    assert.ok(db.execute({type:'next',id:'3'}).ok)
    assert.ok(db.execute({type:'pause',id:'4'}).ok)
    const saved=db.state()
    assert.equal(db.execute({type:'next',id:'5'}).ok,false)
    db.close()
    db=studio(path)
    assert.deepEqual(db.state(),saved)
    db.execute({type:'pause',id:'6'})
    assert.equal(db.execute(op).ok,false)
    assert.equal(db.state().active,101)
    assert.equal(JSON.stringify(db.state(true)).includes('Andi'),false)
    assert.equal(db.state(true).history,undefined)
    assert.equal(db.state(true).story,undefined)
    assert.equal(db.state(true).rejected,undefined)
    assert.equal(db.state(true).total,undefined)
    assert.equal(db.state(true).storyLength,3)
  } finally {
    db.close()
    rmSync(dir,{recursive:true})
  }
})

test('read-only feed recovers after disconnects, wrong origins cannot submit',async()=>{
  const db=studio(':memory:')
  const server=serve(db,0)
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const post=(id,source)=>fetch(origin+'/command',{method:'POST',headers:{origin:source,'content-type':'application/json'},body:JSON.stringify({id,type:'scene',value:Number(id)%3})})
  try {
    assert.equal((await post('0','https://invalid.example')).status,403)
    let seed=7
    for (let i=1;i<=25;i++) {
      const reader=(await fetch(origin+'/feed')).body.getReader()
      const next=async()=>JSON.parse(new TextDecoder().decode((await reader.read()).value).slice(6))
      assert.equal((await next()).scene,(i-1)%3)
      seed=(seed*16807)%2147483647
      if (seed%2===0) await reader.cancel()
      assert.ok((await (await post(String(i),origin)).json()).ok)
      if (seed%2!==0) {
        assert.equal((await next()).scene,i%3)
        await reader.cancel()
      }
    }
  } finally {
    server.close()
    server.closeAllConnections()
    db.close()
  }
})
test('full capacity preserves guest identities and leaves the operator session untouched',()=>{
  const db = studio(':memory:')
  try {
    assert.ok(db.execute({id:'load',type:'add',value:1000}).ok)
    assert.equal(db.state().active,1000)
    assert.equal(db.state(true).visible.length,200)
    assert.ok(db.execute({id:'hide',type:'guests',value:false}).ok)
    assert.equal(db.state().active,0)
    assert.ok(db.execute({id:'show',type:'guests',value:true}).ok)
    assert.equal(db.state().active,1000)
    assert.equal(db.execute({id:'extra',type:'add',value:1}).ok,false)
    assert.equal(db.state().total,1000)
  } finally { db.close() }
})
