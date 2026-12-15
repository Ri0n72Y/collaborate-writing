import balance from '../../balance.json' with { type: 'json' }
// Components hold world units. Rendering and collision sizes are independent.
export type Point = { x: number; y: number }

const { player } = balance

export class Position {
  x: number
  y: number
  constructor({ x, y }: Point) { this.x = x; this.y = y }
  distance(to: Point) { return Math.hypot(to.x - this.x, to.y - this.y) }
  angle(to: Point) { return Math.atan2(to.y - this.y, to.x - this.x) }
  offset(angle: number, length: number) {
    return new Position({ x: this.x + Math.cos(angle) * length, y: this.y + Math.sin(angle) * length })
  }
  move(angle: number, length: number) {
    this.x += Math.cos(angle) * length
    this.y += Math.sin(angle) * length
  }
}

export const immunitySeconds = player.immunity
export class Health {
  hp: number
  shield: number
  invulnerable = 0
  incoming = 0
  constructor(hp: number, shield = 0) { this.hp = hp; this.shield = shield }
  get alive() { return this.hp > 0 }
  hit(damage: number, immunity = 0) {
    if (!this.alive || this.invulnerable > 0) return 0
    this.incoming += damage
    const absorbed = Math.min(this.shield, damage)
    const lost = Math.min(this.hp, damage - absorbed)
    this.shield -= absorbed
    this.hp -= lost
    this.invulnerable = immunity
    return absorbed + lost
  }
}

export interface SpriteComponent { src: string; size: number }
export class GameNode {
  position: Position
  sprite: SpriteComponent
  rotation = 0
  opacity = 1
  tint = 0xffffff
  constructor(at: Point, sprite: SpriteComponent) {
    this.position = new Position(at)
    this.sprite = sprite
  }
}

export class Actor extends GameNode {
  flash = 0
  health: Health
  radius: number
  constructor(at: Point, sprite: SpriteComponent, radius: number, hp: number, shield = 0) {
    super(at, sprite)
    this.radius = radius
    this.health = new Health(hp, shield)
  }
}
