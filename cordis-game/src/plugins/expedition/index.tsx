import type { Context } from 'cordis'
import { createStore } from 'zustand/vanilla'
import type {} from '../gui'
import type {} from '../canvas'
import { initialState, reduce, type Command, type ExpeditionState } from './model'
import { mountMap } from './map'
import { ExpeditionPanel } from './panel'

export const name = 'expedition'
export const inject = ['gui', 'canvas']

export function apply(ctx: Context) {
  const { app } = ctx.canvas
  const gui = ctx.gui
  const store = createStore<ExpeditionState>()(() => initialState())
  const dispatch = (command: Command) => store.setState(state => reduce(state, command), true)
  ctx.effect(function* () {
    yield mountMap(app, store, dispatch)
    gui.render(<ExpeditionPanel store={store} dispatch={dispatch} />)
    yield () => gui.render(null)
  }, 'expedition.presentation')
}
