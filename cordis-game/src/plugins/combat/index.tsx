import type { Context } from 'cordis'
import { Container, Graphics, type Ticker } from 'pixi.js'
import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { ReactNode } from 'react'
import type {} from '../canvas'
import { arena, createBattle, step, buildLabel, type UpgradeId, type Explorer, type Outcome, type Point } from './model'

export interface CombatResult { outcome: Outcome; stability: number }
export interface CombatSession { panel: ReactNode; dispose(): void }
export interface CombatService {
  mount(request: { explorer: Explorer; stability: number; roomId: string; build: readonly UpgradeId[] }, complete: (result: CombatResult) => void): CombatSession
}
declare module 'cordis' { interface Context { combat: CombatService } }

interface Hud { stability: number; remaining: number; outcome: Outcome | null }

function BattlePanel({ store, request, confirm }: {
  store: StoreApi<Hud>; request: { explorer: Explorer; roomId: string; build: readonly UpgradeId[] }; confirm: () => void
}) {
  const { stability, remaining, outcome } = useStore(store)
  return <>
    <header className="expedition-hud">
      <h1>局部遭遇 · {request.roomId}</h1>
      <div className="stats">
        <span>稳定值 <output aria-label="战斗稳定值">{stability}</output> / 100</span>
        <span>剩余敌人 <output aria-label="剩余敌人">{remaining}</output></span>
        <span>{request.explorer === 'A' ? '近战 · 范围斩击' : '远程 · 自动弹丸'}</span>
        <span>构筑 <output aria-label="战斗构筑">{buildLabel(request.build)}</output></span>
      </div>
    </header>
    <section className="expedition-actions">
      {outcome ? <>
        <strong role="status">{outcome === 'victory' ? '遭遇胜利' : '替身消散'}</strong>
        <button onClick={confirm}>{outcome === 'victory' ? '返回阵列' : '返回藏身处'}</button>
      </> : <p>WASD / 方向键移动，或点击战场移动。武器自动攻击，击败所有敌人结束遭遇。</p>}
    </section>
  </>
}

export const name = 'combat'
export const inject = ['canvas']

