import { GameNode, Position, type Actor, type SpriteComponent } from './node.ts'
import { art } from './art.ts'

export class Projectile extends GameNode {
  age = 0
  arcDuration = 0
  readonly lifetime: number
  readonly speed: number
  readonly radius: number
  constructor(p: Position, image: SpriteComponent, angle: number, speed: number,
    radius: number, base: number, multiplier = 1) {
    super(p,image)
    this.speed = speed
    this.radius = radius
    this.rotation = angle
    this.lifetime = base * multiplier
  }
  get ttl() { return Math.max(0, this.lifetime-this.age) }
  advance(dt: number) {
    const step = Math.min(this.ttl,dt)
    this.age += step
    this.position.move(this.rotation,step*this.speed)
  }
  touches(e: Actor) {
    return this.age >= this.arcDuration && e.health.alive &&
      this.position.distance(e.position) <= this.radius+e.radius
  }
}

const fade = .5
const grip = 30
const circle = Math.PI*2
// A sweep is a moving radial segment. Test the entire arc traversed this tick.
// A new hit on the same actor requires another turn, not just another frame.
export class Blade extends GameNode {
  private age = 0
  private hits = new WeakMap<Actor,number>()
  private readonly start: number
  private readonly angularSpeed: number
  readonly lifetime: number
  private readonly origin: Position
  private readonly reach: number
  readonly damage: number
  constructor(origin: Position, aim: number, reach: number,
    angularSpeed: number, base: number, multiplier: number, damage: number) {
    super(origin,{...art.slash,size:reach-grip})
    this.origin = origin
    this.reach = reach
    this.damage = damage
    this.lifetime = base*multiplier
    this.angularSpeed = angularSpeed
    this.start = aim-angularSpeed*this.lifetime/2
    this.place(this.start)
  }
  private place(angle: number) {
    this.rotation = angle
    this.position = this.origin.offset(angle,(this.reach+grip)/2)
  }
  get expired() { return this.age >= this.lifetime+fade-1e-9 }
  advance(dt: number, enemies: Actor[]) {
    const from = this.rotation
    const active = this.age < this.lifetime-1e-9
    this.age += dt
    this.opacity = Math.max(0,1-Math.max(0,this.age-this.lifetime)/fade)
    if (!active) return 0
    const to = this.start+Math.min(this.age,this.lifetime)*this.angularSpeed
    this.place(to)
    let hits = 0
    for (const e of enemies) {
      const d = this.origin.distance(e.position)
      if (!e.health.alive || d > this.reach+e.radius) continue
      const half = d <= e.radius ? Math.PI : Math.asin(e.radius/d)
      const a = this.origin.angle(e.position)
      // Unwrap near this step. Record exact contact, not the frame end:
      // rounding to a tick can lose a hit at the seam on the next revolution.
      const center = a + circle*Math.round(((from+to)/2-a)/circle)
      const ready = (this.hits.get(e) ?? -Infinity) + circle
      const contact = Math.max(from,center-half,ready)
      if (contact > center+half+1e-8 || contact >= to-1e-8) continue
      if (e.health.hit(this.damage)>0) {
        this.hits.set(e,contact)
        hits++
      }
    }
    return hits
  }
}
