import { createElement as h, type ReactNode } from 'react'
import type { GameNode } from './node.ts'
import { art } from './art.ts'
import { Expedition, items, patrol, prices, signalRules, thresholds } from './expedition.ts'
import { profile, spinDuration, splitDuration, type Profile } from './profile.ts'
import { waveCount } from './waves.ts'
import { immunitySeconds } from './node.ts'
import { moveSpeed, type Battle } from './battle.ts'

function focusDefault(node:HTMLDivElement|null) {
  if (!node || node.contains(document.activeElement)) return
  const options=Array.from(node.querySelectorAll<HTMLButtonElement>('button:enabled'))
  const first=options.find(b=>b.textContent==='继续') ?? options[0]
  first?.focus({preventScroll:true})
}
const div = (className: string,...children: ReactNode[])=>h('div',{className,ref:className==='menu'||className==='scrim'?(node:HTMLDivElement|null)=>focusDefault(node):undefined},...children)
const button = (label:ReactNode, onClick:()=>void, disabled=false, className='action')=>
  h('button',{type:'button',className,disabled,onClick},label)
const img = (src:string,alt='')=>h('img',{src,alt,draggable:false})
const title = (text:string)=>h('h2',null,text)
const hearts = (n: number,max:number) => h('div', {
  className: 'hearts', role: 'img', 'aria-label': `生命值 ${n/2} / ${max/2} 心`,
}, ...Array.from({length:max/2},(_,i)=>2*i).map(i => h('span', { className: n >= i + 2 ? 'full' : n > i ? 'half' : '' })))
const pair = (a: string, b: string) => div('row', h('span', null, a), h('span', null, b))
export function menu(start:(hero:'A'|'B')=>void, materials:number) {
  return div('screen',div('menu',
    div('eyebrow','EXPEDITION    /    01'),h('h1',null,'空洞远征'),
    div('muted','选择本次远征的角色'),
    div('choices',...(['A','B'] as const).map(hero=>button(div('hero',
      img(art[hero].src),h('b',null,hero==='A'?'A　挥砍':'B　火球'),
      div('muted',hero==='A'?'自动索敌 · 扇形近战':'自动索敌 · 范围爆炸')
    ),()=>start(hero),false,'card'))),
    div('muted','已带回材料　'+materials),div('muted','方向键选择 · 回车确认 · Esc 菜单'),div('muted','手柄　左摇杆 / 十字键移动　A 确认　B 返回　X 撤离　Start 菜单')))
}
function changes(before:Profile,after:Profile) {
  const rows:ReactNode[]=[]
  function compare(label:string,from:number,to:number,unit='') {
    if (Math.abs(from-to)<1e-6) return
    const fmt=(v:number)=>String(Number(v.toFixed(2)))
    rows.push(div('row',h('span',null,label),
      h('span',null,fmt(from),' → ',h('b',{className:to>from?'gain':'loss'},fmt(to)+unit))))
  }
  const damage=(s:Profile)=>s.kind==='fire' && s.rocket ? s.damage*s.count : s.damage
  compare(after.kind==='fire'?'爆炸伤害':'每击伤害',damage(before),damage(after))
  compare('攻击速度',before.speed/100,after.speed/100,' 次/秒')
  compare('索敌范围',before.range,after.range)
  compare('弹体数量',before.count,after.count)
  if (before.kind==='fire' && after.kind==='fire') {
    compare('爆炸半径',before.blast,after.blast)
    compare('弹体速度',before.velocity,after.velocity)
  }
  if (!before.max && after.max) rows.push(div('future',h('b',null,'解锁 · '+after.name),after.ultimate))
  return rows.length ? div('metrics changes',...rows) : null
}
function metrics(s: Profile) {
  const rows: ReactNode[] = []
  const add = (label:string, value:string|number) => rows.push(pair(label,String(value)))
  const fire = s.kind === 'fire'
  if (fire && s.rocket) add('爆炸伤害',s.damage+' × '+s.count+' = '+s.damage*s.count)
  else add(fire?'每发伤害':'每击伤害',s.damage)

  add('攻击速度',Number((s.speed/100).toFixed(2))+' 次/秒')
  add('弹体数量',s.count)
  add('弹体持续时间',Number(s.lifetime.toFixed(3))+' 秒')
  if (fire) {
    add('爆炸半径',Number(s.blast.toFixed(1)))
  }
  add('索敌范围',Number(s.range.toFixed(1)))
  add('持续倍率','× '+s.duration)
  if (fire) {
    add('弹体速度',s.velocity)
    if (s.rocket) {
      add('每片伤害',s.damage)
      add('碎片持续时间',splitDuration*s.duration+' 秒')
    }
  } else if (s.big && s.max) {
    add('回旋持续时间',spinDuration*s.duration+' 秒')
    add('回旋伤害','80 / 圈')
  }
  return div('metrics',...rows)
}
function details(r:Expedition,c:Controls,b?:Battle) {
  if (c.confirming) return div('scrim',div('panel',title('结束本次远征？'),
    div('muted','尚未撤离的收获将丢失。'),button('取消',c.confirm),button('确认回到标题',c.restart,false,'quiet')))
  const s=b?.weapon.stats ?? profile(r.hero,r.level,r.branch,r.durationMultiplier)
  return div('scrim',div('pause',
    div('eyebrow',b?'战斗暂停':'探索暂停'),
    div('route-name',img(s.icon),title(s.name+' · Lv. '+r.level)),
    div('description',s.description),
    div('attributes',div('metrics',
      pair('生命值',((b?.player.health.hp ?? r.hearts)/2)+' / '+r.maxHearts/2+' 心'),
      pair('移动速度',moveSpeed+' / 秒'),
      pair('受击无敌',immunitySeconds+' 秒'),
      pair('经验',String(r.xp+(b?.pickups.xp ?? 0))),
      pair('金币',String(r.gold+(b?.pickups.gold ?? 0))),
      pair('双倍经验池',String(b?.pickups.reserve ?? r.reserve))),
      metrics(s)),
    r.level>=5 ? div('future',h('b',null,s.max?'超武效果':'Lv.10 解锁'),s.ultimate)
      : div('muted','Lv.5 战后选择进化路线'),
    div('row',button('回到标题',c.confirm,false,'quiet'),button('继续',c.toggle))))
}
export function hud(b:Battle,r:Expedition,paused:boolean,c:Controls) {
  const boss=b.boss
  const remaining=b.gathering, left=b.survivalLeft
  return div('combat',div('hud',hearts(b.player.health.hp,r.maxHearts),
    remaining!==undefined?div('gold',remaining?'清场完成':'经验回收'):boss?null:div('gold','第 '+(b.waves.index+1)+' / '+waveCount(r.difficulty)+' 波'),
    div('stats',remaining===0?'双倍经验池 +'+b.pickups.uncollected:'经验 '+b.pickups.xp+'　金币 '+b.pickups.gold),
    button('暂停',c.toggle,paused,'small')),
    remaining!==undefined ? div('hud gather',
      remaining ? h('strong',null,'拾取时间 · '+Math.ceil(remaining)+' 秒') : '正在回收经验球',
      remaining ? button('提前撤离  E / X',c.leave,paused,'small') : null) :
    boss ? div('boss-health',
      h('progress',{max:boss.maxHp,value:boss.health.hp,'aria-label':'首领生命值'}),
      h('strong',null,'首领  '+boss.health.hp+' / '+boss.maxHp)) :
      left===0 ? div('hud gather',h('strong',null,'已坚守 20 秒'),button('撤离  E / X',c.leave,paused,'small')) :
      left!==undefined ? div('help','末波 · 再坚持 '+left+' 秒可撤离') :
      div('help','WASD 移动　·　自动攻击最近目标　·　Esc 暂停'),
    paused ? details(r,c,b) : null)
}
export interface Controls {
  confirming:boolean
  confirm:()=>void
  leave: ()=>void
  toggle: ()=>void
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
  const win=r.victory
  if (win) {
    const next=thresholds[r.level], floor=thresholds[r.level-1]
    const weapon=profile(r.hero,r.choosing?4:r.level,r.branch,r.durationMultiplier)
    const previous=profile(r.hero,win.from,r.branch,r.durationMultiplier)
    const badge=r.level===10 && win.from<10 ? '超武觉醒' : win.from<r.level ? '等级提升' : '战斗胜利'
    return div('scrim',div('victory',
      div('eyebrow',win.boss?'首领击破':'遭遇战胜利　 /　难度 '+r.cleared),
      div('route-name',img(weapon.icon),title(badge)),
      div('level',win.from<r.level ? 'Lv. '+win.from+'  →  Lv. '+r.level : 'Lv. '+r.level),
      changes(previous,weapon),
      r.choosing ? div('gold','下一步选择进化路线，查看分支属性变化') : null,
      div('track',h('div',{style:{width:(next?100*(r.xp-floor)/(next-floor):100)+'%'}})),
      div('muted',next?'距离下一级还差 '+(next-r.xp)+' 经验':weapon.name+' · 已达最高等级'),
      div('rewards',pair('获得经验','+'+win.xp),pair('获得金币','+'+win.gold),
        pair('回收累积','+'+win.banked),
        ...win.extras.map(x=>div('gold',x))),
      button(r.choosing?'选择进化路线':win.boss?'前往撤离点':'返回棋盘',act(()=>{r.victory=undefined}))))
  }
  if (r.choosing) return div('scrim',div('evolution',
    div('eyebrow','LEVEL UP   /   LV. '+r.level),title('选择进化路线'),
    div('muted','与本场战斗前的属性对比'),div('routes',...([0,1] as const).map(i=>{
      const s=profile(r.hero,r.level,i,r.durationMultiplier)
      const final = profile(r.hero,10,i)
      return button(div('route-body',
        div('route-name',img(s.icon),h('strong',null,s.name)),
        div('description',s.description),changes(profile(r.hero,Math.min(4,r.upgradeFrom),null,r.durationMultiplier),s),
        div('future',h('b',null,img(final.icon),'Lv.10  '+final.name),s.ultimate),
        div('pick','选择'+s.name+'  →')
      ),act(()=>{r.branch=i}),false,'upgrade')
    }))))
  switch(r.room) {
    case 'mob':case 'boss': return popup(title(r.room==='mob'?'遭遇巡逻怪':'首领挑战'),
      div('muted',r.room==='mob'?'难度 '+r.difficulty+'　·　清空 '+waveCount(r.difficulty)+' 波敌人':'击败首领后可在原地撤离'),
      button('进入战斗',c.fight),button('模拟胜利 · P0-1',act(()=>r.simulate()),false,'quiet'))
    case 'chest':return popup(title('巡逻宝箱'),div('muted',r.note),
      button(r.credit>=r.cost?'开箱 · 消耗 '+r.cost+' 次清理':'再清理 '+(r.cost-r.credit)+' 群',act(()=>r.open()),r.credit<r.cost),back)
    case 'shop':return popup(title('补给商店 · '+r.gold+' 金币'),div('muted',r.note),
      button('恢复一颗心　'+prices.heal+' 金币',act(()=>r.buy('heal')),r.hearts===r.maxHearts||r.gold<prices.heal),
      button('同步率 +'+Math.min(signalRules.restore,r.signalCap-r.signal)+'　'+prices.signal+' 金币',act(()=>r.buy('signal')),r.signal>=r.signalCap||r.gold<prices.signal),
      button('材料 × 1　'+prices.material+' 金币',act(()=>r.buy('material')),r.gold<prices.material),back)
    case 'exit':return popup(title('撤离点'),div('muted','确认撤离将带回 '+r.materials+' 份材料，金币清零。'),button('确认撤离',c.extract),back)
    default:return null
  }
}
export function board(r:Expedition,c:Controls,paused:boolean) {
  const p=r.pawn.position
  const cells=Array.from({length:36},(_,i)=>{
    const x=i%6+1,y=6-Math.floor(i/6)
    const near=Math.abs(x-p.x)+Math.abs(y-p.y)===1
    const seen=r.explored(x,y)
    return h('button',{key:i,title:seen?'已探索 · 免费通行':'首次进入 · 同步率 −'+signalRules.cost+'，上限 −'+signalRules.wear,className:'tile '+(seen?'visited ':'')+((x+y)%2?'light':'dark')+(near?' near':''),
      'aria-label':x+','+y,onClick:()=>c.move(x-p.x,y-p.y)},near?'·':'')
  })
  const token=(node:GameNode,label:string,kind='',badge?:ReactNode)=>h('div',{className:'token '+kind,
    onClick:()=>c.move(node.position.x-p.x,node.position.y-p.y),style:{left:(node.position.x-1)*100/6+'%', bottom:(node.position.y-1)*100/6+'%'}},img(node.sprite.src,label),badge)
  const marker=r.respawn ? token(r.monster,'巡逻怪残影','fallen'+(p.distance(r.monster.position)===0?' shared':''),
    h('b',null,r.respawn+' 步复活')) : token(r.monster,'巡逻怪','mob')
  const next=patrol[(r.route+1)%patrol.length]
  return div('screen',h('div',{className:'layout',inert:paused||!!r.victory||!!r.room||!!r.ended||r.choosing},
    div('map',div('tiles',...cells),div('route'),
      token(r.shop,'商店'),token(r.chest,'宝箱','chest',r.unopened ? h('b',{'aria-label':'可开宝箱 '+r.unopened+' 次'},r.unopened) : null),token(r.gate,r.bossDead?'撤离点':'首领',r.bossDead?'':'boss'),
      marker,token(r.pawn,'玩家','pawn')),
    div('sidebar',div('eyebrow','EXPEDITION　/　'+String(r.step).padStart(3,'0')),
      div('row',title('棋盘远征'),button('Esc 菜单',c.toggle,false,'small')),div('row',div('weapon',img(profile(r.hero,r.level,r.branch,r.durationMultiplier).icon),r.weapon),hearts(r.hearts,r.maxHearts)),
      pair('Lv. '+r.level,'经验 '+r.xp+(r.level<10?' / '+thresholds[r.level]:'')),
      div('track',h('div',{style:{width:(r.level===10?100:r.xp/thresholds[r.level]*100)+'%'}})),
      pair('金币 '+r.gold,'材料 '+r.materials),pair('双倍池 '+r.reserve,'难度 '+r.difficulty),
      pair('同步率',r.signal+' / '+r.signalCap),
      div('muted',r.signal===0?'信号中断 · 仍可探索和撤离':'新格 −'+signalRules.cost+' · 上限 −'+signalRules.wear+' · ✓ 免费'),
      div('inventory',...items.map((label,i)=>pair(label,'× '+r.bag[i]))),
      div('gold','宝箱　'+(r.credit>=r.cost?'可开启':'还需清理 '+(r.cost-r.credit)+' 群')),
      div('muted',r.respawn?'巡逻怪 · '+r.respawn+' 步后重生':'巡逻下一格　('+next.x+', '+next.y+')'),
      div('note',r.note),div('muted',r.bossDead?'前往右上角撤离':'击败右上角首领，开启撤离点'))),paused ? details(r,c) : panel(r,c))
}
