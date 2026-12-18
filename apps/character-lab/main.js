import { createBehavior } from './behavior.js'
import { createRoom } from './room.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createLuna } from '../../characters/luna/luna.js'

const canvas = document.querySelector('canvas')
const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(32,1,1,1000)
camera.position.set(50,78,242)
const controls = new OrbitControls(camera,canvas)
controls.target.set(0,45,0)
controls.enablePan = false
controls.minDistance = 105
controls.maxDistance = 370
controls.maxPolarAngle = Math.PI/2
controls.update()
controls.saveState()
document.querySelector('#reset').onclick = () => controls.reset()
new ResizeObserver(() => {
  const {clientWidth:w,clientHeight:h} = canvas
  if (!w || !h) return
  renderer.setSize(w,h,false)
  camera.aspect = w/h
  camera.updateProjectionMatrix()
}).observe(canvas)

scene.add(new T.HemisphereLight(0xfffaff,0xffdbef,1.85))
const key = new T.DirectionalLight(0xfff6df,2)
key.position.set(4,7,6)
const rim = new T.DirectionalLight(0xdadfff,3)
rim.position.set(-5,6,-4)
const luna = createLuna()
scene.add(key,rim,luna.root)
const room = new URLSearchParams(location.search).has("room") ? createRoom(scene,luna) : null
if (!room) for (const [height,color,radius] of [[-2,0xfffaff,46],[-5,0x9882d5,45]]) {
  const base = new T.Mesh(new T.CylinderGeometry(radius,radius,4,96),new T.MeshStandardMaterial({color}))
  base.position.y = height
  scene.add(base)
}
const shadow = new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x42245e,transparent:true,opacity:.13}))
shadow.rotation.x = -Math.PI/2
shadow.scale.set(19,11,1)
shadow.position.y = .3
luna.root.add(shadow)
const storageKey = 'luna.room.v1'
let saved
if (room) {
  try { saved = JSON.parse(localStorage.getItem(storageKey)) } catch {}
}
const behavior = createBehavior(saved)
let sit = 0
let rest = 0
const action = document.querySelector('nav button')
if (room) {
  const link = document.querySelector('header a[href="?room"]')
  link.href = location.pathname
  link.textContent = 'Kembali ke Lab'
  document.querySelector('aside').hidden = true
  const auto = document.createElement('button')
  auto.textContent = 'Mandiri'
  auto.setAttribute('aria-pressed',String(behavior.automatic))
  const panel = document.querySelector('#needs')
  panel.hidden = false
  const meters = {}
  for (const [key,label] of Object.entries({energy:'Energi',hunger:'Lapar',social:'Sosial',curiosity:'Ingin tahu'})) {
    const row = document.createElement('label')
    const value = document.createElement('span')
    const bar = document.createElement('progress')
    bar.max = 100
    row.append(label,value,bar)
    panel.append(row)
    meters[key] = {value,bar}
  }
  const commands = Object.entries({sit:'Duduk',eat:'Makan',sleep:'Tidur'}).map(([id,label]) => {
    const button = document.createElement('button')
    button.textContent = label
    button.dataset.id = id
    button.onclick = () => request(id)
    return button
  })
  document.querySelector('nav').replaceChildren(action,...commands,auto)
  action.removeAttribute('aria-pressed')
  action.style.cssText = 'background:#54388b;color:white'
  action.textContent = 'Ambil apel'
  const hint = document.querySelector('footer p')
  hint.setAttribute('role','status')
  hint.textContent = 'Klik apel di meja atau tekan Ambil apel'
  controls.minAzimuthAngle = -.65
  controls.maxAzimuthAngle = .65
  controls.minPolarAngle = .7
  controls.maxPolarAngle = 1.5
  function frameRoom() {
    const distance = Math.max(340,440/Math.max(.25,canvas.clientWidth/canvas.clientHeight))
    camera.far = distance*3
    camera.position.set(0,55+distance*.3,distance)
    controls.maxDistance = distance*1.5
    controls.target.set(0,55,0)
    controls.update()
    controls.saveState()
  }
  frameRoom()
  window.addEventListener('resize',frameRoom)
  auto.onclick = () => {
    owner = true
    behavior.toggle()
    auto.setAttribute('aria-pressed',String(behavior.automatic))
    save()
    if (behavior.automatic) setPaused(false)
  }
  action.onclick = () => request()
  function request(command) {
    if (!behavior.manual(command)) return
    owner = true
    auto.setAttribute('aria-pressed','false')
    setPaused(false)
    updateStatus()
  }
  const messages = {
    sit: 'Luna duduk di karpet', sleep: 'Luna tertidur', eat: 'Luna makan apel',
    wave: 'Luna menyapa', rest: 'Luna beristirahat',
    take: 'Luna mengambil apel', return: 'Luna mengembalikan apel',
  }
  let previous, lastSave = 0, lastPanel = 0
  let owner = behavior.automatic
  function save() {
    if (!owner) return
    try { localStorage.setItem(storageKey,JSON.stringify(behavior.snapshot())) }
    catch { panel.title = 'Penyimpanan lokal tidak tersedia' }
  }
  window.addEventListener('pagehide',save)
  window.addEventListener('storage', e => {
    if (e.key === storageKey && owner) {
      owner = false
      setPaused(true)
    }
  })
  function updateStatus() {
    const current = behavior.activity
    const now = performance.now()
    if (now-lastPanel > 150 || current !== previous) {
      lastPanel = now
      for (const [key,n] of Object.entries(behavior.snapshot().needs)) {
        meters[key].bar.value = n
        meters[key].value.textContent = Math.round(n)
      }
    }
    if (now-lastSave > 2000 || current !== previous) {
      save()
      lastSave = now
    }
    if (current === previous) return
    previous = current
    action.disabled = behavior.busy()
    for (const button of commands) button.disabled = behavior.busy() || (button.dataset.id === 'eat' && behavior.bitten)
    if (!action.disabled) action.textContent = behavior.progress ? 'Kembalikan apel' : 'Ambil apel'
    const holding = behavior.bitten ? 'Kembalikan sisa apel untuk mendapat apel baru' : 'Luna membawa apel'
    hint.textContent = messages[current] ?? (behavior.progress ? holding : 'Luna bersantai')
  }
  room.updateStatus = updateStatus
  updateStatus()
  const ray = new T.Raycaster()
  let start
  canvas.addEventListener('pointerdown',e => { start = new T.Vector2(e.clientX,e.clientY) })
  canvas.addEventListener('click',e => {
    if (!start || start.distanceTo(new T.Vector2(e.clientX,e.clientY)) > 5) return
    ray.setFromCamera({x:2*e.offsetX/canvas.clientWidth-1,y:1-2*e.offsetY/canvas.clientHeight},camera)
    if (ray.intersectObject(room.apple).length) action.click()
  })
}

