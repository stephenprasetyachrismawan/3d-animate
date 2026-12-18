import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function createRoom(scene, luna) {
  const cream = 0xfff2da, wood = 0xb96a42, honey = 0xffbd75, teal = 0x319b92
  function mesh(geometry,color,x,y,z,parent=scene) {
    const item = new T.Mesh(geometry,new T.MeshStandardMaterial({color}))
    item.position.set(x,y,z)
    parent.add(item)
    return item
  }
  function box(color,x,y,z,w,h,d,r=1) {
    return mesh(new RoundedBoxGeometry(w,h,d,2,r),color,x,y,z)
  }
  function ball(color,x,y,z,w,h,d,parent) {
    const item = mesh(new T.SphereGeometry(1,20,14),color,x,y,z,parent)
    item.scale.set(w,h,d)
    return item
  }
  for (let i=-4;i<=4;i++) box(i%2 ? 0xeab380 : 0xf3c18d,0,-4,i*18,230,8,18)
  box(0x9cd7cf,0,69,-82,230,142,6)
  box(cream,0,6,-78,230,12,4)
  box(cream,-21,86,-77,80,82,6,3)
  box(0x8cdafa,-21,86,-73,70,72,2)
  ball(0xffd05e,-2,106,-71,10,10,1)
  for (const [x,y,r] of [[-47,80,8],[-37,83,11],[-25,79,7]]) ball(cream,x,y,-71,r,r*.65,2)
  box(cream,-21,86,-68,4,77,4)
  box(cream,-21,87,-68,76,4,4)
  box(honey,-21,46,-70,88,5,18)
  for (const x of [-62,20]) {
    box(0xee9171,x,89,-64,13,86,9,4)
    box(0xffb78e,x+5,89,-62,7,86,7,3)
  }
  box(wood,-21,133,-65,113,4,4)
  box(wood,72,70,-75,54,6,17)
  for (let i=0;i<5;i++) {
    const h = [22,27,18,24,21][i]
    box([teal,cream,0xe77665,honey,0x956aba][i],55+i*8,73+h/2,-73,7.7,h,11)
    box(cream,55+i*8,78,-67,7,2,1)
  }
  mesh(new T.CylinderGeometry(15,11,26,32),0xe98462,-88,13,-46)
  for (let i=-2;i<=2;i++) ball(i%2 ? teal : 0x67b66c,-88+i*7,44-Math.abs(i)*5,-46+i*2,7,22,7).rotation.z = -i*.49
  for (const [r,color,y] of [[65,cream,.08],[61,0xd99a75,.14],[58,0xffd49e,.2]]) {
    const rug = mesh(new T.CircleGeometry(r,80),color,-22,y,3)
    rug.rotation.x = -Math.PI/2
    rug.scale.y = .76
  }
  for (const x of [49,84]) for (const z of [-13,23]) box(wood,x,19,z,7,38,7)
  box(honey,67,39,5,52,6,52,3)
  const apple = new T.Group()
  scene.add(apple)
  ball(0xed233d,0,0,0,7,7,7,apple)
  mesh(new T.CylinderGeometry(.7,1,6),0x613528,0,8,0,apple).rotation.z = -.2
  ball(0x52a239,4,9,0,4,1.7,2,apple).rotation.z = .42
  const cup = new T.Group()
  scene.add(cup)
  const mug = mesh(new T.CylinderGeometry(5,4.5,11,24),teal,0,0,0,cup)
  const liquid = mesh(new T.CylinderGeometry(4.6,4.6,.4,24),0x774329,0,5.6,0,cup)
  mesh(new T.TorusGeometry(3,1,8,20),teal,5,0,0,cup)
  cup.visible=false
  const smooth = T.MathUtils.smoothstep
  const half = Math.PI/2
  function sample(t,clock,returning = false,wave = 0,rest = 0,sit = 0,meal = 0,bitten = false,props = null) {
    const approach = T.MathUtils.clamp((t-.4)/2.4,0,1)
    const back = T.MathUtils.clamp((t-4.7)/.7,0,1)
    const lift = smooth(t,3.6,4.2)
    const walk = smooth(t,.35,.62)-smooth(t,2.6,2.9)+smooth(t,4.6,4.83)-smooth(t,5.25,5.5)
    luna.root.position.x = -50+70*approach-20*back
    luna.root.rotation.y = half*(smooth(t,0,.4)-2*smooth(t,4.2,4.7)+smooth(t,5.4,5.9))
    if (returning) {
      luna.root.rotation.y = half*(smooth(t,0,.4)*-1 + 2*smooth(t,2.8,3.25) - smooth(t,5.4,5.9))
    }
    const bite = smooth(meal,0,.3)-smooth(meal,.65,1)
    const drink=props?.action==='drink'
    if (drink) {
      luna.root.position.x+=props.distance*approach
      luna.root.position.z=-21*approach
    } else luna.root.position.z=0
    luna.pose(clock,wave,props?.action==='dance'?1:walk,rest,sit,bite,props?.expression==='angry')
    apple.scale.setScalar(bitten ? 1-.45*smooth(t,2.5,3.6) : 1-.45*smooth(meal,.35,.65))
    const hand = luna.reach(20-3*lift+3*bite,45+9*lift+14*bite,smooth(t,returning ? 3.25 : 2.95,3.6),.55*bite)
    cup.visible=!!props
    if (props) {
      liquid.visible=props.servings>0
      mug.material.color.setHex(props.servings?teal:0x929194)
      cup.position.set(47+props.distance,47.5,-9)
      cup.rotation.z=0
      apple.visible=props.apples>0 || (props.action==='eat' && meal<.72)
      if (drink) {
        apple.position.set(47,49,12)
        if (t>=3.6) {
          hand.getWorldPosition(cup.position)
          cup.position.add(new T.Vector3(0,2.5,7-3*bite).applyQuaternion(luna.root.quaternion))
          cup.rotation.z=-.55*bite
        }
        return
      }
    }
    if (t < 3.6) apple.position.set(47,42+7*apple.scale.x,12)
    else {
      hand.getWorldPosition(apple.position)
      apple.position.add(new T.Vector3(0,4-7*(1-apple.scale.x),7-3*bite).applyQuaternion(luna.root.quaternion))
    }
  }
  return {apple,sample}
}
