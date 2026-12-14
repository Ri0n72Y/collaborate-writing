import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Blade } from '../src/game/projectile.ts'
import { Actor, Position } from '../src/game/node.ts'
import { art } from '../src/game/art.ts'
import { spinDuration } from '../src/game/profile.ts'

test('a longer spin hits once per revolution, including targets at the wrap boundary', () => {
  const origin = new Position({ x: 0, y: 0 })
  const circle = 2 * Math.PI
  for (const multiplier of [1, 2, 3]) {
    const enemies = Array.from({ length: 36 }, (_, i) =>
      new Actor(origin.offset(i * circle / 36, 170), art.mob, 15, 1000))
    const blade = new Blade(origin, Math.PI, 200, circle / spinDuration, spinDuration, multiplier, 80)
    for (let frame = 0; frame < 130 && !blade.expired; frame++) blade.advance(1 / 60, enemies)
    assert.ok(blade.expired)
    for (const enemy of enemies) assert.equal(enemy.health.hp, 1000 - 80 * multiplier)
  }
})

test('the extended sweep is centred and its fading pose cannot hit', () => {
  const p = new Position({x:0,y:0})
  const blade = new Blade(p, 0, 128, Math.PI*2/3, .5, 2, 20)
  const target = new Actor(p.offset(0,90),art.mob,15,100)
  blade.advance(.5,[target])
  assert.ok(Math.abs(blade.rotation)<1e-8)
  assert.equal(target.health.hp,80)
  blade.advance(.5,[target])
  const late = new Actor(p.offset(blade.rotation,90),art.mob,15,100)
  blade.advance(.25,[late])
  assert.equal(blade.opacity,.5)
  assert.equal(late.health.hp,100)
  blade.advance(.25,[late])
  assert.ok(blade.expired)
})
