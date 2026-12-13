import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createBattle, step, arena } from '../src/plugins/combat/model.ts'
const idle = { x: 0, y: 0 }
test('initial stability is inherited and both weapons start with six enemies', () => {
  assert.equal(createBattle('A', 64).stability, 64)
  assert.equal(createBattle('B', 100).enemies.length, 6)
  assert.throws(() => createBattle('A', 0))
})
test('diagonal input is normalized and bounds constrain movement', () => {
  const b = createBattle('A', 100)
  const start = { ...b.player }
  step(b, { x: 1, y: 1 }, 1/60)
  assert.ok(Math.abs(Math.hypot(b.player.x-start.x,b.player.y-start.y)-3.5) < 1e-6)
  b.player.x = arena.playerRadius
  step(b, { x: -1, y: 0 }, 1/60)
  assert.equal(b.player.x, arena.playerRadius)
})
test('melee hits multiple nearby targets and clears the encounter', () => {
  const b = createBattle('A', 100)
  b.enemies = [{ id: 1, hp: 2, x: 390, y: 210 }, { id: 2, hp: 2, x: 360, y: 250 }]
  step(b, idle, 1/60)
  assert.equal(b.enemies.length, 0)
  assert.equal(b.outcome, 'victory')
  assert.equal(b.stability, 100)
})
test('ranged bullets travel and damage actual targets', () => {
  const b = createBattle('B', 100)
  b.enemies = [{ id: 1, hp: 2, x: 520, y: 210 }]
  step(b, idle, 1/60)
  assert.equal(b.bullets.length, 1)
  assert.equal(b.enemies[0].hp, 2)
  for(let i=0;i<180 && !b.outcome;i++) step(b,idle,1/60)
  assert.equal(b.outcome, 'victory')
})
test('contact damage has invulnerability and defeat freezes simulation', () => {
  const b = createBattle('A', 24)
  b.cooldown = 100
  b.enemies = [{ id: 1, hp: 99, ...b.player }, { id: 2, hp: 99, ...b.player }]
  step(b, idle, 1/60)
  assert.equal(b.stability, 12)
  step(b, idle, 1/60)
  assert.equal(b.stability, 12)
  for(let i=0;i<60 && !b.outcome;i++) step(b,idle,1/60)
  assert.equal(b.outcome, 'defeat')
  const snapshot = JSON.stringify(b)
  step(b, {x:1,y:1},1/60)
  assert.equal(JSON.stringify(b),snapshot)
})
