import test from 'node:test'
import assert from 'node:assert/strict'
import luna from '../characters/luna/manifest.json' with { type: 'json' }
import { createWorld, validatePackage } from '../packages/core/world.mts'

test('package schema, version, rig and asset references', () => {
  const files = new Set(['model.json'])
  validatePackage(luna, files)
  for (const patch of [{ id: '' }, { version: '2.0.0' }, { rig: 'unknown' }, { assets: [] }])
    assert.throws(() => validatePackage({ ...luna, ...patch }, files))
  assert.throws(() => validatePackage(luna, new Set()))
})

test('seeded replay', () => {
  function run(seed: number) {
    const world = createWorld(seed)
    world.spawn('a', luna)
    return world.snapshot()
  }
  assert.deepEqual(run(42), run(42))
  assert.notDeepEqual(run(42), run(43))
  assert.throws(() => run(-1))
})

test('fixed steps, events, pause and independent instances', () => {
  const world = createWorld(42)
  world.spawn('a', luna, [1, 0, -2])
  world.spawn('b', luna)
  assert.throws(() => world.spawn('b', luna))
  const before = world.snapshot()
  const ticks: number[] = []
  world.events.addEventListener('tick', event => ticks.push((event as CustomEvent).detail))
  world.step()
  world.start()
  for (let i = 0; i < 60; i++) world.step()
  world.pause()
  world.step()
  const after = world.snapshot()
  assert.equal(after.tick, 60)
  assert.deepEqual(ticks, Array.from({ length: 60 }, (_, i) => i + 1))
  const [x, y, z] = after.entities.get('a')!.position
  assert.ok(Math.abs(x - 1) < 1e-12 && y === 0)
  assert.ok(Math.abs(z - before.entities.get('a')!.position[2] + 2) < 1e-12)
  assert.deepEqual(after.entities.get('b'), before.entities.get('b'))
  after.entities.clear()
  assert.equal(world.snapshot().entities.size, 2)
})
