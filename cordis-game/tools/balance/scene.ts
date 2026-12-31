import { Context } from 'cordis'
import * as canvas from '../../src/plugins/canvas/index.ts'
import { Battle } from '../../src/game/battle.ts'
import { Expedition, type Hero } from '../../src/game/expedition.ts'
import { loadView } from '../../src/game/view.ts'
import { waveCount } from '../../src/game/waves.ts'
import balance from '../../balance/index.ts'

type Trial = {
  room: 'mob' | 'boss'
  hero: Hero
  level: number
  difficulty: number
  scale: number
  count?: number
  start: number
  invincible: boolean
  slots: {hero:Hero, branch:0 | 1 | null, level:number}[]
}

const trial = (window.frameElement as HTMLIFrameElement & {trial:Trial}).trial
const hud = document.querySelector('#hud')!
const pause = document.querySelector<HTMLButtonElement>('#pause')!
const leave = document.querySelector<HTMLButtonElement>('#leave')!
const speed = document.querySelector<HTMLSelectElement>('#speed')!

function encounter() {
  const run = new Expedition(trial.hero)
  run.room = trial.room
  run.xp = balance.growth.thresholds[trial.level-1]
  run.cleared = trial.difficulty-1
  const normal = trial.room === 'mob'
  const count = trial.count ?? waveCount(trial.difficulty)
  if (normal && trial.start > count) throw new Error('起始波超过总波数 ' + count)
  const battle = new Battle(run, {
    loadout:trial.slots.map(slot => ({...slot, durationMultiplier:run.durationMultiplier})),
    healthScale:trial.scale,
    waveCount:normal ? count : undefined,
    startWave:normal ? trial.start : undefined,
  })
  if (trial.invincible) battle.player.health.invulnerable = Infinity
  return battle
}

async function apply(ctx: Context, battle: Battle) {
  const app = ctx.canvas.app
  const renderer = await loadView(app)
  const held = new Set<string>()
  let paused = false, elapsed = 0, nextHud = 0
  const axis = (a:string,b:string) => Number(held.has(a) || held.has(b))
  const toggle = () => {
    paused = !paused
    pause.textContent = paused ? '继续' : '暂停'
    window.focus()
  }
  function key(event:KeyboardEvent) {
    if (event.code.startsWith('Arrow')) event.preventDefault()
    if (event.type === 'keyup') { held.delete(event.code); return }
    if (event.repeat) return
    if (event.code === 'Escape') toggle()
    if (event.code === 'KeyE' && !paused) battle.leave()
    held.add(event.code)
  }
  function blur() { held.clear() }
  function tick() {
    if (paused || battle.result) return
    elapsed += Math.min(.1,app.ticker.deltaMS/1000)*Number(speed.value)
    const move = {
      x:axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft'),
      y:axis('KeyS','ArrowDown')-axis('KeyW','ArrowUp'),
    }
    while (elapsed >= 1/60 && !battle.result) {
      battle.update(1/60,move)
      elapsed -= 1/60
    }
    renderer.draw(battle)
    refreshHud()
  }
  function refreshHud() {
    if (battle.time < nextHud && !battle.result) return
    nextHud = battle.time + .1
    const state = battle.result ? (battle.result.won ? '胜利' : '失败') :
      battle.gathering !== undefined ? '拾取与回收' :
      battle.boss ? '首领 ' + battle.boss.health.hp + '/' + battle.boss.maxHp :
      '第 ' + (battle.waves.index+1) + '/' + battle.waves.count + ' 波'
    hud.textContent = [state, battle.time.toFixed(1)+' 秒',
      trial.invincible ? '无敌' : battle.player.health.hp/2+' 心',
      '敌人 '+battle.enemies.length,'经验 '+battle.pickups.xp,'金币 '+battle.pickups.gold].join('　')
    pause.disabled = !!battle.result
    leave.hidden = !!battle.result || (battle.survivalLeft !== 0 && !battle.gathering)
  }
  ctx.effect(() => {
    document.querySelector('#stats')!.textContent = battle.weapons.map(({stats:s},i) =>
      s.name+' Lv.'+trial.slots[i].level+' · 伤害 '+s.damage+' × '+s.count).join('　/　')
    pause.onclick = toggle
    leave.onclick = () => { if (!paused) battle.leave() }
    window.addEventListener('keydown',key)
    window.addEventListener('keyup',key)
    window.addEventListener('blur',blur)
    app.ticker.add(tick)
    window.focus()
    return () => {
      app.ticker.remove(tick)
      window.removeEventListener('keydown',key)
      window.removeEventListener('keyup',key)
      window.removeEventListener('blur',blur)
      renderer.dispose()
    }
  })
}

const ctx = new Context()
window.addEventListener('pagehide', () => void ctx.fiber.dispose(), {once:true})
async function start() {
  const battle = encounter()
  const engine = ctx.plugin(canvas)
  await engine
  if (!engine.isReady) throw new Error('无法初始化 WebGL')
  const scene = ctx.plugin({name:'battle-test', inject:['canvas'], apply:(ctx:Context) => apply(ctx,battle)})
  await scene
  if (!scene.isReady) throw new Error('战斗初始化失败，请检查波次与资源')
}
start().catch(error => {
  hud.textContent = error.message
  void ctx.fiber.dispose()
})
