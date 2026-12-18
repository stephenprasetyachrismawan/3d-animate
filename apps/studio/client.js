import './studio.css'
import template from './studio.html?raw'
import {stage} from './stage.js'
import {scenes,cameras,zones} from '../../packages/population/world.js'

const clean = location.pathname === '/output'
const $ = id => document.getElementById(id)
document.title = clean ? 'Luna · OBS' : 'Luna Studio'
document.body.innerHTML = template
if (clean) {
  document.body.className = 'clean'
  document.body.replaceChildren(document.querySelector('.screen'))
  $('overlay').hidden = false
}
const canvas = document.querySelector('canvas')
const render = stage(canvas)
const stream = new EventSource(clean ? '/feed' : '/events')
let state, received, voice=false, lastEvent=0, editing=false
async function command(type,value) {
  try {
    const res = await fetch('/command',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id:crypto.randomUUID(),type,value})})
    if (!res.ok) throw Error()
    const data = await res.json()
    $('notice').textContent = data.ok ? data.text ?? 'Tersimpan' : data.reason
    return data.ok
  } catch {
    $('notice').textContent = 'Periksa koneksi ke simulator.'
    return false
  }
}
const labels = {wave:'Menyapa',dance:'Menari',jump:'Melompat',idle:'Santai'}
function node(value) {
  const select = document.createElement('select')
  select.setAttribute('aria-label','Aksi '+($('nodes').children.length+1))
  for (const [key,name] of Object.entries(labels)) select.add(new Option(name,key))
  select.value = value
  select.onchange = () => editing=true
  $('nodes').append(select)
}
function refresh() {
  const s = state
  $('net').textContent = s.paused ? 'Dijeda' : 'Simulator lokal'
  $('pause').textContent = s.paused ? 'Lanjutkan' : 'Jeda'
  $('stats').textContent = s.active+' aktif · '+s.visible.length+' terlihat · '+s.rejected+' ditolak'
  $('zones').textContent = zones.map((z,i)=>z+' '+s.zones[i]).join(' · ')
  $('camera').selectedIndex = s.camera
  $('scene').selectedIndex = s.scene
  $('episode').textContent = 'Episode '+s.episode+' · '+(s.node+1)+'/'+s.story.length
  if (!editing && Array.from($('nodes').children,x=>x.value).join() !== s.story.join()) {
    $('nodes').replaceChildren()
    s.story.forEach(node)
  }
  Array.from($('nodes').children).forEach((n,i)=>n.classList.toggle('current',i===s.node))
  $('events').replaceChildren(...s.history.slice().reverse().map(event=>{
    const item = document.createElement('li')
    item.textContent = event.id+' · '+event.text
    return item
  }))
  $('votes').replaceChildren(...s.tally.map((n,i)=>{
    const el = document.createElement('span')
    el.textContent = (i+1)+' '+scenes[i]+' · '+n
    return el
  }))
  const latest = s.history.at(-1)
  if (voice && latest && latest.id>lastEvent && !speechSynthesis.speaking) {
    const utterance = new SpeechSynthesisUtterance(latest.text)
    utterance.lang='id-ID'
    utterance.voice = speechSynthesis.getVoices().find(v=>v.localService && v.lang.startsWith('id')) ?? null
    if (utterance.voice) speechSynthesis.speak(utterance)
    else $('notice').textContent = 'Suara Indonesia lokal belum tersedia.'
  }
  lastEvent = s.sequence
}
function refreshOverlay() {
  const s = state
  $('ov-progress').textContent = 'Episode '+s.episode+' · '+(s.node+1)+'/'+(s.storyLength??1)+' · '+s.active+' penonton'+(s.paused?' · Dijeda':'')
  const voting = s.tally.some(n=>n>0)
  $('ov-vote').hidden = !voting
  if (voting) $('ov-vote').textContent = 'Voting · '+s.tally.map((n,i)=>(i+1)+' '+scenes[i]+' '+n).join(' · ')
}
stream.onmessage = e => {
  state = JSON.parse(e.data)
  received = performance.now()
  if (clean) refreshOverlay()
  else refresh()
}
stream.onerror = () => { if (!clean) $('net').textContent = 'Menyambung ulang…' }
if (!clean) {
  for (const [id,list] of [['camera',cameras],['scene',scenes]]) {
    list.forEach((name,i)=>$(id).add(new Option(name,i)))
    $(id).onchange = () => command(id,$(id).selectedIndex)
  }
  for (const n of [1,10,100,1000]) {
    const add = document.createElement('button')
    add.textContent = '+'+n
    add.onclick = () => command('add',n)
    $('populate').append(add)
  }
  $('hide').onclick = () => command('guests',false)
  $('show').onclick = () => command('guests',true)
  async function reports() {
    try {
      const {fast,real} = await (await fetch('/metrics')).json()
      for (const [id,row,title] of [['fast',fast,'Dipercepat'],['real',real,'Waktu nyata']]) {
        const result = !row ? 'belum ada hasil' :
          row.hour+'/24 jam · '+row.memory+' MiB · p95 perintah '+row.dispatch.toFixed(3)+' ms'+
          (row.stale ? ' · laporan terlambat' : '')
        $(id).textContent = title+' · '+result
      }
      if (fast) $('load').textContent=fast.active+' profil · '+fast.comments+' komentar'
    } catch { $('load').textContent='Pengukuran belum tersedia' }
  }
  reports()
  setInterval(reports,60000)
  $('chat').onsubmit = async e => {
    e.preventDefault()
    if (await command('chat',{name:$('sender').value.trim(),message:$('message').value.trim()})) {
      $('message').select()
    }
  }
  $('pause').onclick = () => command('pause')
  $('director').onclick = () => command('director')
  $('resolve').onclick = () => command('resolve')
  $('add').onclick = () => { if ($('nodes').children.length<8) {editing=true;node('wave')} }
  $('remove').onclick = () => { if ($('nodes').children.length>1) {editing=true;$('nodes').lastChild.remove()} }
  $('edit').onsubmit = async e => {
    e.preventDefault()
    if (await command('edit',Array.from($('nodes').children,n=>n.value))) editing=false
  }
  $('next').onclick = () => {
    if (editing) $('notice').textContent = 'Simpan perubahan alur dahulu.'
    else command('next')
  }
  $('voice').disabled = !window.speechSynthesis
  $('voice').onclick = () => {
    voice=!voice
    $('voice').setAttribute('aria-pressed',String(voice))
    if (!voice) speechSynthesis.cancel()
    else speechSynthesis.getVoices()
  }
  let recorder, url
  $('record').disabled = !window.MediaRecorder || !canvas.captureStream || !MediaRecorder.isTypeSupported('video/webm')
  $('record').onclick = () => {
    if (recorder?.state==='recording') {recorder.stop();return}
    const data=[]
    const video=canvas.captureStream(30)
    recorder = new MediaRecorder(video,{mimeType:'video/webm'})
    recorder.ondataavailable = e => {if(e.data.size) data.push(e.data)}
    recorder.onstop = () => {
      video.getTracks().forEach(track=>track.stop())
      URL.revokeObjectURL(url)
      url=URL.createObjectURL(new Blob(data,{type:'video/webm'}))
      document.querySelector('video').src=url
      $('download').href=url
      $('replay').hidden=false
      $('record').textContent='Rekam'
      $('record').setAttribute('aria-pressed','false')
    }
    const limit = setTimeout(()=>{if (recorder.state==='recording') recorder.stop()},300000)
    recorder.addEventListener('stop',()=>clearTimeout(limit))
    recorder.start(1000)
    $('record').textContent='Stop rekam'
    $('record').setAttribute('aria-pressed','true')
  }
}
let last=performance.now(),sample=last
const frames=[]
function frame(now) {
  if (state) render(state,state.time+(state.paused?0:Math.min(15000,now-received)))
  if (!clean && now>last) {
    frames.push(now-last)
    if (now-sample>=2000) {
      const p95=frames.sort((a,b)=>a-b)[Math.floor(frames.length*.95)]
      $('fps').textContent=Math.round(1000*frames.length/(now-sample))+' FPS · p95 '+Math.round(p95)+' ms'
      frames.length=0
      sample=now
    }
  }
  last=now
  requestAnimationFrame(frame)
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!clean) $('net').textContent='Menunggu GPU'})
canvas.addEventListener('webglcontextrestored',()=>{if(!clean && state) refresh()})
requestAnimationFrame(frame)
