import { Container, Graphics, Text, type Application } from 'pixi.js'
import type { StoreApi } from 'zustand/vanilla'
import { neighbors, visibleRooms, roomLabel, type ExpeditionState, type Command } from './model'

// A low-frequency map; redraw only when its data or viewport changes.
export function mountMap(app: Application, store: StoreApi<ExpeditionState>, dispatch: (command: Command) => void) {
  const layer = new Container()
  app.stage.addChild(layer)
  let width = -1
  let height = -1

  function draw(state = store.getState()) {
    width = app.screen.width
    height = app.screen.height
    for (const child of layer.removeChildren()) child.destroy({ children: true })
    const run = state.run
    if (!run || run.encounter) return
    const size = Math.max(28, Math.min(96, (width - 24) / 4, (height - 300) / 3))
    const px = (x: number) => width / 2 + (x - 1.5) * size
    const py = (y: number) => height / 2 + (y - 1) * size
    const visible = visibleRooms(run)
    const adjacent = new Set(neighbors(run.position).map(r => r.id))
    const known = new Set(run.visited)
    const links = new Graphics()
    for (const a of visible) for (const b of visible) {
      if (a.id >= b.id || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) continue
      if (!(known.has(a.id) && known.has(b.id)) && a.id !== run.position && b.id !== run.position) continue
      links.moveTo(px(a.x), py(a.y)).lineTo(px(b.x), py(b.y))
    }
    links.stroke({ color: 0x64748b, width: 2 })
    layer.addChild(links)
    for (const room of visible) {
      const visited = known.has(room.id)
      const current = room.id === run.position
      const reachable = adjacent.has(room.id)
      const claimed = run.claimed.includes(room.id) || run.cleared.includes(room.id)
      const side = size * .75
      const tile = new Graphics()
        .roundRect(-side / 2, -side / 2, side, side, 7)
        .fill(current ? 0x155e75 : visited ? 0x243449 : 0x192333)
        .stroke({ color: current ? 0x67e8f9 : reachable ? 0x94a3b8 : 0x475569, width: current ? 3 : 1.5 })
      tile.position.set(px(room.x), py(room.y))
      if (reachable) {
        tile.eventMode = 'static'
        tile.cursor = 'pointer'
        tile.on('pointertap', () => dispatch({ type: 'move', id: room.id }))
      }
      layer.addChild(tile)
      const text = new Text({
        text: size < 54 ? (visited ? room.id : '?') : (room.id + '\n' + (visited ? roomLabel[room.kind] + (claimed ? ' ✓' : '') : '?')),
        style: { fill: 0xe2e8f0, fontSize: Math.min(15, size / 4), align: 'center' },
      })
      text.anchor.set(.5)
      text.position.copyFrom(tile.position)
      text.eventMode = 'none'
      layer.addChild(text)
    }
  }
  const resize = () => {
    if (width !== app.screen.width || height !== app.screen.height) draw()
  }
  const unsubscribe = store.subscribe(state => draw(state))
  try {
    draw()
    app.ticker.add(resize)
  } catch (error) {
    unsubscribe()
    layer.destroy({ children: true })
    throw error
  }
  return () => {
    unsubscribe()
    app.ticker.remove(resize)
    layer.destroy({ children: true })
  }
}
