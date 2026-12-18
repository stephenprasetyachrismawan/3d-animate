import test from 'node:test'
import assert from 'node:assert/strict'
import { createLuna } from '../characters/luna/luna.js'

test('poses are finite, distinct and reversible', () => {
  const luna = createLuna()
  function matrices(mode) {
    luna.pose(1, Number(mode === 1), Number(mode === 2))
    luna.root.updateMatrixWorld()
    const values = []
    luna.root.traverse(node => values.push(...node.matrixWorld.elements))
    assert.ok(values.every(Number.isFinite))
    return values
  }
  const idle = matrices(0)
  assert.notDeepEqual(idle, matrices(1))
  assert.notDeepEqual(idle, matrices(2))
  assert.deepEqual(idle, matrices(0))
})

test('feet stay level with one planted sole through a full step and transitions', () => {
  const luna = createLuna()
  const ankles = ['leftAnkle','rightAnkle'].map(name => luna.root.getObjectByName(name))
  for (const walk of [0,.25,.5,.75,1]) {
    for (let i = 0; i < 120; i++) {
      luna.pose(i*Math.PI/300, 1-walk, walk)
      luna.root.updateMatrixWorld()
      const heights = ankles.map(ankle => {
        const m = ankle.matrixWorld.elements
        assert.ok(Math.abs(m[5]-1) < 1e-8)
        return m[13]-5
      })
      assert.ok(Math.abs(Math.min(...heights)) < 1e-8)
      if (i === 0) assert.ok(Math.abs(heights[0]-5*walk) < 1e-8)
    }
  }
})

import { Scene, Vector3 } from 'three'
import { createRoom } from '../apps/character-lab/room.js'

test('apple meets the hand without snapping and returns to the table', () => {
  const scene = new Scene()
  const luna = createLuna()
  scene.add(luna.root)
  const room = createRoom(scene,luna)
  const table = new Vector3(47,49,12)
  for (const returning of [false,true]) {
    for (let frame=0; frame<=360; frame++) {
      const t = (returning ? 360-frame : frame)/60
      room.sample(t,frame/60,returning)
      if (t <= 3.6) assert.ok(room.apple.position.distanceTo(table) < 1e-6)
      if (t === 6) assert.ok(room.apple.position.distanceTo(new Vector3(-12,58,24)) < 1e-6)
    }
  }
  assert.equal(luna.root.position.x,-50)
})

import { createBehavior } from '../apps/character-lab/behavior.js'

test('autonomy balances needs and only transfers the apple from valid positions', () => {
  const luna = createBehavior()
  luna.step(1)
  assert.equal(luna.activity,'idle')
  luna.toggle()
  const seen = new Set()
  for (let i=0; i<7200; i++) {
    const before = luna.progress
    luna.step(1/60)
    if (luna.activity === 'take') assert.ok(luna.progress > before)
    if (luna.activity === 'return') assert.ok(luna.progress < before)
    seen.add(luna.activity)
  }
  for (const name of ['idle','wave','take','return','sit','eat','sleep']) assert.ok(seen.has(name),name)
})

test('manual command interrupts a greeting and disabling autonomy finishes a transfer', () => {
  const luna = createBehavior()
  luna.toggle()
  luna.step(.1)
  assert.equal(luna.activity,'wave')
  luna.manual()
  assert.equal(luna.automatic,false)
  luna.step(1)
  luna.step(0)
  assert.equal(luna.progress,1)
  luna.toggle()
  luna.toggle()
  for (let i=0; i<30; i++) luna.step(1)
  assert.equal(luna.progress,6)
  assert.equal(luna.activity,'idle')
  luna.manual()
  for (let i=0; i<6; i++) luna.step(1)
  assert.equal(luna.progress,0)
  assert.throws(() => luna.step(NaN))
})

test('a meal requires an apple and applies once, including after reload', () => {
  const luna = createBehavior()
  luna.manual('eat')
  assert.equal(luna.manual('sleep'),false)
  for (let i=0;i<6;i++) luna.step(1)
  assert.equal(luna.activity,'eat')
  const before = luna.snapshot().needs.hunger
  for (let i=0;i<4;i++) luna.step(1)
  assert.ok(luna.snapshot().needs.hunger < before)
  const resumed = createBehavior(JSON.parse(JSON.stringify(luna.snapshot())))
  assert.deepEqual(resumed.snapshot(),luna.snapshot())
  assert.equal(resumed.manual('eat'),false)
  resumed.manual('sleep')
  assert.equal(resumed.activity,'return')
  for (let i=0;i<6;i++) resumed.step(1)
  assert.equal(resumed.activity,'sleep')
  const energy = resumed.snapshot().needs.energy
  resumed.step(1)
  assert.ok(resumed.snapshot().needs.energy > energy)
  assert.equal(resumed.bitten,false)
  assert.equal(resumed.progress,0)
})

test('invalid saves are ignored and transfers restore to a safe endpoint', () => {
  const luna = createBehavior()
  const corrupt = luna.snapshot()
  corrupt.needs.social = 101
  assert.deepEqual(createBehavior(corrupt).snapshot(),luna.snapshot())
  luna.manual()
  luna.step(1)
  assert.equal(createBehavior(luna.snapshot()).progress,0)
  for (let i=0;i<5;i++) luna.step(1)
  luna.manual()
  luna.step(1)
  assert.equal(createBehavior(luna.snapshot()).progress,6)
})

test('1000 interruptions release the action after completion', () => {
  const luna = createBehavior()
  for (let i=0;i<1000;i++) {
    assert.ok(luna.manual(['sit','sleep','wave'][i%3]))
    if (luna.busy()) {
      assert.equal(luna.manual(),false)
      for (let j=0;j<6;j++) luna.step(1)
    }
    luna.step(.25)
    assert.ok(luna.manual())
    luna.toggle()
    luna.toggle()
    for (let j=0;j<12;j++) luna.step(1)
    assert.equal(luna.busy(),false)
    assert.equal(luna.automatic,false)
    assert.equal(luna.activity,'idle')
  }
})

test('rest is selected when needs are low and energy is moderate', () => {
  const saved = createBehavior().snapshot()
  Object.assign(saved.needs,{energy:60, social:0, curiosity:0, hunger:0})
  const luna = createBehavior(saved)
  luna.toggle()
  luna.step(.5)
  assert.equal(luna.activity,'rest')
  assert.ok(luna.snapshot().needs.energy > 60)
})
