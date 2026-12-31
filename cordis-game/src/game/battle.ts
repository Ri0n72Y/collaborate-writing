import balance from '../../balance/index.ts'
import { Actor, GameNode, immunitySeconds, Position, type Point } from './node.ts'
import { Boss } from './boss.ts'
import { Pickups } from './pickups.ts'
import { Waves, xpValue, limits } from './waves.ts'
import { Weapon, tau, type Loadout, type Fx } from './weapon.ts'
import type { Expedition, Result } from './expedition.ts'
import { art } from './art.ts'

const { player: hero, waves: mob, boss: chief } = balance

export const arenaRadius = hero.arena
export const moveSpeed = hero.speed
const center = new Position({x:0,y:0})
export interface EncounterOptions {
  loadout?: readonly Loadout[]
  waveCount?: number
  startWave?: number
  healthScale?: number
}

export class Battle {
  player: Actor
  enemies: Actor[] = []
  boss?: Boss
  pickups: Pickups
  readonly weapons: readonly Weapon[]
  get weapon() { return this.weapons[0] }
  private readonly healthScale: number
  waves: Waves
  time = 0
  gathering?: number
  recovery = 0
  get survivalLeft() {
    if (this.boss || this.gathering!==undefined || this.waves.index!==this.waves.count-1) return
    return Math.max(0,Math.ceil(hero.survival-(this.time-this.waves.startedAt)-1e-9))
  }
  leave() {
    if (this.result || this.gathering===0) return
    if (this.gathering===undefined) {
      if (this.survivalLeft!==0) return
      this.enemies=[]
    }
    this.gathering=0
    if (!this.pickups.uncollected && !this.pickups.flying.length) this.end(true)
  }
  damage: {at:Position; amount:number; age:number}[] = []
  lastHit = -Infinity
  hurtAt = -Infinity
  result?: Result
  effects: GameNode[] = []
  constructor(run: Expedition, options: EncounterOptions = {}) {
    this.healthScale = options.healthScale ?? 1
    this.player = new Actor({x:0,y:run.room==='boss'?155:0},art[run.hero],hero.radius,run.hearts)
    if (run.room === 'boss') {
      this.boss = new Boss(run.level, this.healthScale)
      this.enemies.push(this.boss)
    }
    this.pickups = new Pickups(run.reserve)
    this.weapons = (options.loadout?.length ? options.loadout : [run]).map(slot => new Weapon(slot))
    this.waves = new Waves(this.boss ? 1 : run.difficulty, options.waveCount, options.startWave)
  }
  fx: Fx = (at,sprite,size,angle=0) => {
    const fx = new GameNode(at,{...sprite,size})
    fx.rotation = angle
    this.effects.push(fx)
  }
  private spawn = (hp:number,shield:number) => {
    const p = this.boss ? new Position({x:Math.random()*860-430,y:-275}) :
      center.offset(Math.random()*tau,arenaRadius+20)
    this.enemies.push(new Actor(p,shield ? art.guard : art.mob,mob.radius,Math.ceil(hp*this.healthScale),Math.ceil(shield*this.healthScale)))
  }
  update(dt: number, move: Point) {
    if (this.result) return
    this.time += dt
    const player = this.player, p = player.position
    if (this.gathering===0) {
      this.recovery = Math.min(1,this.recovery+dt/hero.recovery)
      if (this.recovery>=1) this.end(true)
      return
    }
    const hp = player.health.hp
    player.health.invulnerable = Math.max(0,player.health.invulnerable-dt)
    if (move.x || move.y) p.move(Math.atan2(move.y,move.x),moveSpeed*dt)
    if (this.boss) {
      p.x=Math.max(-455,Math.min(455,p.x))
      p.y=Math.max(-275,Math.min(275,p.y))
      if (this.gathering===undefined) this.boss.update(this.time,dt,player,n=>{
        for (let i=0;i<n && this.enemies.length<limits.active;i++) this.spawn(chief.minion,0)
      })
    } else {
      const excess=p.distance(center)-arenaRadius+player.radius
      if (excess>0) p.move(p.angle(center),excess)
      if (this.gathering===undefined && this.waves.update(this.time,this.enemies.length,this.spawn)) this.gathering=hero.gather
    }
    this.effects=this.effects.filter(fx=>(fx.opacity-=dt*5)>0)
    this.damage = this.damage.filter(d=>(d.age+=dt)<.6)
    if (this.gathering!==undefined) {
      for (const weapon of this.weapons) weapon.recall(dt,player.position)
      this.pickups.update(dt,p)
      this.gathering-=dt
      if (this.gathering<=1e-9) this.leave()
      return
    }
    const speed=moveSpeed*Math.min(mob.cap,mob.speed+mob.growth*(this.waves.difficulty-1))
    for (const e of this.enemies) {
      const dist=e.position.distance(p)
      if (e!==this.boss) e.position.move(e.position.angle(p),Math.min(dist,speed*dt))
      if (dist<=e.radius+player.radius && (this.boss || e.position.distance(center)<=arenaRadius))
        player.health.hit(this.boss || this.waves.difficulty>=mob.hard ? mob.heavy : mob.hit,immunitySeconds)
    }
    if (hp > player.health.hp) this.hurtAt = this.time
    player.opacity = player.health.invulnerable>0 && Math.floor(player.health.invulnerable*14)%2===1 ? .25 : 1
    if (!player.health.alive) return this.end(false)
    for (const weapon of this.weapons) weapon.update(dt,this)
    this.enemies=this.enemies.filter(e=>{
      const amount = e.health.incoming
      e.health.incoming = 0
      if (amount>0) {
        this.lastHit = this.time
        const at = e===this.boss ? e.position.offset(-Math.PI/6,70) : e.position.offset(-Math.PI/2,e.radius+10)
        if (this.damage.some(d=>d.age<.22 && d.at.distance(at)<18)) at.x-=32
        this.damage.push({at,amount,age:0})
        e.flash = .11
      } else e.flash = Math.max(0,e.flash-dt)
      e.tint = e.flash ? 0xff7272 : 0xffffff
      if (!e.health.shield && e!==this.boss) e.sprite = art.mob
      if (e.health.alive) return true
      if (e!==this.boss) {
        this.effects.push(Object.assign(new GameNode(e.position,e.sprite), {tint:e.tint}))
        this.pickups.drop(e.position,this.boss ? 0 : xpValue(this.waves.difficulty))
      }
      return false
    })
    this.pickups.update(dt,p)
    if (this.boss && !this.boss.health.alive) {
      this.enemies=[]
      this.boss.bullets=[]
      this.gathering=hero.gather
    }
  }
  private end(won:boolean) {
    const loot=this.pickups
    const banked=loot.uncollected
    loot.settle()
    this.result={won,banked,hearts:this.player.health.hp,xp:loot.xp,gold:loot.gold,reserve:loot.reserve}
  }
  *nodes() {

    yield* this.enemies
    for (const weapon of this.weapons) yield* weapon.sprites(this.gathering!==undefined)
    yield* this.effects
    yield this.player
    if (this.boss) yield* this.boss.bullets
  }
}
