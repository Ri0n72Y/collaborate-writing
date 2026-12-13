import { GameNode, type Position, type SpriteComponent } from './node.ts'

export class Projectile extends GameNode {
  speed: number
  ttl: number
  radius: number
  arcDuration = 0
  age = 0
  constructor(p: Position, image: SpriteComponent, angle: number, speed: number, radius: number, ttl: number) {
    super(p,image)
    this.rotation = angle; this.speed = speed; this.radius = radius; this.ttl = ttl
  }
  advance(dt: number) {
    this.age += dt
    this.ttl -= dt
    this.position.move(this.rotation, dt*this.speed)
  }
}
