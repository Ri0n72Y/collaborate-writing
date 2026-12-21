import { profile } from './profile.ts'
import { Pickups } from './pickups.ts'
import { art } from './art.ts'
import { GameNode, Position } from './node.ts'
import { waveCount, wavePlan, xpValue } from './waves.ts'

export type Hero = 'A' | 'B'
export type Room = 'mob' | 'boss' | 'shop' | 'chest' | 'exit'
export type Result = { won: boolean; hearts: number; xp: number; gold: number; reserve: number; banked?:number }
export const signalRules = { initial:100, cost:5, wear:2, restore:20 }
export const prices = { heal: 2, signal: 2, material: 3 }
export const thresholds = [0,5,15,28,50,80,120,180,260,550]
export const patrol = [
  [2,2],[3,2],[4,2],[5,2],[5,3],[5,4],[5,5],[4,5],[3,5],[2,5],[2,4],[2,3],
].map(([x,y]) => new Position({x,y}))
export const branches = { A: ['巨剑','双剑'], B: ['连发','火箭'] }
export const items = ['测试物品','测试物品（稀有）','测试物品（唯一）']

export class Expedition {
  hero: Hero
  pawn: GameNode
  chest = new GameNode({x:1,y:6}, art.chest)
  shop = new GameNode({x:6,y:1}, art.shop)
  gate = new GameNode({x:6,y:6}, art.boss)
  monster = new GameNode(patrol[0], art.mob)
  upgradeFrom = 1
  victory?: { from:number; xp:number; gold:number; banked:number; boss:boolean; extras:string[] }
  get unopened() {
    let credit=this.credit, count=0
    for (let price=this.cost; credit>=price; price*=2) {
      credit-=price
      count++
    }
    return count
  }
  signal = signalRules.initial
  signalCap = signalRules.initial
  private visited = new Set(['1,1'])
  explored(x:number,y:number) { return this.visited.has(x+','+y) }
  step = 0
  route = 0
  respawn = 0
  bossDead = false
  cleared = 0
  credit = 0
  cost = 1
  durationMultiplier = 1
  hearts: number
  get maxHearts() { return this.hero==='A' ? 8 : 6 }
  gold = 0
  xp = 0
  reserve = 0
  materials = 0
  bag = [0,0,0]
  branch: 0 | 1 | null = null
  room: Room | null = null
  ended: '撤离成功' | '远征失败' | null = null
  note = '方向键或点击相邻格移动'
  constructor(hero: Hero) {
    this.hero = hero
    this.hearts = this.maxHearts
    this.pawn = new GameNode({x:1,y:1}, art[hero])
  }
  get level() { return thresholds.filter(v => this.xp >= v).length }
  get difficulty() { return this.cleared + 1 }
  get choosing() { return this.level >= 5 && this.branch === null && !this.ended }
  get weapon() { return profile(this.hero,this.level,this.branch,this.durationMultiplier).name }
  move(dx: number, dy: number) {
    if (this.victory || this.room || this.ended || this.choosing || Math.abs(dx)+Math.abs(dy) !== 1) return
    const p = this.pawn.position
    const x = p.x + dx, y = p.y + dy
    if (x < 1 || x > 6 || y < 1 || y > 6) return
    const next = patrol[(this.route+1)%patrol.length]
    const swap = !this.respawn && p.distance(next)===0 && this.monster.position.distance({x,y})===0
    p.x = x; p.y = y
    if (!this.explored(x,y)) {
      this.visited.add(x+','+y)
      this.signalCap = Math.max(0,this.signalCap-signalRules.wear)
      this.signal = Math.max(0,Math.min(this.signalCap,this.signal-signalRules.cost))
    }
    this.step++
    const on = (node: GameNode) => p.distance(node.position) === 0
    if (this.respawn) this.respawn--
    else if (!swap) {
      this.route = (this.route + 1) % patrol.length
      this.monster.position = new Position(next)
    }
    if (!this.respawn && on(this.monster)) this.room = 'mob'
    else if (on(this.chest)) this.room = 'chest'
    else if (on(this.shop)) this.room = 'shop'
    else if (on(this.gate)) this.room = this.bossDead ? 'exit' : 'boss'
    this.note = this.respawn ? '巡逻怪将在 ' + this.respawn + ' 步后返回' : '沿金色虚线截击巡逻怪'
  }
  private loot() {
    const r = Math.random(), i = r < .7 ? 0 : r < .95 ? 1 : 2
    this.bag[i]++
    return items[i]
  }
  open() {
    if (this.room !== 'chest' || this.credit < this.cost) return
    this.credit -= this.cost
    this.cost *= 2
    this.note = '宝箱 · ' + this.loot()
  }
  buy(key: keyof typeof prices) {
    if (this.room !== 'shop' || this.gold < prices[key]) return
    if (key === 'signal') {
      const gain = Math.min(signalRules.restore,this.signalCap-this.signal)
      if (gain <= 0) return
      this.signal += gain
      this.note = '同步率 +'+gain+'，当前 '+this.signal+' / '+this.signalCap
    } else if (key === 'heal') {
      if (this.hearts === this.maxHearts) return
      this.hearts = Math.min(this.maxHearts, this.hearts + 2)
      this.note = '恢复一颗心，最多回满'
    } else { this.materials++; this.note = '获得材料 × 1' }
    this.gold -= prices[key]
  }
  simulate() {
    const loot = new Pickups(this.reserve)
    if (this.room === 'mob') {
      for (let i = 0; i < waveCount(this.difficulty); i++) {
        const { count } = wavePlan(this.difficulty, i)
        for (let j = 0; j < count; j++) loot.takeKill(xpValue(this.difficulty))
      }
    }
    this.finish({won:true, hearts:this.hearts, xp:loot.xp, gold:loot.gold, reserve:loot.reserve})
  }
  finish(r: Result) {
    if (this.room !== 'mob' && this.room !== 'boss') return
    const boss = this.room === 'boss'
    this.room = null
    this.hearts = r.hearts
    if (!r.won) { this.ended = '远征失败'; return }
    const previous = this.level
    this.upgradeFrom=previous
    this.victory={from:previous,xp:r.xp,gold:r.gold,banked:r.banked ?? 0,boss,extras:[]}
    this.xp += r.xp; this.gold += r.gold; this.reserve = r.reserve
    this.note = '+' + r.xp + ' 经验 · +' + r.gold + ' 金币'
    if (this.level > previous) this.note += ' · Lv. ' + previous + ' → ' + this.level
    if (boss) {
      this.bossDead = true
      this.gate.sprite = art.exit
      this.room = 'exit'
    } else {
      this.cleared++; this.credit++; this.respawn = 5
      if (Math.random() < .5) this.victory.extras.push(this.loot())
      if (Math.random() < .5) { this.materials++; this.victory.extras.push('材料 +1') }
      for (const item of this.victory.extras) this.note += ' · '+item
    }
  }
}
