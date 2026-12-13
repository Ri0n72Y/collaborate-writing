import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createBattle, step, arena, inSwing } from '../src/plugins/combat/model.ts'
const idle = { x: 0, y: 0 }
const dt = 1/60
const point = (origin, angle, radius) => ({ x: origin.x + Math.cos(angle)*radius, y: origin.y + Math.sin(angle)*radius })
test('initial stability is inherited and both weapons start with the same fixture', () => {
  assert.equal(createBattle('A', 64).stability, 64)
  assert.equal(createBattle('B', 100).enemies.length, 6)
  assert.throws(() => createBattle('A', 0))
})
test('diagonal input is normalized and bounds constrain movement', () => {
  const b = createBattle('A', 100)
  const start = { ...b.player }
  step(b, { x: 1, y: 1 }, dt)
  assert.ok(Math.abs(Math.hypot(b.player.x-start.x,b.player.y-start.y)-3.5) < 1e-6)
  b.player.x = arena.playerRadius
  step(b, { x: -1, y: 0 }, dt)
  assert.equal(b.player.x, arena.playerRadius)
})
test('sector includes both 22.5 degree edges and excludes just beyond and out of range', () => {
  for (const angle of [0, Math.PI/2, Math.PI, -Math.PI*.95]) {
    const origin = {x: 120, y: 100}
    for (const sign of [-1, 1]) {
      assert.equal(inSwing(origin,angle,point(origin,angle+sign*Math.PI/8,arena.meleeRange)),true)
      assert.equal(inSwing(origin,angle,point(origin,angle+sign*(Math.PI/8+.001),50)),false)
    }
    assert.equal(inSwing(origin,angle,point(origin,angle,arena.meleeRange+.001)),false)
    assert.equal(inSwing(origin,angle,point(origin,angle+Math.PI,50)),false)
  }
})
test('mouse-directed auto slash hits only enemies in the sector and snapshots its origin and direction', () => {
  const b = createBattle('A',100)
  b.enemies = [0,.2,.5,Math.PI].map((angle,id)=>({...point(b.player,angle,65),id,hp:2}))
  step(b,idle,dt)
  assert.equal(b.swing,null)
  assert.equal(b.enemies.length,4)
  const origin = {...b.player}
  step(b,idle,dt,point(origin,0,100))
  assert.deepEqual(b.enemies.map(e=>e.id),[2,3])
  assert.deepEqual(b.swing.origin,origin)
  assert.equal(b.swing.angle,0)
  step(b,{x:0,y:1},dt,point(origin,Math.PI/2,100))
  assert.equal(b.aimAngle,Math.PI/2)
  assert.equal(b.swing.angle,0)
  assert.deepEqual(b.swing.origin,origin)
  assert.equal(b.bullets.length,0)
})
test('one projectile targets the closest enemy regardless of mouse direction', () => {
  const b = createBattle('B',100)
  b.enemies = [{id:0,hp:2,x:600,y:210},{id:1,hp:2,x:360,y:300}]
  step(b,idle,dt,{x:0,y:0})
  assert.equal(b.bullets.length,1)
  assert.equal(b.bullets[0].vx,0)
  assert.equal(b.bullets[0].vy,440)
  assert.deepEqual(b.enemies.map(e=>e.hp),[2,2])
  b.cooldown=100
  for(let i=0;i<20;i++) step(b,idle,dt)
  assert.deepEqual(b.enemies.map(e=>e.hp),[2,1])
  assert.equal(b.bullets.length,0)
})
test('ranged projectiles can clear the actual encounter', () => {
  const b = createBattle('B',100)
  for(let i=0;i<1800&&!b.outcome;i++) step(b,idle,dt)
  assert.equal(b.outcome,'victory')
})
test('contact damage has invulnerability and defeat freezes simulation', () => {
  const b = createBattle('A', 24)
  b.cooldown = 100
  b.enemies = [{ id: 1, hp: 99, ...b.player }, { id: 2, hp: 99, ...b.player }]
  step(b, idle, dt)
  assert.equal(b.stability, 12)
  step(b, idle, dt)
  assert.equal(b.stability, 12)
  for(let i=0;i<60 && !b.outcome;i++) step(b, idle, dt)
  assert.equal(b.outcome, 'defeat')
  const snapshot = JSON.stringify(b)
  step(b, {x:1,y:1},dt)
  assert.equal(JSON.stringify(b),snapshot)
})
