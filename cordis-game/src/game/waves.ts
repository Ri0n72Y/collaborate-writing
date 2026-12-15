import balance from '../../balance.json' with { type: 'json' }
const { waves, growth } = balance
export const limits = { active: waves.active, wave: waves.wave }
export const waveCount = (difficulty:number) => waves.initial + Math.floor((difficulty-1)/waves.step)
export const xpValue = (difficulty: number) => growth.xp + Math.floor(difficulty / growth.step)

export function wavePlan(difficulty: number, index: number, limit = limits.wave) {
  let n = waves.first, next = waves.second
  for (let i = 0; i < index+difficulty-1; i++) [n, next] = [next, n + next]
  const hp = waves.hp + (difficulty-1)*waves.gain, count = Math.min(n, limit)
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
      this.nextWave = time + waves.interval
      this.refill = time
    }
    if (time >= this.refill) {
      this.refill += waves.refill
      while (this.pending > 0 && alive < limits.active) {
        this.pending--
        spawn(this.plan.hp, this.plan.base + Number(this.pending < this.plan.extra))
        alive++
      }
    }
    return false
  }
}
