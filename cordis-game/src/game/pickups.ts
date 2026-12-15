import balance from '../../balance.json' with { type: 'json' }
import { art } from './art.ts'
import { GameNode, type Point, type Position } from './node.ts'

const { growth } = balance

class Drop extends GameNode {
  value: number
  age = -1
  constructor(p: Point, value: number) {
    super(p, value ? art.orb : art.gold)
    this.value = value
  }
}

export class Pickups {
  ground = new Map<string, Drop[]>()
  flying: Drop[] = []
  xp = 0
  gold = 0
  reserve: number
  radius = growth.radius
  constructor(reserve: number) { this.reserve = reserve }

  private roll(base: number) {
    const value = this.reserve > 0 ? base * 2 : base
    this.reserve = Math.max(0, this.reserve - base)
    return {value, coin: Math.random() < growth.coin}
  }
  takeKill(base: number) {
    const {value, coin} = this.roll(base)
    this.xp += value
    if (coin) this.gold++
  }
  drop(p: Point, base: number) {
    const {value, coin} = this.roll(base)
    if (!value && !coin) return
    const key = Math.floor(p.x/96) + ',' + Math.floor(p.y/96)
    let cell = this.ground.get(key) ?? []
    if (value) cell.push(new Drop(p, value))
    const total = cell.reduce((n,d) => n+d.value, 0)
    if (total > growth.merge && cell.filter(d => d.value).length > 1) {
      const big = new Drop(p,total)
      big.sprite = { ...art.orb, size: 24 }
      cell = [...cell.filter(d => !d.value), big]
    }
    if (coin) cell.push(new Drop(p,0))
    this.ground.set(key, cell)
  }
  private collect(d: Drop) {
    if (d.value) this.xp += d.value
    else this.gold++
  }
  update(dt: number, player: Position) {
    const cx = Math.floor(player.x/96), cy = Math.floor(player.y/96)
    const range = Math.ceil(this.radius/96)
    for (let x=cx-range; x<=cx+range; x++) for (let y=cy-range; y<=cy+range; y++) {
      const key = x+','+y, cell = this.ground.get(key)
      if (!cell) continue
      for (let i=cell.length-1; i>=0; i--) {
        const d = cell[i]
        if (d.position.distance(player) > this.radius) continue
        d.age = 0
        this.flying.push(d)
        cell.splice(i,1)
      }
      if (!cell.length) this.ground.delete(key)
    }
    this.flying = this.flying.filter(d => {
      d.age += dt
      const step = dt * (d.age < .09 ? -210 : Math.min(growth.pull, 140 + growth.accel*(d.age-.09)))
      if (step > 0 && d.position.distance(player) <= step + 8) { this.collect(d); return false }
      d.position.move(d.position.angle(player), step)
      return true
    })
  }
  get uncollected() {
    let total=0
    for (const cell of this.ground.values()) for (const drop of cell) total+=drop.value
    return total
  }
  settle() {
    for (const d of this.flying) this.collect(d)
    this.reserve += this.uncollected
    this.flying = []
    this.ground.clear()
  }
}
