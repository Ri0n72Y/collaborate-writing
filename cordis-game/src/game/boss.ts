import { art } from './art.ts'
import { Actor, Position } from './node.ts'
import { Projectile } from './projectile.ts'

export class Boss extends Actor {
  private group = 0
  private wave = 0
  private sent = 0
  bullets: Projectile[] = []
  constructor() { super({x:0,y:-213},art.boss,42,1200) }

  update(time: number, dt: number, player: Actor, summon: (count:number)=>void) {
    if (time >= 8*(this.wave+1)) summon(++this.wave*2)
    if (time >= 5*(this.group+1)) {
      this.group++
      this.sent = 0
      if (this.group%3) this.triangle(player.position)
    }
    if (this.group && this.group%3===0) {
      while (this.sent < 56 && time>=5*this.group+this.sent*.083) {
        const angle = Math.PI*.87 - Math.floor(this.sent/8)*Math.PI*.74/6
        this.bullets.push(new Projectile(this.position,art.bullet,angle,230,7,5))
        this.sent++
      }
    }
    this.bullets = this.bullets.filter(b=>{
      b.advance(dt)
      if (b.position.distance(player.position) <= b.radius+player.radius) {
        player.health.hit(2,.5)
        return false
      }
      return b.ttl>0
    })
  }

  private triangle(to: Position) {
    const a = this.position.angle(to)
    for (let row=0; row<4; row++) for (let j=0; j<=row; j++) {
      const p = this.position.offset(a, (3-row)*12*Math.sqrt(3)).offset(a+Math.PI/2,(j-row/2)*24)
      this.bullets.push(new Projectile(p,art.bullet,a,196,7,5))
    }
  }
}
