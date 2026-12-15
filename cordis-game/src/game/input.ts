// Use the same focus order for arrows and standard gamepads, skipping unavailable purchases.
export function menuInput(code:string) {
  const menu=document.querySelector<HTMLElement>('#gui-host .scrim, #gui-host .menu')
  if (!menu) return false
  const buttons=Array.from(menu.querySelectorAll<HTMLButtonElement>('button:enabled'))
  const selected=buttons.find(b=>b===document.activeElement) ?? buttons.find(b=>b.textContent==='继续') ?? buttons[0]
  if (!selected) return true
  if (code==='Enter') selected.click()
  else if (code.startsWith('Arrow')) {
    const shift=code==='ArrowLeft'||code==='ArrowUp' ? -1 : 1
    buttons[(buttons.indexOf(selected)+shift+buttons.length)%buttons.length].focus()
  }
  return true
}

export function gamepadInput(press:(code:string)=>void) {
  let held=new Set<string>()
  const mapping=['Enter','Escape','KeyE','','','','','','','Escape','','','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
  return (moving:boolean)=>{
    const pad=Array.from(navigator.getGamepads?.() ?? []).find(p=>p?.mapping==='standard')
    if (!pad || !document.hasFocus()) {
      held.clear()
      return {x:0,y:0}
    }
    const pressed=(i:number)=>Number(!!pad.buttons[i]?.pressed)
    const axis=(i:number)=>Math.abs(pad.axes[i])>.4 ? pad.axes[i] : 0
    const x=pressed(15)-pressed(14)||axis(0), y=pressed(13)-pressed(12)||axis(1)
    const down=new Set<string>()
    if (x || y) {
      down.add(Math.abs(x)>Math.abs(y) ? (x>0?'ArrowRight':'ArrowLeft') : (y>0?'ArrowDown':'ArrowUp'))
    }
    for (const i of [0,1,2,9]) if (pressed(i)) down.add(mapping[i])
    for (const key of down) {
      if (!held.has(key) && !(moving && key.startsWith('Arrow'))) press(key)
    }
    held=down
    return {x,y}
  }
}