export function apply(ctx: Context) {
  const { app, view } = ctx.canvas
  let active: CombatSession | undefined
  const service: CombatService = {
    mount(request, complete) {
      if (active) throw new Error('An encounter is already mounted')
      const battle = createBattle(request.explorer, request.stability, request.build, request.roomId)
      const hud = createStore<Hud>()(() => ({ stability: battle.stability, remaining: battle.enemies.length, outcome: null }))
      const layer = new Container()
      const background = new Graphics().rect(0, 0, arena.width, arena.height)
        .fill(0x172438).stroke({ color: 0x64748b, width: 2 })
      const swing = new Graphics().circle(0, 0, arena.meleeRange).stroke({ color: 0x67e8f9, width: 4 })
      const player = new Graphics().circle(0, 0, arena.playerRadius).fill(0x67e8f9)
      layer.addChild(background, swing, player)
      const enemies = new Map<number, Graphics>()
      const bullets = new Map<number, Graphics>()
      const keys = new Set<string>()
      const movementKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
      let target: Point | null = null
      let disposed = false
      let confirmed = false
      const resetInput = () => { keys.clear(); target = null }
      const keydown = (event: KeyboardEvent) => {
        if (event.ctrlKey || event.metaKey || event.altKey || !movementKeys.has(event.code)) return
        event.preventDefault()
        keys.add(event.code); target = null
      }
      const keyup = (event: KeyboardEvent) => { keys.delete(event.code) }
      function layout() {
        const scale = Math.max(.01, Math.min((app.screen.width - 16) / arena.width, (app.screen.height - 190) / arena.height))
        layer.scale.set(scale)
        layer.position.set((app.screen.width - arena.width * scale) / 2, (app.screen.height - arena.height * scale) / 2 + 12)
      }
      const pointer = (event: PointerEvent) => {
        if (battle.outcome || (event.pointerType === 'mouse' && event.button !== 0)) return
        const rect = view.getBoundingClientRect()
        if (!rect.width || !rect.height) return
        const x = ((event.clientX - rect.left) * app.screen.width / rect.width - layer.x) / layer.scale.x
        const y = ((event.clientY - rect.top) * app.screen.height / rect.height - layer.y) / layer.scale.y
        if (x >= 0 && x <= arena.width && y >= 0 && y <= arena.height) target = { x, y }
      }
      function input(): Point {
        const x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
        const y = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'))
        if (keys.size || !target) return { x, y }
        const dx = target.x - battle.player.x, dy = target.y - battle.player.y
        const length = Math.hypot(dx, dy)
        if (length < 4) { target = null; return { x: 0, y: 0 } }
        return { x: dx / length, y: dy / length }
      }
      function draw() {
        player.position.set(battle.player.x, battle.player.y)
        player.alpha = battle.invulnerability > 0 ? .55 : 1
        swing.position.copyFrom(player.position)
        swing.visible = battle.swing > 0
        // Persistent graphics: update transforms, create/remove only on entity changes.
        for (const [id, graphic] of enemies) if (!battle.enemies.some(e => e.id === id)) { graphic.destroy(); enemies.delete(id) }
        for (const e of battle.enemies) {
          let graphic = enemies.get(e.id)
          if (!graphic) { graphic = new Graphics().circle(0, 0, arena.enemyRadius).fill(0xf97373); enemies.set(e.id, graphic); layer.addChild(graphic) }
          graphic.position.set(e.x, e.y)
          graphic.alpha = e.hp === 1 ? .6 : e.hp === 2 ? .82 : 1
        }
        for (const [id, graphic] of bullets) if (!battle.bullets.some(b => b.id === id)) { graphic.destroy(); bullets.delete(id) }
        for (const bullet of battle.bullets) {
          let graphic = bullets.get(bullet.id)
          if (!graphic) {
            const color = bullet.piercing ? 0xc084fc : bullet.kind === 'wave' ? 0x67e8f9 : 0xfacc15
            graphic = new Graphics()
            if (bullet.kind === 'wave') graphic.ellipse(0, 0, 5, 12).fill(color)
            else graphic.circle(0, 0, arena.bulletRadius).fill(color)
            if (bullet.piercing) graphic.circle(0, 0, bullet.kind === 'wave' ? 12 : 8).stroke({ color, width: 1.5 })
            graphic.rotation = Math.atan2(bullet.vy, bullet.vx)
            bullets.set(bullet.id, graphic)
            layer.addChild(graphic)
          }
          graphic.position.set(bullet.x, bullet.y)
        }
      }
      let width = -1, height = -1
      const tick = (ticker: Ticker) => {
        if (width !== app.screen.width || height !== app.screen.height) {
          width = app.screen.width; height = app.screen.height; layout()
        }
        if (document.hidden || battle.outcome) return
        // Use Pixi's existing clock, bounded substeps prevent long-frame tunneling.
        let remaining = Math.min(.1, Math.max(0, ticker.deltaMS / 1000))
        while (remaining > 1e-6 && !battle.outcome) {
          const dt = Math.min(remaining, 1 / 60)
          step(battle, input(), dt)
          remaining -= dt
        }
        draw()
        const before = hud.getState()
        if (before.stability !== battle.stability || before.remaining !== battle.enemies.length || before.outcome !== battle.outcome) {
          hud.setState({ stability: battle.stability, remaining: battle.enemies.length, outcome: battle.outcome })
        }
      }
      const session: CombatSession = {
        panel: <BattlePanel store={hud} request={request} confirm={() => {
          if (disposed || confirmed || !battle.outcome) return
          confirmed = true
          complete({ outcome: battle.outcome, stability: battle.stability })
        }}/>,
        dispose() {
          if (disposed) return
          disposed = true
          app.ticker.remove(tick)
          window.removeEventListener('keydown', keydown)
          window.removeEventListener('keyup', keyup)
          window.removeEventListener('blur', resetInput)
          document.removeEventListener('visibilitychange', resetInput)
          view.removeEventListener('pointerdown', pointer)
          layer.destroy({ children: true })
          if (active === session) active = undefined
        },
      }
      try {
        app.stage.addChild(layer)
        layout(); draw()
        window.addEventListener('keydown', keydown)
        window.addEventListener('keyup', keyup)
        window.addEventListener('blur', resetInput)
        document.addEventListener('visibilitychange', resetInput)
        view.addEventListener('pointerdown', pointer)
        app.ticker.add(tick)
        active = session
        return session
      } catch (error) {
        session.dispose()
        throw error
      }
    },
  }
  ctx.effect(() => () => active?.dispose(), 'combat.session')
  ctx.provide('combat', service)
}
