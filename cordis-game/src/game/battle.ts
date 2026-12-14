import { Actor, GameNode, Position, type Point } from './node.ts'
import { Boss } from './boss.ts'
import { Pickups } from './pickups.ts'
import { Waves, xpValue, limits } from './waves.ts'
import { Weapon, tau, type Fx } from './weapon.ts'
import type { Expedition, Result } from './expedition.ts'
import { art } from './art.ts'

export const arenaRadius = 1008
const center = new Position({x:0,y:0})
export class Battle {
  player: Actor
  enemies: Actor[] = []
  boss?: Boss
  pickups: Pickups
  weapon: Weapon
  waves: Waves
  time = 0
  aim = -Math.PI/2
  result?: Result
  effects: GameNode[] = []
  constructor(run: Expedition) {
    this.player = new Actor({x:0,y:run.room==='boss'?155:0},art[run.hero],15,run.hearts)
    if (run.room === 'boss') {
      this.boss = new Boss(run.level)
      this.enemies.push(this.boss)
    }
    this.pickups = new Pickups(run.reserve)
    this.weapon = new Weapon(run)
    this.waves = new Waves(this.boss ? 1 : run.difficulty)
  }
  fx: Fx = (at,sprite,size,angle=0) => {
    const fx = new GameNode(at,{...sprite,size})
    fx.rotation = angle
    this.effects.push(fx)
  }
  private spawn = (hp:number,shield:number) => {
    const p = this.boss ? new Position({x:Math.random()*860-430,y:-275}) :
      center.offset(Math.random()*tau,arenaRadius+20)
    this.enemies.push(new Actor(p,shield ? art.guard : art.mob,15,hp,shield))
  }
  update(dt: number, move: Point) {
    if (this.result) return
    this.time += dt
    const player = this.player, p = player.position
    player.health.invulnerable = Math.max(0,player.health.invulnerable-dt)
    player.opacity = player.health.invulnerable>0 ? .5 : 1
    if (move.x || move.y) p.move(Math.atan2(move.y,move.x),260*dt)
    if (this.boss) {
      p.x=Math.max(-455,Math.min(455,p.x))
      p.y=Math.max(-275,Math.min(275,p.y))
      this.boss.update(this.time,dt,player,n=>{
        for (let i=0;i<n && this.enemies.length<limits.active;i++) this.spawn(10,0)
      })
    } else {
      const excess=p.distance(center)-arenaRadius+player.radius
      if (excess>0) p.move(p.angle(center),excess)
      if (this.waves.update(this.time,this.enemies.length,this.spawn)) return this.end(true)
    }
    this.effects=this.effects.filter(fx=>(fx.opacity-=dt*5)>0)
    const speed=260*Math.min(1,.45+.04*(this.waves.difficulty-1))
    for (const e of this.enemies) {
      const dist=e.position.distance(p)
      if (e!==this.boss) e.position.move(e.position.angle(p),Math.min(dist,speed*dt))
      if (dist<=e.radius+player.radius && e.position.distance(center)<=arenaRadius)
        player.health.hit(this.boss || this.waves.difficulty>=10 ? 2 : 1,.5)
    }
    if (!player.health.alive) return this.end(false)
    this.weapon.update(dt,this)
    this.enemies=this.enemies.filter(e=>{
      if (!e.health.shield && e!==this.boss) e.sprite = art.mob
      if (e.health.alive) return true
      if (e!==this.boss) this.pickups.drop(e.position,xpValue(this.waves.difficulty))
      return false
    })
    this.pickups.update(dt,p)
    if (this.boss && !this.boss.health.alive) this.end(true)
  }
  private end(won:boolean) {
    const loot=this.pickups
    loot.settle()
    this.result={won,hearts:this.player.health.hp,xp:loot.xp,gold:loot.gold,reserve:loot.reserve}
  }
  *nodes() {
    for (const cell of this.pickups.ground.values()) yield* cell
    yield* this.pickups.flying
    yield* this.enemies
    yield* this.weapon.sprites()
    yield* this.effects
    yield this.player
    if (this.boss) yield* this.boss.bullets
  }
}
