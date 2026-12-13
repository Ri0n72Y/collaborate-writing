import * as expedition from './game/index'
import { Context } from 'cordis'
import * as gui from './plugins/gui'
import * as canvas from './plugins/canvas'
import './style.css'

async function start() {
  const ctx = new Context()
  try {
    const guiFiber = ctx.plugin(gui)
    const canvasFiber = ctx.plugin(canvas)
    const [guiResult, canvasResult] = await Promise.all([guiFiber, canvasFiber])
    if (!guiResult.isReady || !canvasResult.isReady) {
      throw new Error('GUI or Canvas failed to initialize')
    }
    const game = await ctx.plugin(expedition)
    if (!game.isReady) throw new Error("Expedition failed to initialize")
  } catch (error) {
    await ctx.fiber.dispose()
    throw error
  }
}

void start().catch((error: unknown) => {
  console.error(error)
  const message = document.querySelector<HTMLElement>('#startup-error')
  if (message) {
    message.hidden = false
    message.textContent = error instanceof Error ? error.message : String(error)
  }
})

