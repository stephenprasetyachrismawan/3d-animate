type Manifest = { id: string, version: string, rig: string, assets: string[] }

export function validatePackage(data: unknown, files: ReadonlySet<string>): asserts data is Manifest {
  const manifest = data as Partial<Manifest>
  if (!manifest || typeof manifest.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(manifest.id))
    throw new Error('Invalid character id')
  if (manifest.version !== '1.0.0') throw new Error('Unsupported package version')
  if (manifest.rig !== 'humanoid-chibi-v1') throw new Error('Unsupported rig')
  if (!Array.isArray(manifest.assets) || !manifest.assets.includes('model.json'))
    throw new Error('Missing model.json reference')
  for (const asset of manifest.assets) {
    if (typeof asset !== 'string' || !files.has(asset)) throw new Error('Unknown asset')
  }
}

type Vector = [number, number, number]
type Entity = { character: Manifest, position: Vector, velocity?: Vector }

export function createWorld(seed: number) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Invalid seed')
  const entities = new Map<string, Entity>()
  const events = new EventTarget()
  let tick = 0
  let running = false
  let random = seed

  function snapshot() {
    return { tick, entities: structuredClone(entities) }
  }

  return {
    events,
    snapshot,
    spawn(id: string, character: Manifest, velocity?: Vector) {
      if (!id || entities.has(id)) throw new Error('Invalid or duplicate instance id')
      if (velocity && (velocity.length !== 3 || !velocity.every(Number.isFinite)))
        throw new Error('Invalid velocity')
      // Seed controls the starting lane independently of wall time.
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0
      entities.set(id, {
        character: structuredClone(character), velocity: structuredClone(velocity),
        position: [0, 0, random / 2 ** 32],
      })
    },
    start() { running = true },
    pause() { running = false },
    step() {
      if (!running) return
      for (const { position, velocity } of entities.values()) {
        if (!velocity) continue
        for (let axis = 0; axis < 3; axis++) position[axis] += velocity[axis] / 60
      }
      tick++
      events.dispatchEvent(new CustomEvent('tick', { detail: tick }))
    },
  }
}
