import {createServer} from 'node:http'
import {readFileSync, mkdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {population} from '../../packages/population/world.js'

export function studio(file) {
  const db = new DatabaseSync(file)
  db.exec('CREATE TABLE IF NOT EXISTS journal (id TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL)')
  const insert = db.prepare('INSERT OR IGNORE INTO journal VALUES (?, ?, ?)')
  const world = population()
  let paused = false, frozen = 0, offset = 0, cue = 'idle', cueAt = 0, simulated = 0
  const clock = () => paused ? frozen : Date.now()-offset
  function apply(op,at) {
    if (op.type === 'pause') {
      if (!paused) frozen = at
      else offset = at-frozen
      paused = !paused
      return {ok:true}
    }
    const time = at-offset
    if (op.type === 'chat') return world.send({...op.value,id:op.id},time)
    if (op.type === 'guests') {
      return world.control('guests',op.value)
    }
    if (op.type === 'add') {
      let count = 0
      for (let i=0;i<op.value;i++) {
        const name = 'Tamu'+(++simulated)
        const result = world.send({id:'bot:'+simulated,name,message:'!join'},time)
        if (!result.ok) { simulated--; break }
        count++
      }
      return count ? {ok:true,text:count+' tamu ditambahkan'} : {ok:false,reason:'Kapasitas penuh'}
    }
    const event = world.control(op.type,op.value)
    if (event.action) { cue = event.action; cueAt = time }
    return event
  }
  for (const row of db.prepare('SELECT body,at FROM journal ORDER BY rowid').iterate()) apply(JSON.parse(row.body),row.at)
  function execute(op) {
    if (!op || typeof op.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(op.id) ||
        !['chat','pause','add','guests','edit','next','camera','scene','resolve','director'].includes(op.type) ||
        (op.type === 'add' && ![1,10,100,1000].includes(op.value)) ||
        (op.type === 'chat' && (typeof op.value?.name !== 'string' || /^tamu\d+$/i.test(op.value.name)))) {
      return {ok:false,reason:'Perintah tidak sah'}
    }
    if (paused && op.type !== 'pause') return {ok:false,reason:'Simulasi dijeda'}
    const at = Date.now()
    if (!insert.run(op.id,JSON.stringify(op),at).changes) return {ok:false,reason:'Pesan duplikat'}
    return apply(op,at)
  }
  function state(clean = false) {
    const s = world.snapshot()
    if (clean) {
      s.visible = s.visible.map(({index,action,at,zone})=>({index,action,at,zone}))
      s.storyLength = s.story.length
      delete s.history
      delete s.story
      delete s.rejected
      delete s.total
    }
    return {...s,time:clock(),paused,cue,cueAt}
  }
  return {execute,state,close:()=>db.close()}
}

function report(name) {
  try {
    const entries = readFileSync('.local/'+name+'.jsonl','utf8').trim().split('\n').map(JSON.parse)
    const start = entries.findLastIndex(row=>row.comments)
    if (start < 0) return null
    const run = entries.slice(start)
    const last = run.at(-1)
    return {hour:last.hour ?? 0, time:last.utc, comments:run[0].comments, active:run[0].active,
      memory:Math.round(last.rss/1048576), dispatch:last.p95DispatchMs,
      stale:Date.now()-Date.parse(last.utc)>3900000 && last.hour!==24}
  } catch { return null }
}

export function serve(app,port) {
  const streams = new Map()
  const address = () => '127.0.0.1:'+server.address().port
  function publish() {
    const cache = new Map()
    for (const [res,clean] of streams) {
      if (res.writableNeedDrain) { res.destroy(); continue }
      if (!cache.has(clean)) cache.set(clean,'data: '+JSON.stringify(app.state(clean))+'\n\n')
      res.write(cache.get(clean))
    }
  }
  const heartbeat = setInterval(publish,10000)
  const server = createServer(async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    const end = (code,text='') => {res.writeHead(code);res.end(text)}
    if (req.headers.host !== address()) return end(403)
    const path = req.url.split('?')[0]
    if (req.method === 'GET' && path === '/metrics') {
      res.setHeader('Content-Type','application/json')
      return end(200,JSON.stringify({fast:report('accelerated'),real:report('realtime')}))
    }
    if (req.method === 'GET' && ['/events','/feed'].includes(path)) {
      if (streams.size >= 16) return end(429)
      res.writeHead(200,{'Content-Type':'text/event-stream'})
      streams.set(res,path === '/feed')
      res.on('close',()=>streams.delete(res))
      res.write('data: '+JSON.stringify(app.state(path === '/feed'))+'\n\n')
      return
    }
    if (path === '/command' && req.method === 'POST') {
      if (req.headers.origin !== 'http://'+address() || req.headers['content-type'] !== 'application/json') return end(403)
      let body = ''
      try {
        for await (const chunk of req) {
          body += chunk
          if (body.length > 2048) return end(413)
        }
        const result = app.execute(JSON.parse(body))
        res.setHeader('Content-Type','application/json')
        end(200,JSON.stringify(result))
        publish()
      } catch { end(400,'Invalid request') }
      return
    }
    if (req.method !== 'GET') return end(405)
    const asset = /^\/assets\/[a-zA-Z0-9_.-]+\.(js|css)$/.exec(path)
    if (!asset && !['/','/studio','/simulator','/output'].includes(path)) return end(404)
    try {
      const bytes = readFileSync(asset ? 'dist'+path : 'dist/index.html')
      res.setHeader('Content-Type',asset ? (asset[1]==='js'?'text/javascript':'text/css') : 'text/html; charset=utf-8')
      end(200,bytes)
    } catch { end(404) }
  })
  server.on('close',()=>clearInterval(heartbeat))
  server.listen(port,'127.0.0.1',()=>console.log('http://'+address()+'/studio'))
  return server
}

if (import.meta.main) {
  mkdirSync('.local',{recursive:true})
  serve(studio('.local/simulator.sqlite'),5180)
}
