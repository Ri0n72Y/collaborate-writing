import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Expedition, prices, signalRules} from '../src/game/expedition.ts'
import {Battle} from '../src/game/battle.ts'
import {Actor, Position} from '../src/game/node.ts'
import {art} from '../src/game/art.ts'

test('following a patrol is safe, swapping tiles intercepts it on its old tile',()=>{
  for (const [x,contact] of [[1,false],[3,true]]) {
    const run=new Expedition('A')
    run.pawn.position=new Position({x,y:2})
    run.move(2-x,0)
    assert.equal(run.room,contact?'mob':null)
    assert.equal(run.monster.position.x,contact?2:3)
    assert.equal(run.pawn.position.x,2)
  }
})

test('a mortar hits the landing area even after the original target moves away',()=>{
  const run=new Expedition('B')
  run.branch=1
  run.xp=550
  const battle=new Battle(run)
  const enemy=x=>new Actor(new Position({x,y:0}),art.mob,15,1000)
  const target=enemy(300), nearby=enemy(400)
  battle.enemies=[target,nearby]
  battle.weapon.update(1/60,battle)
  assert.equal([...battle.weapon.sprites()].length,9)
  target.position.x=-300
  for(let i=0;i<24;i++) battle.weapon.update(1/60,battle)
  assert.equal(nearby.health.hp,1000-9*13)
  assert.equal(target.health.hp,1000)
})

test('clearing the room allows pickups before banking only leftover experience',()=>{
  const run=new Expedition('B')
  run.room='mob'
  run.xp=550
  run.branch=0
  const battle=new Battle(run)
  const tick=()=>battle.update(1/60,{x:0,y:0})
  for(let i=0;i<1800 && battle.gathering===undefined;i++) tick()
  assert.ok(battle.gathering>4.9)
  battle.pickups.drop(new Position({x:350,y:0}),5)
  battle.pickups.drop(battle.player.position,3)
  const xp=battle.pickups.xp
  for(let i=0;i<290;i++) tick()
  assert.ok(battle.pickups.xp>=xp+3)
  assert.equal(battle.result,undefined)
  const remaining=battle.pickups.uncollected
  for(let i=0;i<50;i++) tick()
  assert.ok(remaining>=5)
  assert.equal(battle.result.reserve,remaining)
  assert.equal(battle.result.xp,battle.pickups.xp)
})

test('the third greatsword attack replaces the normal sweep with a single spin',()=>{
  const run=new Expedition('A')
  run.branch=0
  run.xp=550
  const battle=new Battle(run)
  const enemy=x=>new Actor(new Position({x,y:0}),art.mob,15,1000)
  const front=enemy(120), behind=enemy(-150)
  battle.enemies=[front,behind]
  for(let i=0;i<210;i++) battle.weapon.update(1/60,battle)
  assert.equal(front.health.hp,1000-3*80)
  assert.equal(behind.health.hp,1000-80)
})

test('a lethal hit shows full attack damage but removes only the remaining HP',()=>{
  const run=new Expedition('A')
  run.room='boss'
  const battle=new Battle(run)
  const target=new Actor(battle.player.position.offset(0,100),art.mob,15,3)
  battle.enemies.push(target)
  for(let i=0;i<16;i++) battle.update(1/60,{x:0,y:0})
  assert.equal(target.health.hp,0)
  assert.equal(battle.damage[0].amount,20)
})

test('only the final wave allows a voluntary exit after twenty seconds',()=>{
  const run=new Expedition('A')
  run.room='mob'
  run.cleared=4
  const battle=new Battle(run)
  battle.player.health.invulnerable=100
  // Keep combat active even when the player can clear the whole wave early.
  battle.enemies.push(new Actor(new Position({x:100,y:0}),art.guard,15,100000))
  const step=()=>battle.update(1/60,{x:0,y:0})
  assert.equal(battle.waves.count,4)
  while(battle.waves.index<3 && battle.time<32) step()
  assert.equal(battle.survivalLeft,20)
  for(let i=0;i<1199;i++) step()
  battle.leave()
  assert.equal(battle.gathering,undefined)
  step()
  assert.equal(battle.survivalLeft,0)
  battle.leave()
  for(let i=0;i<40;i++) step()
  assert.ok(battle.result.won)
  assert.equal(new Battle(Object.assign(run,{room:'boss'})).survivalLeft,undefined)
})

test('only new tiles consume signal and a shop refill respects this run’s cap',()=>{
  const run=new Expedition('A')
  run.move(-1,0)
  run.move(1,0)
  run.move(-1,0)
  run.move(1,0)
  assert.equal(run.signal,signalRules.initial-signalRules.cost)
  assert.equal(run.signalCap,signalRules.initial-signalRules.wear)
  run.signal=0
  for(let i=0;i<4;i++) run.move(1,0)
  assert.equal(run.signal,0)
  assert.equal(run.room,'shop')
  run.buy('signal')
  assert.equal(run.signal,0)
  run.gold=2*prices.signal
  run.signal=run.signalCap-1
  run.buy('signal')
  run.buy('signal')
  assert.equal(run.signal,run.signalCap)
  assert.equal(run.gold,prices.signal)
  assert.equal(new Expedition('B').signal,signalRules.initial)
})
