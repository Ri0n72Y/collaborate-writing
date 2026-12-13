export type Explorer = 'A' | 'B'
export type Outcome = 'victory' | 'defeat'
export const upgrades = {
  split: { name: '裂变', description: '向目标方向发射三发扇形弹幕；近战获得剑气。' },
  pierce: { name: '贯通', description: '弹幕最多命中三个不同敌人；近战获得剑气。' },
} as const
export type UpgradeId = keyof typeof upgrades
export function isUpgrade(id: string): id is UpgradeId { return Object.hasOwn(upgrades, id) }
export function buildLabel(build: readonly UpgradeId[]): string {
  return build.length ? build.map(id => upgrades[id].name).join(' + ') : '基础武器'
}
export interface Point { x: number; y: number }
export interface Enemy extends Point { id: number; hp: number }
export interface Bullet extends Point { id: number; vx: number; vy: number; life: number; kind: 'shot' | 'wave'; piercing: boolean; hitIds: number[] }
export interface Battle {
  explorer: Explorer; player: Point; stability: number; enemies: Enemy[]; bullets: Bullet[]
  build: readonly UpgradeId[]; cooldown: number; waveCooldown: number; invulnerability: number; swing: number; nextId: number; outcome: Outcome | null
}
export const arena = { width: 720, height: 420, playerRadius: 13, enemyRadius: 12, bulletRadius: 5, meleeRange: 88, waveRadius: 10, waveRange: 190 }
export const maxStability = 100
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
function direction(from: Point, to: Point): Point {
  const length = distance(from, to)
  return length ? { x: (to.x - from.x) / length, y: (to.y - from.y) / length } : { x: 0, y: 0 }
}
export function createBattle(explorer: Explorer, stability: number, build: readonly UpgradeId[] = [], roomId = 'C2'): Battle {
  if (!Number.isFinite(stability) || stability <= 0 || stability > maxStability) throw new Error('Invalid stability')
  const positions = [
    { x: 105, y: 90 }, { x: 615, y: 90 }, { x: 105, y: 330 }, { x: 615, y: 330 },
    { x: 360, y: 35 }, { x: 360, y: 385 },
  ]
  if (roomId === 'D2') positions.push(
    { x: 55, y: 90 }, { x: 665, y: 90 }, { x: 55, y: 330 }, { x: 665, y: 330 },
    { x: 180, y: 35 }, { x: 540, y: 385 }, { x: 180, y: 385 }, { x: 540, y: 35 },
  )
  return { explorer, stability, build: [...build], player: { x: 360, y: 210 },
    enemies: positions.map((p, id) => ({ ...p, id, hp: roomId === 'D2' ? 4 : 2 })), bullets: [], cooldown: 0, waveCooldown: 0, invulnerability: 0, swing: 0, nextId: 0, outcome: null }
}
// Mutable encounter-local simulation. The caller runs it in bounded substeps;
// only the low-frequency HUD summary needs publication to Zustand.
export function step(b: Battle, input: Point, dt: number): void {
  if (b.outcome || !Number.isFinite(dt) || dt <= 0) return
  dt = Math.min(dt, 1 / 30)
  const length = Math.max(1, Math.hypot(input.x, input.y))
  b.player.x = clamp(b.player.x + input.x / length * 210 * dt, arena.playerRadius, arena.width - arena.playerRadius)
  b.player.y = clamp(b.player.y + input.y / length * 210 * dt, arena.playerRadius, arena.height - arena.playerRadius)
  b.cooldown = Math.max(0, b.cooldown - dt)
  b.waveCooldown = Math.max(0, b.waveCooldown - dt)
  b.invulnerability = Math.max(0, b.invulnerability - dt)
  b.swing = Math.max(0, b.swing - dt)
  if (b.enemies.length) {
    const target = b.enemies.reduce((a, e) => distance(e, b.player) < distance(a, b.player) ? e : a)
    const melee = b.explorer === 'A'
    const wave = melee && b.waveCooldown === 0 && b.build.length > 0 && distance(target, b.player) <= arena.waveRange
    const targets = melee && b.cooldown === 0 ? b.enemies.filter(e => distance(e, b.player) <= arena.meleeRange + arena.enemyRadius) : []
    if (targets.length) {
      for (const e of targets) e.hp -= 2
      b.swing = .16
      b.cooldown = .65
    }
    if ((!melee && b.cooldown === 0) || wave) {
      const angle = Math.atan2(target.y - b.player.y, target.x - b.player.x)
      const offsets = b.build.includes('split') ? [-Math.PI / 9, 0, Math.PI / 9] : [0]
      const speed = melee ? 360 : 440
      for (const offset of offsets) b.bullets.push({ ...b.player, id: b.nextId++,
        vx: Math.cos(angle + offset) * speed, vy: Math.sin(angle + offset) * speed,
        life: melee ? .55 : 1.5, kind: melee ? 'wave' : 'shot',
        piercing: b.build.includes('pierce'), hitIds: [] })
      if (melee) b.waveCooldown = .65
      else b.cooldown = .28
    }
  }
  // Enemy pursuit and circle contacts, not a general rigid-body solver.
  for (const enemy of b.enemies) {
    if (enemy.hp <= 0) continue
    const d = direction(enemy, b.player)
    enemy.x += d.x * 90 * dt
    enemy.y += d.y * 90 * dt
    if (b.invulnerability === 0 && distance(enemy, b.player) <= arena.playerRadius + arena.enemyRadius) {
      b.stability = Math.max(0, b.stability - 12)
      b.invulnerability = .8
    }
  }
  for (const bullet of b.bullets) {
    bullet.life -= dt
    bullet.x += bullet.vx * dt
    bullet.y += bullet.vy * dt
    if (bullet.life <= 0) continue
    const radius = bullet.kind === 'wave' ? arena.waveRadius : arena.bulletRadius
    for (const enemy of b.enemies) {
      if (enemy.hp <= 0 || bullet.hitIds.includes(enemy.id) || distance(enemy, bullet) > arena.enemyRadius + radius) continue
      enemy.hp -= 1
      bullet.hitIds.push(enemy.id)
      if (bullet.hitIds.length >= (bullet.piercing ? 3 : 1)) { bullet.life = 0; break }
    }
  }
  b.bullets = b.bullets.filter(p => p.life > 0 && p.x >= 0 && p.x <= arena.width && p.y >= 0 && p.y <= arena.height)
  b.enemies = b.enemies.filter(e => e.hp > 0)
  if (b.stability === 0) b.outcome = 'defeat'
  else if (!b.enemies.length) b.outcome = 'victory'
}
