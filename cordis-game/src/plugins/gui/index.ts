import type { Context } from 'cordis'
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'

export interface GuiService {
  render(node: ReactNode): void
}

declare module 'cordis' {
  interface Context { gui: GuiService }
}

export const name = 'gui'

export function apply(ctx: Context) {
  const host = document.getElementById('gui-host')
  if (!host) throw new Error('Missing GUI host')
  const root = createRoot(host)
  ctx.effect(() => () => root.unmount(), 'gui.root')
  // Minimal single-root API; no registry until multiple independent UI contributions exist.
  ctx.provide('gui', { render: (node: ReactNode) => root.render(node) })
}
