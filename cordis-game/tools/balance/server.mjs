import { Context } from 'cordis'
import * as editor from './plugin.mjs'

const ctx = new Context()
const fiber = ctx.plugin(editor, {
  directory: new URL('../../balance/', import.meta.url),
  port: Number(process.env.BALANCE_PORT ?? 5174),
  ready: url => console.log('远征数值调试台  ' + url),
})
await fiber
if (!fiber.isReady) {
  await ctx.fiber.dispose()
  throw new Error('无法启动数值调试台')
}
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => ctx.fiber.dispose())
