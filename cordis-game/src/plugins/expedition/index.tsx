import type { Context } from 'cordis'
import { createStore } from 'zustand/vanilla'
import type {} from '../gui'
import type {} from '../canvas'
import type { CombatSession } from '../combat'
import { initialState, reduce, type Command, type ExpeditionState } from './model'
import { mountMap } from './map'
import { ExpeditionPanel } from './panel'

export const name = 'expedition'
export const inject = ['gui', 'canvas', 'combat']

export function apply(ctx: Context) {
  const { app } = ctx.canvas
  const { gui, combat } = ctx
  const store = createStore<ExpeditionState>()(() => initialState())
  const dispatch = (command: Command) => store.setState(state => reduce(state, command), true)
  ctx.effect(function* () {
    yield mountMap(app, store, dispatch)
    let active: { room: string; session: CombatSession } | undefined
    let showingExpedition = false
    const reconcile = () => {
      const run = store.getState().run
      const room = run?.encounter
      if (active && active.room === room) return
      active?.session.dispose()
      active = undefined
      if (run && room) {
        showingExpedition = false
        const session = combat.mount({ explorer: run.explorer, stability: run.stability, roomId: room, build: run.build }, result => {
          dispatch({ type: 'resolve', roomId: room, ...result })
        })
        active = { room, session }
        gui.render(session.panel)
      } else if (!showingExpedition) {
        showingExpedition = true
        gui.render(<ExpeditionPanel store={store} dispatch={dispatch}/>)
      }
    }
    const unsubscribe = store.subscribe(reconcile)
    yield () => { unsubscribe(); active?.session.dispose(); gui.render(null) }
    reconcile()
  }, 'expedition.presentation')
}
