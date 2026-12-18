import {createRoom} from '../character-lab/room.js'
import * as T from 'three'
import {createLuna} from '../../characters/luna/luna.js'

export function stage(canvas) {
  const renderer = new T.WebGLRenderer({canvas,antialias:!canvas.hasAttribute("data-simulator"),preserveDrawingBuffer:false})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(38,16/9,1,2000)
  const hemi = new T.HemisphereLight(0xfffaff,0xffdbef,1.95)
  const key = new T.DirectionalLight(0xfff6df,2)
  key.position.set(4,7,6)
  scene.add(hemi,key)
  const sphere = new T.SphereGeometry(1,16,12)
  function object(color,x,y,z,w,h,d,geo=sphere,parent=scene) {
    const mesh = new T.Mesh(geo,new T.MeshStandardMaterial({color}))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    parent.add(mesh)
    return mesh
  }
  const cylinder = new T.CylinderGeometry(1,1,1,72)
  object(0x69bc9c,0,-9,-100,460,16,380,cylinder)
  object(0x6243a4,0,-1,65,122,16,83,cylinder)
  object(0xffe6ac,0,8,65,122,4,83,cylinder)
  object(0xe69065,0,10,65,95,1,64,cylinder)
  const luna = createLuna()
  scene.add(luna.root)
  luna.root.position.set(0,11,65)
  for (const [x,z,r] of [[0,65,19],[56,80,13]]) {
    const shadow = object(0x52244a,x,10.6,z,r,.12,r*.65)
    shadow.material.transparent = true
    shadow.material.opacity = .22
  }
  const cat = new T.Group()
  cat.position.set(56,11,80)
  scene.add(cat)
  object(0xffad49,0,12,0,11,13,11,sphere,cat)
  object(0xffbb59,0,28,1,14,12,12,sphere,cat)
  for (const s of [-1,1]) {
    object(0xf19a33,8*s,39,1,6,12,6,new T.ConeGeometry(1,1,6),cat)
    object(0x311e41,5*s,28,12,1.3,2,1,sphere,cat)
  }
  object(0x85412e,0,25,13,1.6,1,1,sphere,cat)
  for (let i=-6;i<=6;i++) {
    const x=i*60
    object(0x528e85,x,0,-388,110,80+45*Math.cos(i*2),130)
    if (Math.abs(i)>=4) {
      object(0x925635,x,24,-100,7,78,7,cylinder)
      object(0x339777,x,85,-100,42,60,42)
    }
  }
  const sun = object(0xffdf76,185,155,-330,36,36,36)
  for (const side of [-1,1]) {
    object(0xffc87e,side*6,4,7,4,4,5,sphere,cat)
    object(0xffc87e,side*9,13,5,3,7,3,sphere,cat)
    object(0xffdb9b,side*2,24,11,2.5,2,2,sphere,cat)
  }
  object(0xffdeaf,0,12,10,6,8,2,sphere,cat)
  object(0xfe9936,12,11,-2,4,11,4,sphere,cat).rotation.z=-.6
  const rain = new T.InstancedMesh(new T.BoxGeometry(.45,6,.45),new T.MeshBasicMaterial({color:0xc1eafa}),260)
  const sparks = new T.InstancedMesh(sphere,new T.MeshBasicMaterial({color:0xffe882}),40)
  const houses = []
  for (const x of [-175,175]) {
    const house=new T.Group()
    scene.add(house)
    house.position.set(x,0,50)
    object(0xffdc97,0,19,0,50,38,40,new T.BoxGeometry(),house)
    object(0xa45a3a,0,12,20,15,24,2,new T.BoxGeometry(),house)
    object(0xe76747,0,50,0,41,25,38,new T.ConeGeometry(1,1,4),house).rotation.y=Math.PI/4
    houses.push(house)
  }
  const gift = object(0xdc2632,0,0,0,4,4,4)
  scene.add(rain,sparks)
  rain.frustumCulled=sparks.frustumCulled=false
  const lowSphere=new T.SphereGeometry(1,12,8)
  function simplify(group) {
    if (!canvas.hasAttribute('data-simulator')) return
    group.traverse(mesh=>{
      if (!mesh.isMesh || mesh.isInstancedMesh) return
      if (mesh.geometry.type==='SphereGeometry' && mesh.geometry.parameters.radius===1) mesh.geometry=lowSphere
      if (!mesh.material.isMeshStandardMaterial) return
      mesh.material=new T.MeshLambertMaterial({color:mesh.material.color,transparent:mesh.material.transparent,opacity:mesh.material.opacity})
    })
  }
  const colors = [0x96dcff,0xffb088,0x342661]
  const seats = [0x428677,0xd27657,0x527ac6]
  for (let row=0;row<10;row++) {
    for (let sector=0;sector<3;sector++) {
      object(seats[sector],(sector-1)*150,row*6-3,-32-row*25,148,8+12*row,25,new T.BoxGeometry())
    }
  }
  const palette = [0xef6967,0x704ccd,0xffaa20,0x12bdb7,0x4399e7,0xf57ac5,0x86bc35]
  const dummy = new T.Object3D()
  const groups = []
  for (const [count,detail] of [[10,12],[40,8],[150,5]]) {
    const mesh = new T.InstancedMesh(new T.SphereGeometry(1,detail,Math.max(4,detail/2)),canvas.hasAttribute('data-simulator')?new T.MeshLambertMaterial():new T.MeshStandardMaterial(),count*8)
    mesh.frustumCulled = false
    scene.add(mesh)
    groups.push(mesh)
  }
  simplify(scene)
  const tint = new T.Color()
  let bedroom
  function renderBedroom(props,time) {
    if (!bedroom) {
      const set=new T.Scene()
      const actor=createLuna()
      const room=createRoom(set,actor)
      const lamp=new T.PointLight(0xffb04d,4000,130)
      lamp.position.set(80,90,0)
      const sky=new T.HemisphereLight(0xfffaff,0xf0c9ee,2)
      const sun=key.clone()
      const pet=cat.clone()
      pet.scale.setScalar(.65)
      object(0x9171d0,20,8,-53,92,16,38,new T.BoxGeometry(),set)
      object(0xfff7d8,45,19,-53,15,5,16,sphere,set)
      object(0xf7c346,80,90,0,8,8,8,sphere,set)
      const drops=rain.clone()
      set.add(actor.root,pet,sky,sun,lamp,drops)
      simplify(set)
      bedroom={set,actor,room,lamp,sky,sun,pet,drops}
    }
    const {set,room,lamp,sky,sun,pet,drops,actor}=bedroom
    const t=time/1000
    const elapsed=(time-props.start)/1000
    const using=props.action==='drink'||props.action==='eat'
    const progress=using?Math.max(0,Math.min(6,elapsed,16-elapsed)):0
    const meal=using?T.MathUtils.clamp((elapsed-6)/4,0,1):0
    room.sample(progress,t,elapsed>=10,Number(['hello','pet'].includes(props.action)),Number(props.asleep),Number(props.asleep),meal,false,props)
    if (props.action==='noise') actor.root.position.y=10*Math.abs(Math.sin(elapsed*6))*Math.max(0,1-elapsed)
    else actor.root.position.y=0
    pet.position.set(props.action==='pet'?-29:-6+21*Math.sin(t*.55),.5,35)
    pet.rotation.y=.7*Math.cos(t*.55)
    sky.intensity=props.night?.65:1.85
    sun.intensity=props.night?.15:1.6
    lamp.intensity=props.light?4000:0
    set.background ??= new T.Color()
    set.background.setHex(props.night?0x342661:0xede6fb)
    drops.visible=props.rain
    if (props.rain) {
      dummy.scale.set(.6,.5,.6)
      for (let i=0;i<45;i++) {
        dummy.position.set(-51+(i*17)%60,120-(i*13+t*45)%67,-69)
        dummy.updateMatrix()
        drops.setMatrixAt(i,dummy.matrix)
      }
      drops.count=45
      drops.instanceMatrix.needsUpdate=true
    }
    camera.position.set(0,113,270)
    camera.lookAt(0,58,0)
    lastCamera=-1
    renderer.render(set,camera)
  }
  let lastCamera = -1, lastFrame, lastTime
  function render(state,time) {
    if (lastFrame===state && lastTime===time && canvas.width===Math.floor(canvas.clientWidth*renderer.getPixelRatio()) &&
        canvas.height===Math.floor(canvas.clientHeight*renderer.getPixelRatio())) return
    lastFrame=state
    lastTime=time
    const {scene:sky,camera:view,visible,cue,cueAt} = state
    if (canvas.width !== Math.floor(canvas.clientWidth*renderer.getPixelRatio()) ||
        canvas.height !== Math.floor(canvas.clientHeight*renderer.getPixelRatio())) {
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
      camera.aspect = canvas.clientWidth/Math.max(1,canvas.clientHeight)
      camera.updateProjectionMatrix()
      lastCamera = -1
    }
    if (state.bedroom) return renderBedroom(state.room,time)
    if (lastCamera !== view) {
      const [y,z,ty,tz] = [[178,460,54,-35],[86,273,62,65],[245,235,70,-140]][view]
      camera.position.set(0,y,z)
      camera.lookAt(0,ty,tz)
      lastCamera = view
    }
    scene.background ??= new T.Color()
    scene.background.setHex(colors[sky])
    hemi.intensity = [1.95,1.5,.9][sky]
    sun.material.color.setHex(sky===2 ? 0xe3edff : 0xffdf76)
    const t=(time%86400000)/1000
    houses.forEach((house,i)=>house.visible=i<(state.village?.houses??0))
    const effects=state.effects
    rain.visible=Boolean(effects?.rain)
    sparks.visible=!!effects && time-effects.fireworks<2800
    cat.visible=effects?.cat ?? true
    key.intensity=effects?.light===false ? .25 : 2
    dummy.scale.setScalar(1)
    if (rain.visible) {
      scene.background.setHex(0x7798b7)
      for (let j=0;j<rain.count;j++) {
        dummy.position.set((j*113)%620-310,260-((j*17+t*165)%260),(j*61)%410-290)
        dummy.updateMatrix()
        rain.setMatrixAt(j,dummy.matrix)
      }
      rain.instanceMatrix.needsUpdate=true
    }
    if (sparks.visible) {
      const phase=((time-effects.fireworks)%1400)/1400
      for (let j=0;j<sparks.count;j++) {
        dummy.position.set((j%2?125:-125)+Math.sin(j*2.4)*phase*68,138+Math.cos(j*2.4)*phase*68-30*phase*phase,-60)
        dummy.scale.setScalar(3*(1-phase))
        dummy.updateMatrix()
        sparks.setMatrixAt(j,dummy.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
    const active = time-cueAt < 4200 ? cue : 'idle'
    luna.pose(t,Number(active==='wave'),Number(active==='dance'))
    luna.root.rotation.z = active==='dance' ? .18*Math.sin(t*7) : 0
    luna.root.position.y = 11+(active==='jump'? 23*Math.abs(Math.sin(t*5)):0)
    cat.rotation.y = Math.sin(t*1.5)*.32
    const transfer=state.transfers?.[0]
    const endpoints=[]
    gift.visible=false
    const slots = [0,0,0]
    const counts = [0,0,0]
    function part(g,x,y,z,w,h,d,color) {
      const i = counts[g]++
      dummy.position.set(x,y,z)
      dummy.scale.set(w,h,d)
      dummy.updateMatrix()
      groups[g].setMatrixAt(i,dummy.matrix)
      groups[g].setColorAt(i,tint.setHex(color))
    }
    // Balance overflow seats while keeping each zone together where possible.
    for (const [i,p] of visible.entries()) {
      let zone=p.zone
      for (let j=0;j<2 && slots[zone]>=70;j++) zone=(zone+1)%3
      const seat=slots[zone]++, row=Math.floor(seat/7)
      const g=i<10?0:i<50?1:2
      const phase=t*(p.action==="run"?11:5)+p.index
      const action = time-p.at < 5000 || p.action==='sleep' ? p.action : 'idle'
      const x=(zone-1)*150+(seat%7-3)*20+(action==='dance'?3*Math.sin(phase):0)
      const y=1+row*12+(action==='jump'?13*Math.abs(Math.sin(phase)):0)
      const z=-32-row*25+(action==='walk'||action==='run'?6*Math.sin(phase):0)
      const shirt=p.shirt ?? palette[(p.color??p.index)%palette.length]
      if (transfer && p.name.toLowerCase()===transfer.from) endpoints[0]=new T.Vector3(x,y+20,z+7)
      if (transfer && p.name.toLowerCase()===transfer.to) endpoints[1]=new T.Vector3(x,y+20,z+7)
      const skin=[0xffcf9e,0xcb855e,0x995a42,0xffdfbc][p.index%4]
      const h=action==='sleep'?7:16+.55*Math.sin(phase*.5)
      if (p.gear==='sword') part(g,x-9,y+17,z+5,1,10,1,0xc3d7ef)
      part(g,x,y+h/2,z,7,h/2,6,shirt)
      part(g,x,y+h+5,z,8,7,7,skin)
      part(g,x,y+h+9,z-1,8.4,4.8+(p.hair??0)%3,7,p.outfit?0xce9234:0x3a2949)
      for (const side of [-1,1]) {
        part(g,x+side*3,y+h+5,z+6.6,.85,action==='sleep'?.25:1.35,.7,0x271a38)
        const up=action==='dance' || (side===1 && action==='wave')
        if (g<2 || up) part(g,x+side*8,y+(up?18+4*Math.sin(phase):h*.57),z+3,2,3,2,skin)
      }
    }
    if (endpoints[0] && endpoints[1]) {
      gift.visible=true
      gift.position.lerpVectors(...endpoints,T.MathUtils.clamp(1-(transfer.due-time)/1500,0,1))
    }
    groups.forEach((m,i)=>{
      m.count=counts[i]
      m.instanceMatrix.needsUpdate=true
      if (m.instanceColor) m.instanceColor.needsUpdate=true
    })
    renderer.render(scene,camera)
  }
  render.quality = low => {
    renderer.setPixelRatio(low ? Math.min(1,540/Math.max(1,canvas.clientWidth)) : Math.min(devicePixelRatio,1.5))
    lastFrame=null
  }
  return render
}

