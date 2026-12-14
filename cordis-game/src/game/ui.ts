import { createElement as h, type ReactNode } from 'react'
import type { GameNode } from './node.ts'
import { art } from './art.ts'
import { Expedition, items, patrol, prices, thresholds } from './expedition.ts'
import { profile, spinDuration, splitDuration, type Profile } from './profile.ts'
import type { Battle } from './battle.ts'

const div = (className: string,...children: ReactNode[])=>h('div',{className},...children)
const button = (label:ReactNode, onClick:()=>void, disabled=false, className='action')=>
  h('button',{type:'button',className,disabled,onClick},label)
const img = (src:string,alt='')=>h('img',{src,alt,draggable:false})
const title = (text:string)=>h('h2',null,text)
const hearts = (n: number) => h('div', {
  className: 'hearts', role: 'img', 'aria-label': `生命值 ${n} / 6`,
}, ...[0, 2, 4].map(i => h('span', { className: n >= i + 2 ? 'full' : n > i ? 'half' : '' })))
const pair = (a: string, b: string) => div('row', h('span', null, a), h('span', null, b))
export function menu(start:(hero:'A'|'B')=>void, materials:number) {
  return div('screen',div('menu',
    div('eyebrow','EXPEDITION    /    01'),h('h1',null,'空洞远征'),
    div('muted','选择本次远征的角色'),
    div('choices',...(['A','B'] as const).map(hero=>button(div('hero',
      img(art[hero].src),h('b',null,hero==='A'?'A　挥砍':'B　火球'),
      div('muted',hero==='A'?'鼠标指向 · 扇形近战':'自动索敌 · 范围爆炸')
    ),()=>start(hero),false,'card'))),
    div('muted','已带回材料　'+materials)))
}
function metrics(s: Profile,full: boolean) {
  const rows: ReactNode[] = []
  const add = (label:string, value:string|number) => rows.push(pair(label,String(value)))
  const fire = s.kind === 'fire'
  if (fire && s.rocket) add('爆炸伤害',s.damage*s.count)
  else add(fire?'每发伤害':'每击伤害',s.damage)

  add('攻击间隔', s.interval.toFixed(2)+' 秒')
  if (fire) {
    add(s.rocket?'碎片数量':'每轮发射',s.count)
    add('爆炸半径',Number(s.blast.toFixed(1)))
  } else {
    add('挥砍角度',Number((s.angle*s.duration).toFixed(1))+'°')
    add('每轮挥砍',s.dual?2:1)
  }
  add('索敌范围',Number(s.range.toFixed(1)))
  if (!full && fire) add(s.rocket?'每片伤害':'连发间隔',s.rocket?s.damage:'0.02 秒')
  if (full) {
    add('攻击速度',Number((100/s.interval).toFixed(1)))
    add('弹体存续',Number(s.lifetime.toFixed(3))+' 秒')
    add('存续倍率','× '+s.duration)
    if (fire) {
      add('弹体速度',s.velocity)
      if (s.burst) add('连发间隔','0.02 秒')
      if (s.rocket) {
        add('每片伤害',s.damage)
        add('碎片存续',splitDuration*s.duration+' 秒')
      }
    } else if (s.big && s.max) {
      add('回旋存续',spinDuration*s.duration+' 秒')
      add('回旋伤害','80 / 圈')
    }
  }
  return div('metrics',...rows)
}
function details(s:Profile,level:number) {
  return div('pause',div('eyebrow','战斗暂停'), div('route-name', img(s.icon), title(s.name+' · Lv. '+level)),
    div('description',s.description),metrics(s,true),
    level>=5 ? div('future',h('b',null,s.max?'超武效果':'Lv.10 解锁'),s.ultimate)
      : div('muted','Lv.5 战后选择进化路线'))
}
export function hud(b:Battle,r:Expedition,paused:boolean,toggle:()=>void) {
  return div('combat',div('hud',hearts(b.player.health.hp),
    div('gold',b.boss?'首领  '+b.boss.health.hp+' / '+b.boss.maxHp:'第 '+(b.waves.index+1)+' / '+(r.difficulty+2)+' 波'),
    div('stats','经验 '+b.pickups.xp+'　金币 '+b.pickups.gold),
    button(paused?'继续':'暂停',toggle,false,'small')),
    paused ? details(b.weapon.stats,r.level) : null,
    div('help','WASD 移动　·　'+(r.hero==='A'?'鼠标指向自动挥砍':'自动攻击最近目标')+'　·　Esc 暂停'))
}
export interface Controls {
  act: (fn:()=>void)=>void
  move: (x:number,y:number)=>void
  fight: ()=>void
  restart: ()=>void
  extract: ()=>void
}
function panel(r:Expedition,c:Controls) {
  const act=(fn:()=>void)=>()=>c.act(fn)
  const back=button('返回棋盘',act(()=>{r.room=null}),false,'quiet')
  const popup=(...kids:ReactNode[])=>div('scrim',div('panel',...kids))
  if (r.ended) return popup(title(r.ended),div('muted','清理 '+r.cleared+' 群　·　等级 '+r.level),
    div('gold','带回材料 × '+(r.ended==='撤离成功'?r.materials:0)),button('重新选角',c.restart))
  if (r.choosing) return div('scrim',div('evolution',
    div('eyebrow','LEVEL UP   /   LV. '+r.level),title('选择进化路线'),
    div('muted',r.note),div('routes',...([0,1] as const).map(i=>{
      const s=profile(r.hero,r.level,i,r.durationMultiplier)
      const final = profile(r.hero,10,i)
      return button(div('route-body',
        div('route-name',img(s.icon),h('strong',null,s.name)),
        div('description',s.description),metrics(s,false),
        div('future',h('b',null,img(final.icon),'Lv.10  '+final.name),s.ultimate),
        div('pick','选择'+s.name+'  →')
      ),act(()=>{r.branch=i}),false,'upgrade')
    }))))
  switch(r.room) {
    case 'mob':case 'boss': return popup(title(r.room==='mob'?'遭遇巡逻怪':'首领挑战'),
      div('muted',r.room==='mob'?'难度 '+r.difficulty+'　·　清空 '+(r.difficulty+2)+' 波敌人':'击败首领后可在原地撤离'),
      button('进入战斗',c.fight),button('模拟胜利 · P0-1',act(()=>r.simulate()),false,'quiet'))
    case 'chest':return popup(title('巡逻宝箱'),div('muted',r.note),
      button(r.credit>=r.cost?'开箱 · 消耗 '+r.cost+' 次清理':'再清理 '+(r.cost-r.credit)+' 群',act(()=>r.open()),r.credit<r.cost),back)
    case 'shop':return popup(title('补给商店 · '+r.gold+' 金币'),div('muted',r.note),
      button('恢复一颗心　'+prices.heal+' 金币',act(()=>r.buy('heal')),r.hearts===6||r.gold<prices.heal),
      button('同步率恢复 · 暂未开放',()=>{},true),
      button('材料 × 1　'+prices.material+' 金币',act(()=>r.buy('material')),r.gold<prices.material),back)
    case 'exit':return popup(title('撤离点'),div('muted','确认撤离将带回 '+r.materials+' 份材料，金币清零。'),button('确认撤离',c.extract),back)
    default:return null
  }
}
export function board(r:Expedition,c:Controls) {
  const p=r.pawn.position
  const cells=Array.from({length:36},(_,i)=>{
    const x=i%6+1,y=6-Math.floor(i/6)
    const near=Math.abs(x-p.x)+Math.abs(y-p.y)===1
    return h('button',{key:i,className:'tile '+((x+y)%2?'light':'dark')+(near?' near':''),
      'aria-label':x+','+y,onClick:()=>c.move(x-p.x,y-p.y)},near?'·':'')
  })
  const token=(node:GameNode,label:string,kind='')=>h('div',{className:'token '+kind,
    onClick:()=>c.move(node.position.x-p.x,node.position.y-p.y),style:{left:(node.position.x-1)*100/6+'%', bottom:(node.position.y-1)*100/6+'%'}},img(node.sprite.src,label))
  const marker=r.respawn?null:token(r.monster,'巡逻怪','mob')
  const next=patrol[(r.route+1)%patrol.length]
  return div('screen',div('layout',
    div('map',div('tiles',...cells),div('route'),
      token(r.shop,'商店'),token(r.chest,'宝箱'),token(r.gate,r.bossDead?'撤离点':'首领',r.bossDead?'':'boss'),
      marker,token(r.pawn,'玩家','pawn')),
    div('sidebar',div('eyebrow','EXPEDITION　/　'+String(r.step).padStart(3,'0')),
      title('棋盘远征'),div('row',div('weapon',img(profile(r.hero,r.level,r.branch,r.durationMultiplier).icon),r.weapon),hearts(r.hearts)),
      pair('Lv. '+r.level,'经验 '+r.xp+(r.level<10?' / '+thresholds[r.level]:'')),
      div('track',h('div',{style:{width:(r.level===10?100:r.xp/thresholds[r.level]*100)+'%'}})),
      pair('金币 '+r.gold,'材料 '+r.materials),pair('双倍池 '+r.reserve,'难度 '+r.difficulty),
      div('inventory',...items.map((label,i)=>pair(label,'× '+r.bag[i]))),
      div('gold','宝箱　'+(r.credit>=r.cost?'可开启':'还需清理 '+(r.cost-r.credit)+' 群')),
      div('muted',r.respawn?'巡逻怪 · '+r.respawn+' 步后重生':'巡逻下一格　('+next.x+', '+next.y+')'),
      div('note',r.note),div('muted',r.bossDead?'前往右上角撤离':'击败右上角首领，开启撤离点'))),panel(r,c))
}
