import { Projectile } from './projectile.ts'
import { art } from './art.ts'
import { Actor, GameNode, Position, type SpriteComponent } from './node.ts'
import type { Expedition } from './expedition.ts'

export const tau = 2*Math.PI
export type Fx = (p: Position, image: SpriteComponent, size: number, angle?: number) => void
export interface Targets {
  enemies: Actor[]
  player: Actor
  aim: number
  fx: Fx
}

type Shot = { body: Projectile; damage: number; count: number; blast: number; charge: boolean }
type Attack = { delay: number; run: () => void; preview?: GameNode }

export class Weapon {
  private level: number
  private melee: boolean
  private first: boolean  // Greatsword or burst fire
  private cooldown = 0
  private rounds = 0
  private progress = 0
  private queue: Attack[] = []
  private spinTime = 0
  private spinRadius = 0
  shots: Shot[] = []
  speed: number
  constructor(run: Expedition) {
    const l = this.level = run.level
    this.first = run.branch === 0
    this.melee = run.hero === 'A'
    const interval = this.melee
      ? l < 5 ? .85 : this.first ? 1.45 : l === 10 ? .36 : .65 - .06*(l-5)
      : l < 5 ? 1 - .05*l : this.first ? .75 - .04*(l-5) : .8
    this.speed = 100 / interval
  }
  *sprites() {
    for (const event of this.queue) if (event.preview) yield event.preview
    for (const {body:b,count} of this.shots) {
      if (!count) { yield b; continue }
      // Render the cluster separately from its single impact collider.
      const arc = b.arcDuration && b.age < b.arcDuration ? 85*Math.sin(Math.PI*b.age/b.arcDuration) : 0
      for (let i=0;i<count;i++) {
        const p = i<count-2 ? b.position.offset(b.rotation,-8*i)
          : b.position.offset(b.rotation,-8*(count-2)).offset(b.rotation+Math.PI/2,i===count-1?10:-10)
        p.y -= arc
        yield new GameNode(p,{...art.fire,size:14})
      }
    }
  }
  update(dt: number, ctx: Targets) {
    if (this.spinTime > 0) {
      this.spinTime -= dt
      const angle = (1-this.spinTime/.28)*tau
      ctx.fx(ctx.player.position.offset(angle,this.spinRadius*.52),art.slash,this.spinRadius,angle)
    }
    this.cooldown -= dt
    if (this.cooldown <= 0 && ctx.enemies.some(e => e.health.alive && (this.melee || inRange(ctx,e)))) {
      this.cooldown = 100 / this.speed
      this.rounds++
      if (this.melee) {
        this.swing(ctx)
        if (this.level >= 5 && !this.first) this.queue.push({delay:.09, run:()=>this.swing(ctx)})
      } else this.volley(ctx)
    }
    for (const a of [...this.queue]) {
      a.delay -= dt
      if (a.delay <= 0) {
        this.queue.splice(this.queue.indexOf(a),1)
        a.run()
      }
    }
    const current = this.shots
    this.shots = []
    for (const s of current) {
      const b = s.body
      b.advance(dt)
      const target = b.age < b.arcDuration ? undefined : ctx.enemies.find(e => e.health.alive && b.position.distance(e.position) <= e.radius+b.radius)
      if (target) this.impact(s, target, ctx)
      else if (b.ttl > 0) this.shots.push(s)
    }
  }
  private swing(ctx: Targets) {
    const l = this.level, big = l>=5 && this.first, dual = l>=5 && !this.first
    const reach = 128*(big ? l===10 ? 2.2 : 1.6+.1*(l-5) : 1+.08*Math.min(l-1,3))
    const angle = (big ? l===10 ? 120 : 100 : dual ? 30 : 60)*Math.PI/180
    const damage = big ? l===10 ? 80 : 44+6*(l-5) : dual ? 14 : 18+2*l
    const p = ctx.player.position, spin = big && l===10 && this.rounds%3===0
    ctx.fx(p, art.edges[dual ? 0 : big ? l===10 ? 3 : 2 : 1], reach*2, ctx.aim)
    ctx.fx(p.offset(ctx.aim,reach*.58),art.slash, reach*.85,ctx.aim)
    if (spin) {
      this.spinTime = .28
      this.spinRadius = reach
      ctx.fx(p, art.ring, reach*2)
    }
    let hits = 0
    for (const e of ctx.enemies) {
      if (!e.health.alive || p.distance(e.position)>reach+e.radius) continue
      if (Math.cos(p.angle(e.position)-ctx.aim)>=Math.cos(angle/2)) {
        e.health.hit(damage); hits++
      }
      if (spin) e.health.hit(80)
    }
    if (!dual || l<10) return
    this.progress += hits
    if (this.progress < 10) return
    this.progress = 0
    for (let i=0;i<10;i++) {
      const alive = ctx.enemies.filter(e=>e.health.alive)
      if (!alive.length) break
      const e = alive[Math.floor(Math.random()*alive.length)]
      e.health.hit(10)
      ctx.fx(e.position, art.slash, 76, Math.random()*tau)
    }
  }
  private volley(ctx: Targets) {
    const l = this.level
    if (l>=5 && !this.first) { this.rocket(ctx, true); return }
    const n = l<5 ? 1 : l===10 ? this.rounds%3===0 ? 24 : 8 : 3+Math.floor((l-5)/2)
    for (let i=0; i<n; i++) {
      const p = ctx.player.position
      const preview = l===10 ? new GameNode(p.offset(i*tau/(i<8?8:16),i<8?48:84),art.fire) : undefined
      this.queue.push({delay:i*.02,preview,run:()=>{
        const e = nearest(ctx)[0]
        if (!e) return
        const origin = preview?.position ?? p
        this.shots.push({body:new Projectile(origin,art.fire,origin.angle(e.position),500,8,4),
          damage:9+l, blast:l<5?84:50, count:0,charge:false})
      }})
    }
  }
  private rocket(ctx: Targets, charge: boolean, preferred?: Actor) {
    const e = preferred?.health.alive ? preferred : nearest(ctx)[0]
    if (!e) return
    const p = ctx.player.position, mortar = this.level===10
    const count = mortar ? 9 : this.level-2
    const body = new Projectile(p,art.fire,p.angle(e.position),mortar?720:500,14,4)
    if (mortar) body.arcDuration = Math.max(0,(p.distance(e.position)-e.radius-14)/900)
    this.shots.push({body,
      damage:13, count, blast:84*(mortar?2.2:1.2+.15*(this.level-5)),charge})
  }
  private impact(s: Shot, target: Actor, ctx: Targets) {
    const p = s.body.position
    let dealt = 0
    if (s.blast) {
      ctx.fx(p,art.burst,s.blast*2)
      for (const e of ctx.enemies) if (p.distance(e.position)<=s.blast+e.radius)
        dealt += e.health.hit(s.damage*(s.count||1))
    } else dealt = target.health.hit(s.damage)
    for (let i=0;i<s.count;i++) {
      this.shots.push({body:new Projectile(target.position,art.fire,i*tau/s.count,390,7,1.1),
        damage:s.damage,blast:0,count:0,charge:s.charge})
    }
    if (s.charge && this.level===10) {
      this.progress += dealt
      if (this.progress>=600) {
        this.progress=0
        const list=nearest(ctx,true).slice(0,4)
        if (list.length) for (let i=0;i<4;i++)
          this.queue.push({delay:.1*i,run:()=>this.rocket(ctx,false,list[i%list.length])})
      }
    }
  }
}
function inRange(ctx: Targets, target: Actor) {
  return target.radius>40 || ctx.player.position.distance(target.position)<=285
}
function nearest(ctx: Targets, all=false) {
  const p=ctx.player.position
  return ctx.enemies.filter(e=>e.health.alive && (all || inRange(ctx,e))).sort((a,b)=>p.distance(a.position)-p.distance(b.position))
}
