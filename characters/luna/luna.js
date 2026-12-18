import * as T from 'three'
import model from './model.json' with { type: 'json' }

const sphere = new T.SphereGeometry(1, 24, 16)
const hair = 0x392955, skin = 0xffc39e, mint = 0x48cabb, ink = 0x231933
const gold = 0xffb638, white = 0xfffaf0, plum = 0x57417e

function joint(parent, x, y, z) {
  const node = new T.Group()
  parent.add(node)
  node.position.set(x,y,z)
  return node
}

function oval(parent, color, x,y,z, w,h,d) {
  const mesh = new T.Mesh(sphere, new T.MeshStandardMaterial({color}))
  mesh.position.set(x,y,z)
  mesh.scale.set(w,h,d)
  parent.add(mesh)
  return mesh
}

export function createLuna() {
  const root = new T.Group()
  const pelvis = joint(root,0,model.legs,0)
  const body = joint(pelvis,0,0,0)
  oval(body,skin,0,30,0,6,6,6)
  const head = joint(body,0,model.torso + model.head/2,0)
  head.scale.setScalar(model.head/35)
  oval(head,hair,0,0,-2,21,18,18)
  oval(head,skin,0,-2,2,19,15.5,16)
  oval(body,plum,0,1,0,12,7,9)
  oval(body,mint,0,14,0,14,16,10)
  oval(body,0x299f99,0,25,-3,16,6,12)
  oval(body,white,0,25,3,12,4,8)
  oval(body,gold,0,21,10,2,2,1)
  oval(body,0x299f99,0,9,8,8,4,2)
  const smile = new T.Mesh(new T.TorusGeometry(2,.45,10,32,Math.PI), new T.MeshStandardMaterial({color:ink}))
  smile.position.set(0,-7,17.1)
  smile.rotation.z = Math.PI
  head.add(smile)

  const sides = [-1,1].map(s => {
    oval(head,hair,s*17,10,-6,9,9,9)
    oval(head,gold,s*16,10,0,6,5,3)
    oval(head,hair,s*17,1,6,4,12,6)
    oval(head,hair,s*9,10,11,12,6,6).rotation.z = -s*.52
    const eye = joint(head,s*7,-3,16.7)
    eye.rotation.y = s*.32
    oval(eye,ink,0,0,0,2.25,3.6,1)
    oval(eye,white,-.55,1.3,.85,.7,.8,.3)
    const brow = oval(head,hair,s*7,2,16.6,2.6,.52,.65)
    brow.rotation.y = s*.34
    oval(head,0xff8883,s*11,-7,13.8,2.7,1.2,.8).rotation.y = s*.6
    const arm = joint(body,s*12,22,0)
    oval(arm,mint,0,-6,0,5,9,5)
    const elbow = joint(arm,0,-12,0)
    oval(elbow,mint,0,-4,0,4.8,7,5)
    oval(elbow,white,0,-9,0,5,2.5,5)
    oval(elbow,skin,0,-13,0,4,5,4)
    oval(elbow,skin,-s*3,-12,2,2,3,2)
    const hip = joint(pelvis,s*6,0,0)
    oval(hip,plum,0,-8,0,5.8,11,6)
    const knee = joint(hip,0,-15,0)
    oval(knee,plum,0,-6,0,5,9,5)
    oval(knee,white,0,-10,0,5.2,3,5.2)
    const ankle = joint(knee,0,-15,0)
    ankle.name = s === 1 ? 'leftAnkle' : 'rightAnkle'
    oval(ankle,gold,0,0,2,6,5,9)
    oval(ankle,white,0,-3,2,6.2,2,9.2)
    const grip = joint(elbow,0,-13,0)
    return {s,eye,brow,arm,elbow,hip,knee,ankle,grip}
  })
  function pose(t, wave = 0, walk = 0, rest = 0, sit = 0, bite = 0, angry = false) {
    const phase = 5*t
    const swing = Math.sin(phase)*walk
    pelvis.position.y = model.legs - .35 - 1.45*swing*swing
    pelvis.position.y = T.MathUtils.lerp(pelvis.position.y,8,sit)
    body.position.y = .45*Math.sin(t*3)
    body.rotation.y = -.12*swing
    head.rotation.x = rest*(.18+.21*sit+.04*Math.sin(t*2))+.08*bite
    head.rotation.z = .04*Math.sin(t*2) - .12*wave
    head.rotation.y = -.6*body.rotation.y
    smile.rotation.z = angry ? 0 : Math.PI
    smile.scale.set(1+.42*wave,1+.22*wave,1)
    for (const {s,eye,brow,arm,elbow,hip,knee,ankle} of sides) {
      const lift = Math.max(0,s*Math.cos(phase))**2*walk
      const blink = T.MathUtils.smoothstep(Math.abs(t%3.6-3),0,.14)
      eye.scale.y = (.08+.92*blink*(1-rest))*(1-.24*wave)
      brow.position.y = 2+wave
      brow.rotation.z = s*(angry?.46:.08+.18*wave)
      // Two equal 15-unit links reach the ankle while the sole stays level.
      const down = pelvis.position.y - 5 - 5*lift
      const forward = 9*s*swing + 28*sit
      const bend = Math.acos(Math.min(1,Math.hypot(down,forward)/30))
      hip.rotation.x = -Math.atan2(forward,down)-bend
      knee.rotation.x = 2*bend
      ankle.rotation.x = -hip.rotation.x-knee.rotation.x - 1.1*sit
      const raised = s === 1 ? wave : 0
      arm.rotation.y = 0
      arm.rotation.x = .47*s*swing - .15*raised - .87*sit
      arm.rotation.z = s*.27 + 1.28*raised
      elbow.rotation.x = -.12*(1-raised)
      elbow.rotation.z = raised*(1.35+.4*Math.sin(7*t))
    }
  }
  // Solve the shoulder and elbow in the arm's vertical plane after posing.
  function reach(forward, height, weight, inward = 0) {
    const {arm,elbow,grip} = sides[0]
    const down = pelvis.position.y + body.position.y + arm.position.y - height
    const bend = Math.acos(T.MathUtils.clamp((down**2 + forward**2 - 12**2 - 13**2)/(2*12*13),-1,1))
    const shoulder = Math.atan2(13*Math.sin(bend),12+13*Math.cos(bend)) - Math.atan2(forward,down)
    arm.rotation.order = "YXZ"
    arm.rotation.y = inward
    arm.rotation.z *= 1-weight
    arm.rotation.x = T.MathUtils.lerp(arm.rotation.x,shoulder,weight)
    elbow.rotation.x = T.MathUtils.lerp(elbow.rotation.x,-bend,weight)
    return grip
  }
  return {root,pose,reach}
}
