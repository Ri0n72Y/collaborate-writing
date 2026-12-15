import balance from '../../balance.json' with { type: 'json' }
import { art } from './art.ts'
import { GameNode, Position, type Actor } from './node.ts'
import type { Profile } from './profile.ts'
import { Blade } from './projectile.ts'

const { sword, dual } = balance

type Sweep = Extract<Profile,{kind:'sweep'}>
const grip = 28
const outbound = sword.outFrames/60
const returning = sword.backFrames/60
export type Trail = { x:number; y:number; start:number; end:number; radius:number; color:number; remaining:number }

// One persistent sprite per hand. Only the moving sweep owns a hit test.
export class Sword extends GameNode {
  private length=0
  private side: number
  private restSize: number
  private clock = 0
  private elapsed = 0
  private sweep?: Blade
  private trail?: Trail
  private travel = 0
  private aim = 0
  private returningFrom?: { p:Position; rotation:number }
  readonly awakened: boolean
  constructor(s:Sweep,side:number) {
    const sprite=s.big ? art.heavy : s.dual ? art.twin : art.blade
    super({x:0,y:0},{...sprite})
    this.side=side
    this.restSize=sprite.size
    this.awakened=s.max
    this.tint=s.big ? s.max?0xff283f:0xff7436 : s.dual ? s.max?0x45baff:0x59f995 : 0xffdb53
  }
  get busy() { return !!this.sweep || !!this.returningFrom }
  launch(player:Position,target:Position,s:Sweep,spin:boolean) {
    this.elapsed=0
    this.returningFrom=undefined
    this.aim=player.angle(target)
    this.travel=Math.min(s.travel,Math.max(0,player.distance(target)-dual.stop))
    this.length=s.range-s.travel-grip
    this.sweep=new Blade(player.offset(this.aim,this.travel),this.aim,s.range-s.travel,
      spin?2*Math.PI/s.base:s.angularSpeed,s.base,s.duration,s.damage)
    this.trail=undefined
  }
  update(dt:number,p:Position,enemies:Actor[],trails:Trail[],recall=false) {
    this.clock+=dt
    this.elapsed+=dt
    const rest=p.offset(0,this.side*(this.restSize*.28+27))
    rest.y+=Math.sin(this.clock*3+this.side)*5-6
    const idle=-Math.PI/2+this.side*.18
    if (this.sweep && (recall || this.sweep.expired)) {
      this.returningFrom={p:this.position,rotation:this.rotation}
      this.elapsed=dt
      this.sweep=undefined
    }
    const blade=this.sweep
    if (!blade) {
      const back=this.returningFrom
      const t=back ? Math.min(1,this.elapsed/returning) : 1
      this.pose(rest,idle,back?.p??rest,back?.rotation??idle,t)
      if (t===1) this.returningFrom=undefined
      return
    }
    if (!this.travel || !this.trail) {
      const center=p.offset(this.aim,this.travel)
      blade.origin.x=center.x
      blade.origin.y=center.y
    }
    const active=this.elapsed>outbound+1e-9
    const hits=active ? blade.advance(dt,enemies) : 0
    this.pose(rest,idle,blade.origin.offset(blade.rotation,(blade.reach+grip)/2),
      blade.rotation,Math.max(0,1-this.elapsed/outbound))
    if (!active) return
    if (!this.trail) {
      this.trail={...blade.origin,start:blade.start,end:blade.rotation,radius:blade.reach,color:this.tint,remaining:.3}
      trails.push(this.trail)
    }
    Object.assign(this.trail,{x:blade.origin.x,y:blade.origin.y,end:blade.rotation,remaining:.3})
    return {hits,blade}
  }
  private pose(rest:Position,idle:number,at:Position,rotation:number,t:number) {
    this.position=new Position({x:at.x+(rest.x-at.x)*t,y:at.y+(rest.y-at.y)*t})
    this.rotation=rotation+Math.atan2(Math.sin(idle-rotation),Math.cos(idle-rotation))*t
    this.sprite.size=this.restSize+(this.length-this.restSize)*(1-t)
  }
}
