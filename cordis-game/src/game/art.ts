import type { SpriteComponent } from './node.ts'

function icon(file: string, size: number): SpriteComponent {
  return { src: '/art/' + file, size }
}

export const art = {
  field: icon('field.svg', 2016), room: icon('room.svg',960), arrow: icon('arrow.svg',22),
  A: icon('sword.svg', 48), B: icon('flame.svg', 48),
  chest: icon('chest.svg', 62), shop: icon('shop.svg', 64),
  boss: icon('boss.svg', 96), exit: icon('exit.svg', 68),
  mob: icon('mob.svg', 36), guard: icon('guard.svg', 42),
  orb: icon('orb.svg', 13), gold: icon('gold.svg', 17),
  fire: icon('fire.svg', 22), bullet: icon('bullet.svg', 17),
  burst: icon('burst.svg', 90), edges: [30,60,100,120].map(a=>icon('edge'+a+'.svg',100)),
  slash: icon('slash.svg', 44), ring: icon('ring.svg', 100),
}
