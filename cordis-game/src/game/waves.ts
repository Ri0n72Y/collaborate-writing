import balance from '../../balance/index.ts'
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
  readonly count: number
  startedAt = 0
  index = -1
  pending = 0
  private nextWave = 0
  private refill = 0
  private plan = wavePlan(1, 0)
  constructor(difficulty: number, count = waveCount(difficulty), start = 1) {
    if (!Number.isInteger(count) || !Number.isInteger(start) || start < 1 || start > count)
      throw new RangeError('起始波次必须在总波数以内')
    this.difficulty = difficulty
    this.count = count
    this.index = start - 2
  }

  update(time: number, alive: number, spawn: (hp: number, shield: number) => void) {
    if (!this.pending && !alive && this.nextWave > 0) {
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
