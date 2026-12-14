import { weaponIcons } from './art.ts'
import type { Hero } from './expedition.ts'

export const fireRange = 420
export const spinDuration = .2
export const chargeThreshold = 600
export const splitDuration = 1.1

// Combat and UI read the same snapshot, including optional lifetime modifiers.
export function profile(hero: Hero, level: number, branch: 0 | 1 | null, duration = 1) {
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid lifetime multiplier')
  const l = level, max = l === 10
  if (hero === 'A') {
    const big = branch === 0, dual = branch === 1
    const travel = dual ? 56 : 0
    const range = travel + 128 * (big ? max ? 2.2 : 1.6 + .1*(l-5) : 1 + .08*Math.min(l-1,3))
    const base = spinDuration
    const angularSpeed = (big ? max ? 120 : 100 : dual ? 30 : 60) * Math.PI / (180*base)
    return {
      kind: 'sweep' as const, range, travel, angularSpeed, count: dual ? 2 : 1, base, duration, lifetime: base*duration, max, dual, big,
      icon: big ? max ? weaponIcons.spin : weaponIcons.greatsword : dual ? max ? weaponIcons.flurry : weaponIcons.twin : weaponIcons.slash,
      name: big ? max ? '回旋巨剑' : '巨剑' : dual ? max ? '乱斩双剑' : '双剑' : '挥砍',
      damage: big ? max ? 80 : 44+6*(l-5) : 18+2*Math.min(l,4),
      speed: 100 / (big ? 1.45 : dual ? max ? .36 : .65-.06*(l-5) : .85),
      description: dual ? '每剑保留 26 点伤害，左右交替出击，升级提高攻速。' : big ? '挥砍更慢，用大范围重击扫过成群敌人。' : '自动瞄准最近的敌人，剑锋扫过沿途所有目标。',
      ultimate: dual ? '每命中 10 次，向存活目标追加 20 次乱斩。' : '每第三击改为回旋斩，扫过身边一整圈。'
    }
  }
  const burst = branch === 0, rocket = branch === 1
  const base = 4
  return {
    kind: 'fire' as const, range: fireRange, base, duration, lifetime: base*duration, max, burst, rocket,
    icon: burst ? max ? weaponIcons.orbit : weaponIcons.burst : rocket ? max ? weaponIcons.mortar : weaponIcons.rocket : weaponIcons.fire,
    name: burst ? max ? '环形连发' : '连发' : rocket ? max ? '迫击炮' : '火箭' : '火球',
    damage: rocket ? 13 : 9+l,
    speed: 100 / (burst ? max ? .55 : .75-.04*(l-5) : rocket ? .8 : 1-.05*l),
    count: rocket ? max ? 9 : l-2 : burst ? max ? 8 : 3+Math.floor((l-5)/2) : 1,
    blast: rocket ? 84*(max ? 2.2 : 1.2+.15*(l-5)) : burst ? 50 : 84,
    velocity: rocket && max ? 720 : 500,
    description: rocket ? max ? '锁定目标位置抛射，落地即爆炸，碎片向外散射。' : '每颗弹珠贡献一份爆炸伤害，命中后散开造成直接伤害。'
      : burst ? '每发重新瞄准最近目标，射击更频繁，爆炸范围缩小。' : '自动瞄准最近目标，命中时爆炸。',
    ultimate: rocket ? '累计 ' + chargeThreshold + ' 有效伤害，追加四炮，优先不同目标。' : '每轮环射 8 发，第三轮增至 24 发。'
  }
}
export type Profile = ReturnType<typeof profile>
