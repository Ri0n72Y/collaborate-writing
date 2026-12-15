import balance from '../../balance.json' with { type: 'json' }
import { weaponIcons } from './art.ts'
import type { Hero } from './expedition.ts'

const { sword, great, dual: twin, fire, burst: volley, rocket: shell } = balance

export const fireRange = fire.range
export const spinDuration = sword.spin
export const chargeThreshold = shell.charge
export const splitDuration = shell.life

// Combat and UI read the same snapshot, including optional lifetime modifiers.
export function profile(hero: Hero, level: number, branch: 0 | 1 | null, duration = 1) {
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid lifetime multiplier')
  const l = level, max = l === 10
  if (hero === 'A') {
    const big = branch === 0, dual = branch === 1
    const travel = dual ? twin.travel : 0
    const range = travel + sword.reach * (big ? max ? great.maxScale : great.scale + great.growth*(l-5) : 1 + sword.growth*Math.min(l-1,3))
    const base = spinDuration
    const angularSpeed = (big ? max ? great.maxAngle : great.angle : dual ? twin.angle : sword.angle) * Math.PI / (180*base)
    return {
      kind: 'sweep' as const, range, travel, angularSpeed, count: dual ? 2 : 1, base, duration, lifetime: base*duration, max, dual, big,
      icon: big ? max ? weaponIcons.spin : weaponIcons.greatsword : dual ? max ? weaponIcons.flurry : weaponIcons.twin : weaponIcons.slash,
      name: big ? max ? great.ultimateName : great.name : dual ? max ? twin.ultimateName : twin.name : sword.name,
      damage: big ? max ? great.final : great.damage+great.gain*(l-5) : sword.base+sword.gain*Math.min(l,4),
      speed: 100 / (big ? great.interval : dual ? max ? twin.fast : twin.interval-twin.gain*(l-5) : sword.interval),
      description: dual ? twin.description.replace('{damage}', String(sword.base+4*sword.gain)) : big ? great.description : sword.description,
      ultimate: dual
        ? twin.effect.replace('{hits}', String(twin.hits)).replace('{strikes}', String(twin.strikes))
        : great.effect.replace('{every}', String(great.every))
    }
  }
  const burst = branch === 0, rocket = branch === 1
  const base = fire.life
  return {
    kind: 'fire' as const, range: fireRange, base, duration, lifetime: base*duration, max, burst, rocket,
    icon: burst ? max ? weaponIcons.orbit : weaponIcons.burst : rocket ? max ? weaponIcons.mortar : weaponIcons.rocket : weaponIcons.fire,
    name: burst ? max ? volley.ultimateName : volley.name : rocket ? max ? shell.ultimateName : shell.name : fire.name,
    damage: rocket ? shell.damage : fire.base+fire.gain*l,
    speed: 100 / (burst ? max ? volley.fast : volley.interval-volley.gain*(l-5) : rocket ? shell.interval : fire.interval-fire.step*l),
    count: rocket ? max ? shell.final : shell.count+l-5 : burst ? max ? volley.ring : volley.count+Math.floor((l-5)/volley.levels) : 1,
    blast: rocket ? fire.blast*(max ? shell.maxScale : shell.scale+shell.gain*(l-5)) : burst ? volley.blast : fire.blast,
    velocity: rocket && max ? shell.velocity : fire.velocity,
    description: rocket ? max ? shell.ultimateDescription : shell.description : burst ? volley.description : fire.description,
    ultimate: rocket
      ? shell.effect.replace('{charge}', String(chargeThreshold)).replace('{shots}', String(shell.shots))
      : volley.effect.replace('{ring}', String(volley.ring)).replace('{every}', String(volley.every))
          .replace('{total}', String(volley.ring+volley.extra))
  }
}
export type Profile = ReturnType<typeof profile>
