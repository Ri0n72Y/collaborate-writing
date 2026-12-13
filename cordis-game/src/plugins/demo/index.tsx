import type { Context } from 'cordis'
import { Graphics } from 'pixi.js'
import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type {} from '../gui'
import type {} from '../canvas'

interface DemoState {
  x: number
  setX(x: number): void
}

function Panel({ store }: { store: StoreApi<DemoState> }) {
  const x = useStore(store, state => state.x)
  const setX = useStore(store, state => state.setX)
  return <section className="panel">
    <h1>Cordis · GUI + Canvas</h1>
    <label htmlFor="position">位置：<output>{x}</output>%</label>
    <input id="position" type="range" min={0} max={100} value={x}
      onChange={event => setX(Number(event.currentTarget.value))} />
    <button type="button" onClick={() => setX(50)}>复位</button>
    <p>滑动或点击画布，检查 React 与 Pixi 是否读取同一份状态。</p>
  </section>
}

export const name = 'demo'
export const inject = ['gui', 'canvas']

export function apply(ctx: Context) {
  const { app, view } = ctx.canvas
  const gui = ctx.gui
  const store = createStore<DemoState>()(set => ({
    x: 50,
    setX: x => set({ x: Math.max(0, Math.min(100, Math.round(x))) }),
  }))

  ctx.effect(function* () {
    const marker = new Graphics().circle(0, 0, 20).fill(0x64d8cb)
    app.stage.addChild(marker)
    yield () => marker.destroy()

    // One direct read per frame; no Cordis lookups or React state updates in the loop.
    const draw = () => {
      marker.x = 20 + Math.max(0, app.screen.width - 40) * store.getState().x / 100
      marker.y = app.screen.height / 2
    }
    draw()
    app.ticker.add(draw)
    yield () => { app.ticker.remove(draw) }

    const pointer = (event: PointerEvent) => {
      const rect = view.getBoundingClientRect()
      if (rect.width > 0) store.getState().setX((event.clientX - rect.left) / rect.width * 100)
    }
    view.addEventListener('pointerdown', pointer)
    yield () => view.removeEventListener('pointerdown', pointer)

    gui.render(<Panel store={store} />)
    yield () => gui.render(null)
  }, 'demo.scene')
}
