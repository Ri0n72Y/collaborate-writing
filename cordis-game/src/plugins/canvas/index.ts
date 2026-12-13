import type { Context } from 'cordis'
import { Application } from 'pixi.js'

export interface CanvasService {
  app: Application
  view: HTMLCanvasElement
}

declare module 'cordis' {
  interface Context { canvas: CanvasService }
}

export const name = 'canvas'

export async function apply(ctx: Context) {
  const host = document.getElementById('canvas-host')
  if (!host) throw new Error('Missing canvas host')
  const app = new Application()
  // Cordis awaits asynchronous effects and their disposers. Publish the service
  // only after the renderer has initialized successfully.
  await ctx.effect(async function* () {
    await app.init({ resizeTo: host, background: '#111827', antialias: true,
      autoDensity: true, resolution: Math.min(window.devicePixelRatio || 1, 2),
      preference: 'webgl', sharedTicker: false })
    yield () => app.destroy({ removeView: true }, { children: true })
    if (!(app.canvas instanceof HTMLCanvasElement)) throw new Error('Expected browser canvas')
    host.appendChild(app.canvas)
  }, 'canvas.application')
  if (!(app.canvas instanceof HTMLCanvasElement)) throw new Error('Expected browser canvas')
  ctx.provide('canvas', { app, view: app.canvas })
}
