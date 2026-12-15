import player from './actors/player.json' with { type: 'json' }
import sword from './weapons/sword.json' with { type: 'json' }
import great from './weapons/great.json' with { type: 'json' }
import dual from './weapons/dual.json' with { type: 'json' }
import fire from './weapons/fire.json' with { type: 'json' }
import burst from './weapons/burst.json' with { type: 'json' }
import rocket from './weapons/rocket.json' with { type: 'json' }
import mob from './enemies/mob.json' with { type: 'json' }
import boss from './enemies/boss.json' with { type: 'json' }
import summons from './enemies/summons.json' with { type: 'json' }
import barrage from './enemies/barrage.json' with { type: 'json' }
import waves from './combat/waves.json' with { type: 'json' }
import arena from './combat/arena.json' with { type: 'json' }
import growth from './progression/growth.json' with { type: 'json' }
import pickup from './progression/pickup.json' with { type: 'json' }
import patrol from './exploration/patrol.json' with { type: 'json' }
import shop from './exploration/shop.json' with { type: 'json' }
import chest from './exploration/chest.json' with { type: 'json' }
import loot from './exploration/loot.json' with { type: 'json' }
import coins from './exploration/coins.json' with { type: 'json' }

// Keep the existing simulation interfaces independent of editor page boundaries.
export default {
  player: { ...player, ...arena },
  sword,
  great,
  dual,
  fire,
  burst,
  rocket,
  waves: { ...mob, ...waves },
  boss: { ...boss, ...summons, ...barrage },
  growth: { ...growth, ...pickup, ...coins },
  economy: { ...patrol, ...shop, ...chest, ...loot },
}
