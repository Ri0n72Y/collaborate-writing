export const limits = { active: 50, wave: 100 }
export const waveCount = (difficulty:number) => 3 + Math.floor((difficulty-1)/3)
export const xpValue = (difficulty: number) => 1 + Math.floor(difficulty / 10)

export function wavePlan(difficulty: number, index: number, limit = limits.wave) {
  let n = 2, next = 3
  for (let i = 0; i < index+difficulty-1; i++) [n, next] = [next, n + next]
  const hp = difficulty + 9, count = Math.min(n, limit)
  const shield = (n - count) * hp
  return { count, hp, base: Math.floor(shield / count), extra: shield % count }
}

export class Waves {
  difficulty: number
  get count() { return waveCount(this.difficulty) }
  startedAt = 0
  index = -1
  pending = 0
  private nextWave = 0
  private refill = 0
  private plan = wavePlan(1, 0)
  constructor(difficulty: number) { this.difficulty = difficulty }

  update(time: number, alive: number, spawn: (hp: number, shield: number) => void) {
    if (!this.pending && !alive && this.index >= 0) {
      if (this.index === this.count - 1) return true
      this.nextWave = Math.min(this.nextWave, time + 1)
    }
    if (time >= this.nextWave && this.index < this.count - 1) {
      this.startedAt = time
      this.plan = wavePlan(this.difficulty, ++this.index)
      this.pending = this.plan.count
      this.nextWave = time + 10
      this.refill = time
    }
    if (time >= this.refill) {
      this.refill += 1
      while (this.pending > 0 && alive < limits.active) {
        this.pending--
        spawn(this.plan.hp, this.plan.base + Number(this.pending < this.plan.extra))
        alive++
      }
    }
    return false
  }
}