let wave = 0, walk = 0, mode = 0, time = 0, last = performance.now()
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
const pause = document.querySelector('#pause')
function setPaused(value) {
  paused = value
  pause.textContent = paused ? 'Putar' : 'Jeda'
}
setPaused(paused)
pause.onclick = () => setPaused(!paused)
const buttons = room ? [] : document.querySelectorAll('nav button')
buttons.forEach((button,index) => button.onclick = () => {
  mode = index
  buttons.forEach(item => item.setAttribute('aria-pressed',String(item === button)))
  setPaused(false)
})
document.addEventListener('visibilitychange', () => { last = performance.now() })
renderer.setAnimationLoop(now => {
  if (document.hidden) return
  if (!paused) {
    const dt = T.MathUtils.clamp((now-last)/1000,0,1)
    time += dt
    if (room) {
      for (let left = dt; left > 0; left -= 1/60) behavior.step(Math.min(left,1/60))
      room.updateStatus()
      sit = T.MathUtils.damp(sit, Number(['sit','sleep'].includes(behavior.activity)), 6, dt)
      rest = T.MathUtils.damp(rest, Number(['rest','sleep'].includes(behavior.activity)), 6, dt)
    }
    wave = T.MathUtils.damp(wave, Number(room ? behavior.activity === 'wave' : mode === 1), 10, dt)
    walk = T.MathUtils.damp(walk, Number(mode === 2), 10, dt)
  }
  last = now
  if (room) room.sample(behavior.progress,time,behavior.activity === 'return',wave,rest,sit,behavior.meal,behavior.bitten)
  else luna.pose(time,wave,walk)
  renderer.render(scene,camera)
})
