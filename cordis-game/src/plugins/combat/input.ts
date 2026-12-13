import type { Application, Container } from 'pixi.js'
import { arena, type Point } from './model'

// Encounter-owned browser input. Pixi maps DOM coordinates (including DPR)
// and the current scene transform; no second input or coordinate framework.
export function mountInput(app: Application, layer: Container, view: HTMLCanvasElement) {
  const controller = new AbortController()
  const options = { signal: controller.signal }
  const keys = new Set<string>()
  const movementKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
  let pointer: Point | undefined
  let target: Point | null = null

  function toWorld(client: Point): Point {
    const global = { x: 0, y: 0 }
    app.renderer.events.mapPositionToPoint(global, client.x, client.y)
    return layer.toLocal(global)
  }
  function reset() { keys.clear(); target = null; pointer = undefined }
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || !movementKeys.has(event.code)) return
    event.preventDefault()
    keys.add(event.code); target = null
  }, options)
  window.addEventListener('keyup', event => { keys.delete(event.code) }, options)
  window.addEventListener('blur', reset, options)
  document.addEventListener('visibilitychange', reset, options)
  view.addEventListener('pointermove', event => {
    if (event.isPrimary) pointer = { x: event.clientX, y: event.clientY }
  }, options)
  view.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return
    pointer = { x: event.clientX, y: event.clientY }
    const p = toWorld(pointer)
    if (p.x >= 0 && p.x <= arena.width && p.y >= 0 && p.y <= arena.height) target = p
  }, options)

  return {
    aim(): Point | undefined { return pointer ? toWorld(pointer) : undefined },
    movement(player: Point): Point {
      const x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
      const y = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'))
      if (keys.size || !target) return { x, y }
      const dx = target.x - player.x, dy = target.y - player.y
      const length = Math.hypot(dx, dy)
      if (length < 4) { target = null; return { x: 0, y: 0 } }
      return { x: dx / length, y: dy / length }
    },
    dispose() { controller.abort(); reset() },
  }
}
