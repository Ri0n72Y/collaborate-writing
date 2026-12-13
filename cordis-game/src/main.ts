import { Context } from 'cordis'
import * as gui from './plugins/gui'
import * as canvas from './plugins/canvas'
import * as combat from './plugins/combat'
import * as expedition from './plugins/expedition'
import './style.css'

async function start() {
  const ctx = new Context()
  try {
    // Each provider owns its resources. The expedition waits for both via inject.
    const guiFiber = ctx.plugin(gui)
    const canvasFiber = ctx.plugin(canvas)
    await Promise.all([guiFiber, canvasFiber])
    if (!guiFiber.isReady || !canvasFiber.isReady) {
      throw new Error('GUI or Canvas failed to initialize')
    }
    const combatFiber = await ctx.plugin(combat)
    if (!combatFiber.isReady) throw new Error('Combat failed to initialize')
    const expeditionFiber = await ctx.plugin(expedition)
    if (!expeditionFiber.isReady) throw new Error('Expedition failed to initialize')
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
