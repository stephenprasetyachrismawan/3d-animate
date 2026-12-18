import { readdirSync } from 'node:fs'
import luna from '../../characters/luna/manifest.json' with { type: 'json' }
import model from '../../characters/luna/model.json' with { type: 'json' }
import { createWorld, validatePackage } from '../../packages/core/world.mts'

const folder = new URL('../../characters/luna/', import.meta.url)
const files = readdirSync(folder, { withFileTypes: true }).filter(file => file.isFile())
validatePackage(luna, new Set(files.map(file => file.name)))
const proportions = [model.head, model.torso, model.legs]
if (!proportions.every(value => Number.isFinite(value) && value > 0) ||
    proportions.reduce((sum, value) => sum + value) !== 100) throw new Error('Invalid proportions')

const world = createWorld(42)
world.spawn('luna-1', luna, [1, 0, 0])
world.start()
for (let i = 0; i < 60; i++) world.step()
world.pause()
console.dir(world.snapshot(), { depth: null })
