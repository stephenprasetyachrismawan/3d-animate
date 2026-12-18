import {roomCommands} from './room-controller.js'
import './ui.css'
import markup from './ui.html?raw'
import {stage} from '../studio/stage.js'
import {cameras,scenes,zones} from '../../packages/population/world.js'
import {simulation,restore,branches,validateOutcome} from './session.js'

document.title='Luna Simulator'
document.body.innerHTML=markup
const $=id=>document.getElementById(id)
const render=stage(document.querySelector('canvas'))
const prefix='luna.sim.v1.'
let key=prefix+crypto.randomUUID(), sim=simulation(), paused=false, preview=null, playback=null
let lightMode=false, manualQuality=false
function quality(value) {
  lightMode=value
  render.quality(value)
  $('lite').setAttribute('aria-pressed',String(value))
}
$('lite').onclick=()=>{manualQuality=true;quality(!lightMode)}
let bedroom=false
let previousUI, lastRoster, state, last=performance.now(), refreshed=-Infinity, sample=last, frames=0
function info(text,error=false) {
  $('notice').textContent=text
  $('notice').classList.toggle('error',error)
}
function button(parent,label,fn) {
  const el=document.createElement('button')
  el.textContent=label
  el.type='button'
  el.onclick=fn
  parent.append(el)
  return el
}
function save() {
  try {
    localStorage.setItem(key,JSON.stringify(sim.save()))
    localStorage.setItem('luna.sim.current',key)
  } catch { info('Penyimpanan penuh atau tidak tersedia. Ekspor JSON untuk menyimpan.',true) }
}
function sessions() {
  const menu=$('saved')
  menu.replaceChildren()
  for (const id of Object.keys(localStorage).filter(x=>x.startsWith(prefix))) {
    try {
      const data=JSON.parse(localStorage.getItem(id))
      menu.add(new Option('Seed '+data.seed+' · '+data.log.length+' aksi · '+id.slice(-5),id))
    } catch {}
  }
  menu.value=key
}
try {
  const id=localStorage.getItem('luna.sim.current')
  if (id?.startsWith(prefix)) {
    sim=restore(JSON.parse(localStorage.getItem(id)))
    key=id
  }
} catch { info('Sesi lama tidak dapat dibaca. Sesi kosong dibuka.',true) }
window.addEventListener('pagehide',save)
window.addEventListener('storage',event=>{
  if (event.key!==key || !event.newValue) return
  key=prefix+crypto.randomUUID()
  info('Sesi berubah di tab lain. Perubahan berikutnya disimpan ke salinan.',true)
})
function page(id) {
  if (preview && id!==(preview.profile?'session':'labtest')) resetPreview()
  if (id==='players' || id==='labtest') showRoom(false)
  if (id==='world') showRoom(bedroom)
  for (const b of document.querySelectorAll('[data-page]')) {
    b.setAttribute('aria-pressed',String(b.dataset.page===id))
    $(b.dataset.page).hidden=b.dataset.page!==id
  }
  if (id==='world') $('actor').textContent='Pemain aktif · '+$('who').value+' (ubah di Pemain)'
  if (id==='session') {
    save()
    sessions()
    $('cursor').max=sim.length
    $('cursor').value=sim.length
    $('results').replaceChildren(...sim.snapshot().results.reverse().map(row=>{
      const li=document.createElement('li')
      li.textContent='#'+row.id+' · '+(row.t/1000).toFixed(2)+' dtk · '+(row.ok?'':'Ditolak · ')+row.result
      return li
    }))
    $('summary').textContent='Seed '+sim.save().seed+' · '+sim.length+' perintah'
  }
}
for (const b of document.querySelectorAll('[data-page]')) b.onclick=()=>page(b.dataset.page)
function profile() {
  const p=(preview?.profile?preview:sim).profile($('who').value.trim())
  $('profile').textContent=!p?'Nama ini belum bergabung.':[
    p.name+' · '+(p.active?p.action:'offline')+' · '+zones[p.zone]+' · '+p.job,
    'Energi '+p.energy+' · XP '+p.xp+' · Koin '+p.coins+' · Apel '+p.apples,
    'Kayu '+p.wood+' · Batu '+p.stone+' · Makanan '+p.food,
    'Tim '+(p.team??'—')+' · Busana '+(p.outfit??'standar')+' · '+(p.pet??'')+' '+(p.gear??''),
  ].join(' | ')
}
function showRoom(value) {
  bedroom=value
  $('roomView').textContent=value?'Kembali ke panggung':'Lihat kamar'
  $('roomView').setAttribute('aria-pressed',String(value))
  $('camera').disabled=$('sky').disabled=value
  previousUI=null
  refresh()
}
$('roomView').onclick=()=>showRoom(!bedroom)
for (const action of roomCommands) button($('roomActions'),action,()=>{
  showRoom(true)
  dispatch('room',action)
})
function refresh() {
  const s=state=preview?.snapshot?.() ?? preview ?? sim.snapshot()
  s.bedroom=bedroom && Boolean(s.room)
  $('camera').disabled=$('sky').disabled=s.bedroom || Boolean(preview)
  refreshed=performance.now()
  if (s.room) $('roomStatus').textContent=(s.room.asleep?'Tidur':s.room.action)+' · Air '+s.room.servings+'/3 · Apel '+s.room.apples+' · Energi '+Math.round(s.room.energy)
  const signature=[s.sequence,s.rejected,s.time>>10,paused,Boolean(preview),s.active,s.camera,s.scene,s.sleeping,s.offers,s.transfers.length].join(':')
  if (previousUI===signature) return
  previousUI=signature
  $('camera').selectedIndex=s.camera
  $('sky').selectedIndex=s.scene
  $('elapsed').textContent=(preview?'Pratinjau · ':'')+(s.time/1000).toFixed(1)+' dtk'
  $('pause').textContent=paused?'Lanjutkan':'Jeda'
  $('stats').replaceChildren(...Object.entries({Aktif:s.active,Tampil:s.visible.length,Tidur:s.sleeping,Ditolak:s.rejected,Undangan:s.offers,Transfer:s.transfers.length}).map(([label,n])=>{
    const item=document.createElement('span')
    const number=document.createElement('strong')
    number.textContent=n
    item.append(number,label)
    return item
  }))
  const revision=String(s.sequence)+'-'+(s.history.at(-1)?.text??'')
  if ($('events').dataset.revision!==revision) {
    $('events').dataset.revision=revision
    $('events').replaceChildren(...s.history.slice().reverse().map(e=>{
      const el=document.createElement('li')
      el.textContent=e.id+' · '+e.text
      return el
    }))
  }
  const {village:v,quest:q,poll}=s
  $('stock').textContent='Kayu '+v.wood+' · Batu '+v.stone+' · Makanan '+v.food+' · Rumah '+v.houses+' · Pertahanan '+v.defense+' · Pesanan selesai '+v.served+
    (v.order?' · Sisa '+Math.ceil((v.order.until-s.time)/1000)+' detik':'')
  $('vote').textContent='Pagi / Senja / Malam · '+s.tally.join(' / ')+(poll?.open?' · Kotak: '+s.ballots+' suara · '+Math.ceil((poll.end-s.time)/1000)+' dtk':poll?' · Kotak: '+poll.result:'')
  $('crowd').textContent=s.crowd?.length?'Ringkasan chat · '+s.crowd.map(c=>c.intent+' '+c.count+' ('+c.unique+' unik)').join(' · '):''
  $('quest').textContent='Kayu '+q.wood+' · Tali '+q.rope+' · '+(q.crossed?'Sudah menyeberang · ':'')+'Episode '+q.episode+' · Tim '+q.party.length+'/3 · '+(q.route??(q.opened?'Bukti ditemukan':q.key?'Kunci dipegang '+q.key:q.tracks?'Ikuti jejak dan cari kunci':q.torch?'Obor siap':'Siapkan obor'))
  $('recap').textContent=s.recap?'Rekap · '+s.recap.facts.join(', ')+' · '+s.recap.question+(s.outcome?' · '+(validateOutcome(s.outcome).ok?'Outcome sah':'Outcome tidak sah'):''):''
  const roster=s.visible.slice(0,50).map(p=>p.name)
  if (lastRoster!==roster.join()) {
    lastRoster=roster.join()
    $('names').replaceChildren(...roster.map(name=>new Option(name,name)))
  }
  profile()
}
function resetPreview() {
  preview=null
  playback=null
  previousUI=null
  $('live').hidden=$('back').hidden=true
  $('position').textContent=''
  refresh()
}
function open(next,id=prefix+crypto.randomUUID()) {
  save()
  sim=next
  key=id
  paused=false
  resetPreview()
  save()
  page('players')
  info('Sesi dibuka · seed '+sim.save().seed)
}
function dispatch(type,value) {
  if (preview) { previousUI=null;refresh(); return info('Kembali ke sesi sebelum mengirim perintah.',true) }
  if (paused) { previousUI=null;refresh();return info('Simulasi sedang dijeda.',true) }
  try {
    const event=sim.run(type,value)
    if (event.ok && type==='chat' && bedroom) showRoom(false)
    info(event.ok?event.text:event.reason,!event.ok)
    refresh()
    save()
  } catch(e) { info(e.message,true) }
}
function send(message) { dispatch('chat',{name:$('who').value.trim(),message}) }
$('who').oninput=profile
$('input').onsubmit=e=>{e.preventDefault();send($('text').value.trim())}
$('join').onclick=()=>send('!join')
$('leave').onclick=()=>send('!leave')
$('random').onclick=()=>dispatch('random')
for (const n of [1,10,100,1000]) button($('populate'),'+'+n,()=>dispatch('add',n))
for (const [id,options] of [['camera',cameras],['sky',scenes]]) {
  options.forEach((name,i)=>$(id).add(new Option(name,i)))
  $(id).onchange=()=>dispatch(id==='sky'?'scene':'camera',$(id).selectedIndex)
}
$('pause').onclick=()=>{paused=!paused;refresh()}
$('step').onclick=()=>{
  if (preview) return
  paused=true
  sim.advance(sim.time+1000)
  refresh()
  save()
}
const catalog=['!hello','!dance','!walk','!run','!jump','!sleep','!wake','!eat','!drink','!fish','!farm','!mine','!work','!explore','!inventory','!wave @Sinta','!follow @Sinta','!give @Sinta apple','!help @Sinta','!invite @Sinta','!trade @Sinta','!race @Sinta','!duet @Sinta','!accept','!decline','!party','!jointeam red','!start race','!wear farmer','!hair 12','!color blue','!equip sword','!pet cat','!job fisherman','!go pasar','!sell','!feed luna','!gift luna flower','!spawn cat','!vote rain','!vote 1','!vote 2','!vote 3']
for (const cmd of catalog) $('catalog').add(new Option(cmd,cmd))
$('catalog').onchange=()=>{$('text').value=$('catalog').value;$('text').focus()}
for (const [id,list] of Object.entries({
  village:['!farm','!wood','!mine','!donate','!build house','!defend village','!order','!serve','!rain','!night','!light','!fireworks'],
  poll:['!poll','!box 1','!box 2','!box 3'],
  story:['!adventure','!torch','!tracks','!trap','!supply','!key','!open','!friend','!relocate','!escape','!cross'],
})) for (const cmd of list) button($(id),cmd,()=>send(cmd))
button($('poll'),'Terapkan suasana',()=>dispatch('resolve'))
button($('poll'),'Ikuti penonton',()=>dispatch('director'))
$('demo').onclick=()=>{
  $('branches').replaceChildren()
  for (const path of branches(sim.save().seed)) button($('branches'),path.route,()=>open(restore(path.save)))
  info('Ketiga jalur lolos. Pilih jalur untuk membuka salinan.')
}
function download(data,filename) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download=filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('trace').onclick=()=>download({seed:sim.save().seed,results:sim.trace(),final:sim.snapshot()},'luna-hasil.json')
$('export').onclick=()=>download(sim.save(),'luna-session.json')
$('import').onchange=async e=>{
  const file=e.target.files[0]
  if (!file) return
  try {
    if (file.size>4000000) throw Error()
    open(restore(JSON.parse(await file.text())))
  } catch {info('Format atau ukuran berkas tidak didukung.',true)}
  e.target.value=''
}
$('fresh').onclick=()=>{
  try {open(simulation($('seed').valueAsNumber))}
  catch(e) {info(e.message,true)}
}
$('saved').onchange=()=>{
  const id=$('saved').value
  if (id===key) return
  try {open(restore(JSON.parse(localStorage.getItem(id))),id)}
  catch {info('Sesi tidak terbaca.',true)}
}
$('cursor').onchange=()=>{
  playback=null
  preview=restore(sim.save(),Number($('cursor').value))
  const lastAction=sim.save().log.slice(0,preview.length).findLast(op=>['room','chat','add'].includes(op.type))
  bedroom=lastAction?.type==='room'
  $('position').textContent='Pratinjau perintah ke-'+preview.length
  $('live').hidden=false
  refresh()
}
$('fork').onclick=()=>open(restore(sim.save(),Number($('cursor').value)))
$('play').onclick=()=>{
  playback=sim.save()
  preview=simulation(playback.seed)
  bedroom=false
  paused=false
  $('live').hidden=false
  $('position').textContent='Memutar catatan sesi…'
  refresh()
}
$('live').onclick=$('back').onclick=resetPreview
$('benchmark').onclick=()=>{
  const worker=new Worker(new URL('./load.worker.js',import.meta.url),{type:'module'})
  $('benchmark').disabled=true
  $('report').replaceChildren()
  function done(){worker.terminate();$('benchmark').disabled=false}
  worker.onerror=()=>{done();info('Uji beban gagal.',true)}
  worker.onmessage=e=>{
    const r=e.data
    const card=document.createElement('article')
    const p=document.createElement('p')
    p.textContent=r.active+' aktif · '+r.visible+' terlihat · '+r.sleeping+' tidur · '+r.changes+' perubahan LOD · '+r.decisions+' keputusan lokal · '+r.accepted+' diterima · '+r.rejected+' ditolak · p95 '+(r.p95<.001?'<0,001':r.p95.toFixed(3))+' ms/komentar (kelompok 100)'
    card.append(p)
    button(card,'Lihat '+r.count,()=>{
      playback=null
      preview=r.sample
      $('back').hidden=false
      refresh()
      document.querySelector('canvas').scrollIntoView({block:'nearest'})
    })
    button(card,'Ekspor jejak',()=>download(r.trace,'luna-'+r.count+'.json'))
    $('report').append(card)
    if (r.count===1000) {done();info('Empat pengujian selesai. Sesi aktif tetap utuh.')}
  }
  worker.postMessage({seed:sim.save().seed})
}
page('players')
refresh()
document.addEventListener('visibilitychange',()=>{
  sample=last=performance.now()
  frames=0
  if (document.hidden) save()
})
function frame(now) {
  const dt=Math.max(0,Math.round(now)-Math.round(last))
  last=now
  if (!paused && !document.hidden) {
    if (playback) {
      const t=Math.min(playback.time,preview.time+dt*Number($('speed').value))
      while (preview.length<playback.log.length && playback.log[preview.length].t<=t) {
        const op=playback.log[preview.length]
        if (op.type==='room') bedroom=true
        else if (op.type==='chat' || op.type==='add') bedroom=false
        preview.run(op.type,op.value,op.t)
      }
      preview.advance(t)
      $('cursor').value=preview.length
      if (t===playback.time) {playback=null;$('position').textContent='Replay selesai';refresh()}
    } else if (!preview) sim.advance(sim.time+dt)
  }
  if (now-refreshed>=250 && (!preview || playback) && !paused) refresh()
  const before=performance.now()
  render(state,preview?.time??sim.time)
  const cost=performance.now()-before
  frames++
  if (now-sample>=2000) {
    if (!manualQuality && !lightMode && frames*1000/(now-sample)<22) quality(true)
    $('fps').textContent=(paused || (preview && !playback)) ? 'Pratinjau diam' : Math.round(frames*1000/(now-sample))+' FPS · CPU '+cost.toFixed(1)+' ms'
    frames=0
    sample=now
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
