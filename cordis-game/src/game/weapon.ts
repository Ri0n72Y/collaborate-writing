import balance from '../../balance/index.ts'
import { profile, chargeThreshold, splitDuration, type Profile } from './profile.ts'
import { Blade, Projectile } from './projectile.ts'
import { Sword, type Trail } from './sword.ts'
import { art } from './art.ts'
import { Actor, GameNode, Position, type SpriteComponent } from './node.ts'
import type { Expedition } from './expedition.ts'

const { dual, great, burst, fire, rocket } = balance

export const tau = 2*Math.PI
export type Fx = (p: Position, image: SpriteComponent, size: number, angle?: number) => void
export interface Targets {
  enemies: Actor[]
  player: Actor
  fx: Fx
}

type Shot = { body: Projectile; damage: number; count: number; blast: number; charge: boolean }
type Attack = { delay: number; run: () => void; preview?: GameNode }

export type Loadout = Pick<Expedition, 'hero' | 'level' | 'branch' | 'durationMultiplier'>

export class Weapon {
  readonly stats: Profile
  private triggered = new WeakSet<Blade>()
  readonly swords: Sword[] = []
  trails: Trail[] = []
  swings = 0
  private cooldown = 0
  private rounds = 0
  private progress = 0
  private queue: Attack[] = []
  shots: Shot[] = []
  constructor(run: Loadout) {
    this.stats = profile(run.hero,run.level,run.branch,run.durationMultiplier)
    if (this.stats.kind==='sweep') {
      this.swords.push(new Sword(this.stats,1))
      if (this.stats.dual) this.swords.push(new Sword(this.stats,-1))
    }
  }
  recall(dt:number,p:Position) {
    this.fade(dt)
    for(const sword of this.swords) sword.update(dt,p,[],this.trails,true)
  }
  private fade(dt:number) {
    this.trails=this.trails.filter(t=>(t.remaining-=dt)>1e-9)
  }
  *sprites(gathering=false) {
    yield* this.swords
    if (gathering) return
    for (const event of this.queue) if (event.preview) yield event.preview
    for (const {body,count} of this.shots) {
      if (!count) { yield body; continue }
      // One visible bead per damage unit. The entire formation shares one impact.
      const phase = body.arcDuration ? Math.PI*body.age/body.arcDuration : 0
      const angle = body.arcDuration ? Math.atan2(body.speed*Math.sin(body.rotation)
        - 85*Math.PI*Math.cos(phase)/body.arcDuration,body.speed*Math.cos(body.rotation)) : body.rotation
      const tip = body.position.offset(-Math.PI/2,85*Math.sin(phase))
      const rows = body.arcDuration && count===9 ? [1,2,3,2,1] : [...Array<number>(count-2).fill(1),2]
      for (const [row,width] of rows.entries()) {
        const center = tip.offset(angle,-(art.fire.size+2)*row)
        for (let i=0;i<width;i++) {
          const gap = body.arcDuration ? art.fire.size+3 : art.fire.size*1.7
          const pos = center.offset(angle+Math.PI/2,(i-(width-1)/2)*gap)
          yield new GameNode(pos,art.fire)
        }
      }
    }
  }
  update(dt: number, ctx: Targets) {
    const stats = this.stats
    this.cooldown -= dt
    if (this.cooldown <= 1e-9 && !this.swords[0]?.busy && ctx.enemies.some(e => inRange(ctx,e,stats))) {
      this.cooldown = 100 / stats.speed
      this.rounds++
      if (stats.kind === 'sweep') {
        this.swing(ctx,stats,0)
        if (stats.count === 2) this.queue.push({delay:dual.delay+dt, run:()=>this.swing(ctx,stats,1)})
      } else this.volley(ctx,stats,dt)
    }
    this.fade(dt)
    for (const a of [...this.queue]) {
      a.delay -= dt
      if (a.delay <= 0) {
        this.queue.splice(this.queue.indexOf(a),1)
        a.run()
      }
    }
    for (const sword of this.swords) {
      const attack=sword.update(dt,ctx.player.position,ctx.enemies,this.trails)
      if (stats.kind==='sweep' && stats.dual && stats.max && attack?.hits && !this.triggered.has(attack.blade))
        this.combo(ctx,attack.hits,attack.blade)
    }
    const current = this.shots
    this.shots = []
    for (const s of current) {
      const b = s.body
      if (b.arcDuration) {
        b.advance(Math.min(dt,b.arcDuration-b.age))
        if (b.age>=b.arcDuration-1e-9) this.impact(s,undefined,ctx)
        else this.shots.push(s)
        continue
      }
      b.advance(dt)
      const target = ctx.enemies.find(e => b.touches(e))
      if (target || (!b.ttl && s.blast && !s.count)) this.impact(s, target, ctx)
      else if (b.ttl > 0) this.shots.push(s)
    }
  }
  private swing(ctx: Targets, s: Extract<Profile,{kind:'sweep'}>, hand:number) {
    const target=nearest(ctx,s)[0]
    if (!target) return
    this.swords[hand].launch(ctx.player.position,target.position,s,s.big && s.max && this.rounds%great.every===0)
    this.swings++
  }
  private combo(ctx: Targets,hits: number,blade: Blade) {
    this.progress += hits
    if (this.progress < dual.hits) return
    this.triggered.add(blade)
    this.progress = 0
    for (let i=0;i<dual.strikes;i++) {
      const alive = ctx.enemies.filter(e=>e.health.alive)
      if (!alive.length) break
      const e = alive[Math.floor(Math.random()*alive.length)]
      e.health.hit(dual.damage)
      ctx.fx(e.position, art.slash, 76, Math.random()*tau)
    }
  }
  private volley(ctx: Targets,s: Extract<Profile,{kind:'fire'}>,dt: number) {
    if (s.rocket) { this.rocket(ctx, true); return }
    const n = s.max && this.rounds%burst.every===0 ? burst.ring+burst.extra : s.count
    for (let i=0; i<n; i++) {
      const p = ctx.player.position
      const preview = s.max ? new GameNode(p.offset(i*tau/(i<burst.ring?burst.ring:burst.extra),i<burst.ring?burst.inner:burst.outer),art.fire) : undefined
      this.queue.push({delay:(s.max ? i%burst.ring*burst.gap+Math.floor(i/burst.ring)*burst.offset : i*burst.delay)+dt,preview,run:()=>{
        const e = nearest(ctx,s)[0]
        if (!e) return
        const origin = preview?.position ?? p
        this.shots.push({body:new Projectile(origin,art.fire,origin.angle(e.position),s.velocity,fire.radius,s.base,s.duration),
          damage:s.damage, blast:s.blast, count:0,charge:false})
      }})
    }
  }
  private rocket(ctx: Targets, charge: boolean, used?: Set<Actor>) {
    const s = this.stats
    if (s.kind !== 'fire') return
    const list = nearest(ctx,s)
    const e = list.find(t=>!used?.has(t)) ?? list[0]
    if (!e) return
    used?.add(e)
    const p = ctx.player.position
    const body = new Projectile(p,art.fire,p.angle(e.position),s.velocity,rocket.radius,s.base,s.duration)
    if (s.max) body.arcDuration = Math.min(body.lifetime,p.distance(e.position)/s.velocity)
    const shot = {body,damage:s.damage,count:s.count,blast:s.blast,charge}
    if (s.max && !body.arcDuration) this.impact(shot,undefined,ctx)
    else this.shots.push(shot)
  }
  private impact(s: Shot, target: Actor | undefined, ctx: Targets) {
    const p = s.body.position
    let dealt = 0
    if (s.blast) {
      ctx.fx(p,art.burst,s.blast*2)
      for (const e of ctx.enemies) if (p.distance(e.position)<=s.blast+e.radius)
        dealt += e.health.hit(s.damage*(s.count||1))
    } else if (target) dealt = target.health.hit(s.damage)
    for (let i=0;i<s.count;i++) {
      this.shots.push({body:new Projectile(target?.position ?? p,art.fire,i*tau/s.count,rocket.split,rocket.size,splitDuration,this.stats.duration),
        damage:s.damage,blast:0,count:0,charge:s.charge})
    }
    if (s.charge && this.stats.max) {
      this.progress += dealt
      if (this.progress>=chargeThreshold) {
        this.progress=0
        const used = new Set<Actor>()
        for (let i=0;i<rocket.shots;i++)
          this.queue.push({delay:rocket.delay*i,run:()=>this.rocket(ctx,false,used)})
      }
    }
  }
}
function inRange(ctx: Targets, target: Actor, s: Profile) {
  return target.health.alive && ctx.player.position.distance(target.position) <= s.range
}
function nearest(ctx: Targets,s: Profile) {
  const p=ctx.player.position
  return ctx.enemies.filter(e=>inRange(ctx,e,s)).sort((a,b)=>p.distance(a.position)-p.distance(b.position))
}
