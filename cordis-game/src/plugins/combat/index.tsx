import type { Context } from 'cordis'
import { Container, Graphics, type Ticker } from 'pixi.js'
import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { ReactNode } from 'react'
import type {} from '../canvas'
import { arena, createBattle, step, type Explorer, type Outcome } from './model'
import { mountInput } from './input'

export interface CombatResult { outcome: Outcome; stability: number }
export interface CombatSession { panel: ReactNode; dispose(): void }
export interface CombatService {
  mount(request: { explorer: Explorer; stability: number; roomId: string }, complete: (result: CombatResult) => void): CombatSession
}
declare module 'cordis' { interface Context { combat: CombatService } }

interface Hud { stability: number; remaining: number; outcome: Outcome | null }

function BattlePanel({ store, request, confirm }: {
  store: StoreApi<Hud>; request: { explorer: Explorer; roomId: string }; confirm: () => void
}) {
  const { stability, remaining, outcome } = useStore(store)
  return <>
    <header className="expedition-hud">
      <h1>局部遭遇 · {request.roomId}</h1>
      <div className="stats">
        <span>稳定值 <output aria-label="战斗稳定值">{stability}</output> / 100</span>
        <span>剩余敌人 <output aria-label="剩余敌人">{remaining}</output></span>
        <span>{request.explorer === 'A' ? '近战 · 45° 挥砍' : '远程 · 最近敌人'}</span>
      </div>
    </header>
    <section className="expedition-actions">
      {outcome ? <>
        <strong role="status">{outcome === 'victory' ? '遭遇胜利' : '替身消散'}</strong>
        <button onClick={confirm}>{outcome === 'victory' ? '返回阵列' : '返回藏身处'}</button>
      </> : <p>WASD / 方向键移动，或点击战场移动。{request.explorer === 'A' ? '移动鼠标决定挥砍方向。' : '自动向最近敌人发射子弹。'} 击败所有敌人结束遭遇。</p>}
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
      const battle = createBattle(request.explorer, request.stability)
      const hud = createStore<Hud>()(() => ({ stability: battle.stability, remaining: battle.enemies.length, outcome: null }))
      const layer = new Container()
      const background = new Graphics().rect(0, 0, arena.width, arena.height)
        .fill(0x172438).stroke({ color: 0x64748b, width: 2 })
      const half = arena.meleeHalfAngle
      const swing = new Graphics().moveTo(0, 0)
        .lineTo(arena.meleeRange * Math.cos(half), -arena.meleeRange * Math.sin(half))
        .arc(0, 0, arena.meleeRange, -half, half).closePath()
        .fill({ color: 0x67e8f9, alpha: .28 }).stroke({ color: 0x67e8f9, width: 2 })
      const player = new Graphics().circle(0, 0, arena.playerRadius).fill(0x67e8f9)
      layer.addChild(background, swing, player)
      const enemies = new Map<number, Graphics>()
      const bullets = new Map<number, Graphics>()
      let controls: ReturnType<typeof mountInput> | undefined
      let disposed = false
      let confirmed = false
      function layout() {
        const scale = Math.max(.01, Math.min((app.screen.width - 16) / arena.width, (app.screen.height - 190) / arena.height))
        layer.scale.set(scale)
        layer.position.set((app.screen.width - arena.width * scale) / 2, (app.screen.height - arena.height * scale) / 2 + 12)
      }
      function draw() {
        player.position.set(battle.player.x, battle.player.y)
        player.alpha = battle.invulnerability > 0 ? .55 : 1
        swing.visible = battle.swing !== null
        if (battle.swing) {
          swing.position.set(battle.swing.origin.x, battle.swing.origin.y)
          swing.rotation = battle.swing.angle
        }
        // Persistent graphics: update transforms, create/remove only on entity changes.
        for (const [id, graphic] of enemies) if (!battle.enemies.some(e => e.id === id)) { graphic.destroy(); enemies.delete(id) }
        for (const e of battle.enemies) {
          let graphic = enemies.get(e.id)
          if (!graphic) { graphic = new Graphics().circle(0, 0, arena.enemyRadius).fill(0xf97373); enemies.set(e.id, graphic); layer.addChild(graphic) }
          graphic.position.set(e.x, e.y)
          graphic.alpha = e.hp === 1 ? .6 : 1
        }
        for (const [id, graphic] of bullets) if (!battle.bullets.some(b => b.id === id)) { graphic.destroy(); bullets.delete(id) }
        for (const bullet of battle.bullets) {
          let graphic = bullets.get(bullet.id)
          if (!graphic) { graphic = new Graphics().circle(0, 0, arena.bulletRadius).fill(0xfacc15); bullets.set(bullet.id, graphic); layer.addChild(graphic) }
          graphic.position.set(bullet.x, bullet.y)
        }
      }
      let width = -1, height = -1
      const tick = (ticker: Ticker) => {
        if (width !== app.screen.width || height !== app.screen.height) {
          width = app.screen.width; height = app.screen.height; layout()
        }
        if (document.hidden || battle.outcome || !controls) return
        const aim = controls.aim()
        // Use Pixi's existing clock, bounded substeps prevent long-frame tunneling.
        let remaining = Math.min(.1, Math.max(0, ticker.deltaMS / 1000))
        while (remaining > 1e-6 && !battle.outcome) {
          const dt = Math.min(remaining, 1 / 60)
          step(battle, controls.movement(battle.player), dt, aim)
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
          controls?.dispose()
          layer.destroy({ children: true })
          if (active === session) active = undefined
        },
      }
      try {
        app.stage.addChild(layer)
        layout(); draw()
        controls = mountInput(app, layer, view)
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
