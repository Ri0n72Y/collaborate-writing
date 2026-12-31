import balance from '../../balance/index.ts'
import { art } from './art.ts'
import { Actor, Position, immunitySeconds } from './node.ts'
import { Projectile } from './projectile.ts'

const { boss } = balance

export const bossHealth = (level: number) => boss.hp + boss.gain*(level-1)**2

export class Boss extends Actor {
  private group = 0
  private wave = 0
  private beat = 0
  bullets: Projectile[] = []
  readonly maxHp: number
  constructor(level: number, healthScale = 1) {
    super({x:0,y:-213},art.boss,boss.radius,Math.ceil(bossHealth(level)*healthScale))
    this.maxHp = this.health.hp
  }

  update(time: number, dt: number, player: Actor, summon: (count:number)=>void) {
    if (time >= boss.summon*(this.wave+1)) summon(++this.wave*boss.amount)
    if (time >= boss.period*(this.group+1)) {
      this.group++
      this.beat = 0
      if (this.group%boss.every) this.triangle(player.position)
    }
    if (this.group && this.group%boss.every===0) {
      // Seven columns of eight. Start the next column four beats in.
      while (this.beat < 32 && time >= boss.period*this.group + this.beat*boss.beat) {
        for (let column=0; column<7; column++) {
          const index = this.beat - column*4
          if (index<0 || index>=8) continue
          const angle = Math.PI*.87 - column*Math.PI*.74/6
          this.bullets.push(new Projectile(this.position,art.bullet,angle,boss.fan,boss.size,boss.life))
        }
        this.beat++
      }
    }
    this.bullets = this.bullets.filter(b=>{
      b.advance(dt)
      if (b.touches(player)) {
        player.health.hit(boss.damage,immunitySeconds)
        return false
      }
      return b.ttl>0
    })
  }

  private triangle(to: Position) {
    const a = this.position.angle(to)
    for (let row=0; row<4; row++) for (let j=0; j<=row; j++) {
      const p = this.position.offset(a, (3-row)*12*Math.sqrt(3)).offset(a+Math.PI/2,(j-row/2)*24)
      this.bullets.push(new Projectile(p,art.bullet,a,boss.triangle,boss.size,boss.life))
    }
  }
}
