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

test('split emits three fan trajectories for both characters, melee gains sword waves', () => {
  for (const explorer of ['A', 'B']) {
    const b = createBattle(explorer, 100, ['split'])
    b.enemies = [{ id: 1, hp: 50, x: 510, y: 210 }]
    step(b, idle, 1/60)
    assert.equal(b.bullets.length, 3)
    assert.deepEqual(b.bullets.map(p => Math.round(Math.atan2(p.vy,p.vx)*180/Math.PI)), [-20,0,20])
    assert.ok(b.bullets.every(p => p.kind === (explorer === 'A' ? 'wave' : 'shot')))
  }
})
test('piercing projectile hits three distinct enemies once, unlike a normal projectile', () => {
  for (const build of [[], ['pierce']]) {
    const b = createBattle('B', 100, build)
    b.enemies = [440,470,500].map((x,id) => ({x,y:210,id,hp:3}))
    step(b, idle, 1/60)
    b.cooldown = 100
    for(let i=0;i<35;i++) step(b,idle,1/60)
    assert.deepEqual(b.enemies.map(e=>e.hp), build.length ? [2,2,2] : [2,3,3])
    assert.equal(b.bullets.length,0)
  }
})
test('combined upgrades preserve all three piercing trajectories, independent of choice order', () => {
  for (const explorer of ['A','B']) for (const build of [['split','pierce'],['pierce','split']]) {
    const b = createBattle(explorer,100,build)
    b.enemies = [{id:0,x:510,y:210,hp:50}]
    step(b,idle,1/60)
    assert.equal(b.bullets.length,3)
    assert.ok(b.bullets.every(p=>p.piercing))
  }
})
test('a sword wave does not consume the base melee cooldown', () => {
  const b = createBattle('A',100,['split'])
  b.enemies = [{id:0,x:510,y:210,hp:50}]
  step(b,idle,1/60)
  assert.equal(b.cooldown,0)
  b.enemies[0].x = 410
  step(b,idle,1/60)
  assert.equal(b.enemies[0].hp,48)
  assert.ok(b.swing>0)
})
test('second encounter demonstrates the combination in actual simulation', () => {
  const run = build => {
    const b = createBattle('B',88,build,'D2')
    for(let i=0;i<1800&&!b.outcome;i++) step(b,idle,1/60)
    return b
  }
  const base = run([]), combo = run(['split','pierce'])
  assert.equal(base.outcome,'defeat')
  assert.equal(combo.outcome,'victory')
  assert.ok(combo.stability>0)
})
