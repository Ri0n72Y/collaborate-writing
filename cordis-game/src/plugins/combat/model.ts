export type Explorer = 'A' | 'B'
export type Outcome = 'victory' | 'defeat'
export interface Point { x: number; y: number }
export interface Enemy extends Point { id: number; hp: number }
export interface Bullet extends Point { id: number; vx: number; vy: number; life: number }
export interface Swing { origin: Point; angle: number; remaining: number }
export interface Battle {
  explorer: Explorer; player: Point; stability: number; enemies: Enemy[]; bullets: Bullet[]
  aimAngle: number | null; cooldown: number; invulnerability: number; swing: Swing | null; nextId: number; outcome: Outcome | null
}
export const arena = { width: 720, height: 420, playerRadius: 13, enemyRadius: 12, bulletRadius: 5, meleeRange: 88, meleeHalfAngle: Math.PI / 8 }
export const maxStability = 100
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
function direction(from: Point, to: Point): Point {
  const length = distance(from, to)
  return length ? { x: (to.x - from.x) / length, y: (to.y - from.y) / length } : { x: 0, y: 0 }
}
// The enemy center must lie in the same sector that is rendered (45 degrees total).
export function inSwing(origin: Point, angle: number, target: Point): boolean {
  const dx = target.x - origin.x, dy = target.y - origin.y
  const range = Math.hypot(dx, dy)
  if (range > arena.meleeRange + 1e-9) return false
  if (range === 0) return true
  const projection = dx * Math.cos(angle) + dy * Math.sin(angle)
  return projection >= range * Math.cos(arena.meleeHalfAngle) - 1e-9
}
export function createBattle(explorer: Explorer, stability: number): Battle {
  if (!Number.isFinite(stability) || stability <= 0 || stability > maxStability) throw new Error('Invalid stability')
  return { explorer, stability, player: { x: 360, y: 210 }, enemies: [
    { x: 105, y: 90 }, { x: 615, y: 90 }, { x: 105, y: 330 }, { x: 615, y: 330 },
    { x: 360, y: 35 }, { x: 360, y: 385 },
  ].map((p, id) => ({ ...p, id, hp: 2 })), bullets: [], aimAngle: null, cooldown: 0, invulnerability: 0, swing: null, nextId: 0, outcome: null }
}
// Encounter-local simulation; the browser supplies movement and the latest world-space aim point.
export function step(b: Battle, input: Point, dt: number, aim?: Point): void {
  if (b.outcome || !Number.isFinite(dt) || dt <= 0) return
  dt = Math.min(dt, 1 / 30)
  const length = Math.max(1, Math.hypot(input.x, input.y))
  b.player.x = clamp(b.player.x + input.x / length * 210 * dt, arena.playerRadius, arena.width - arena.playerRadius)
  b.player.y = clamp(b.player.y + input.y / length * 210 * dt, arena.playerRadius, arena.height - arena.playerRadius)
  if (aim && Number.isFinite(aim.x) && Number.isFinite(aim.y) && distance(aim, b.player) > 1e-6) {
    b.aimAngle = Math.atan2(aim.y - b.player.y, aim.x - b.player.x)
  }
  b.cooldown = Math.max(0, b.cooldown - dt)
  b.invulnerability = Math.max(0, b.invulnerability - dt)
  if (b.swing) {
    b.swing.remaining -= dt
    if (b.swing.remaining <= 0) b.swing = null
  }
  if (b.cooldown === 0 && b.enemies.length) {
    if (b.explorer === 'A') {
      if (b.aimAngle !== null) {
        const origin = { ...b.player }, angle = b.aimAngle
        for (const e of b.enemies) if (inSwing(origin, angle, e)) e.hp -= 2
        b.swing = { origin, angle, remaining: .16 }
        b.cooldown = .65
      }
    } else {
      const target = b.enemies.reduce((a, e) => distance(e, b.player) < distance(a, b.player) ? e : a)
      const d = direction(b.player, target)
      b.bullets.push({ ...b.player, id: b.nextId++, vx: d.x * 440, vy: d.y * 440, life: 1.5 })
      b.cooldown = .28
    }
  }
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
    const hit = b.enemies.find(e => e.hp > 0 && distance(e, bullet) <= arena.enemyRadius + arena.bulletRadius)
    if (hit) { hit.hp -= 1; bullet.life = 0 }
  }
  b.bullets = b.bullets.filter(p => p.life > 0 && p.x >= 0 && p.x <= arena.width && p.y >= 0 && p.y <= arena.height)
  b.enemies = b.enemies.filter(e => e.hp > 0)
  if (b.stability === 0) b.outcome = 'defeat'
  else if (!b.enemies.length) b.outcome = 'victory'
}
