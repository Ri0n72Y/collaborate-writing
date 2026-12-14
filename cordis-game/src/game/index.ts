import type { Context } from 'cordis'
import { gamepadInput, menuInput } from './input.ts'
import { Battle } from './battle.ts'
import { Expedition, type Hero } from './expedition.ts'
import { menu, board, hud, type Controls } from './ui.ts'
import { loadView } from './view.ts'

export const name = 'expedition'
export const inject = ['gui','canvas']
const directions:Record<string,number[]> = {
  KeyW:[0,1], ArrowUp:[0,1], KeyS:[0,-1], ArrowDown:[0,-1],
  KeyA:[-1,0], ArrowLeft:[-1,0], KeyD:[1,0], ArrowRight:[1,0],
}
export async function apply(ctx: Context) {
  const {app}=ctx.canvas
  const gui=ctx.gui
  const renderer=await loadView(app)
  const keys=new Set<string>()
  let run: Expedition | undefined, battle: Battle | undefined, paused=false
  let soundAt=0, materials=0, elapsed=0, hudTime=0
  let audio: AudioContext | undefined
  const start=(hero:Hero)=>{run=new Expedition(hero);render()}
  const controls:Controls={
    confirming:false,
    confirm(){controls.confirming=!controls.confirming;render()},
    act(fn){fn();render()},
    move(x,y){run?.move(x,y);render()},
    fight(){
      if (!run || battle) return
      if (window.AudioContext) {
        audio ??= new AudioContext()
        void audio.resume()
      }
      battle=new Battle(run)
      keys.clear()
      paused=false; elapsed=0; hudTime=0
      render()
    },
    restart(){
      run=undefined; battle=undefined; paused=false; controls.confirming=false
      keys.clear()
      renderer.draw()
      render()
    },
    toggle,
    leave(){if (!paused) { battle?.leave(); render() }},
    extract(){
      if (!run || run.ended || run.room!=='exit') return
      materials+=run.materials
      run.ended='撤离成功'
      render()
    },
  }
  function toggle(){ if(run && !run.ended){paused=!paused;keys.clear();render()} }
  function render(){
    gui.render(!run ? menu(start,materials) : battle ? hud(battle,run,paused,controls) : board(run,controls,paused))
  }
  function chime(hit=false){
    if (!audio || audio.state!=='running') return
    const osc=audio.createOscillator(), gain=audio.createGain()
    osc.frequency.value=hit?320:1047
    if(hit) osc.frequency.exponentialRampToValueAtTime(72,audio.currentTime+.065)
    gain.gain.setValueAtTime(hit ? .035 : .05,audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.13)
    osc.connect(gain).connect(audio.destination)
    osc.start()
    osc.stop(audio.currentTime+.14)
  }
  let noise: AudioBuffer | undefined
  function swoosh(heavy:boolean,dual:boolean) {
    if (!audio || audio.state!=='running') return
    if (!noise) {
      noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.3),audio.sampleRate)
      const channel=noise.getChannelData(0)
      for(let i=0;i<channel.length;i++) channel[i]=Math.random()*2-1
    }
    const now=audio.currentTime, duration=heavy ? .28 : dual ? .13 : .19
    const source=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain()
    source.buffer=noise
    filter.type='bandpass'
    filter.frequency.setValueAtTime(heavy ? 760 : dual ? 4400 : 2100,now)
    filter.frequency.exponentialRampToValueAtTime(heavy ? 85 : dual ? 1100 : 420,now+duration)
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(heavy ? .45 : dual ? .09 : .18,now+duration*.32)
    gain.gain.exponentialRampToValueAtTime(.0001,now+duration)
    source.connect(filter).connect(gain).connect(audio.destination)
    source.start(now,0,duration)
  }
  const gamepad=gamepadInput(press)
  const tick=()=>{
    const stick=gamepad(!!battle && !paused)
    if (!battle || !run || paused) return
    const move=stick
    for (const k of keys) {move.x+=directions[k][0]; move.y-=directions[k][1]}
    elapsed+=Math.min(.1,app.ticker.deltaMS/1000)
    const swings=battle.weapon.swings
    const lastHit=battle.lastHit
    const before=battle.pickups.xp+battle.pickups.gold
    while(elapsed>=1/60 && !battle.result) {
      battle.update(1/60,move)
      elapsed-=1/60
    }
    const stats=battle.weapon.stats
    if (stats.kind==='sweep') for(let i=swings;i<battle.weapon.swings;i++) swoosh(stats.big,stats.dual)
    if (before!==battle.pickups.xp+battle.pickups.gold) chime()
    if (lastHit!==battle.lastHit && audio && audio.currentTime>=soundAt) {
      chime(true)
      soundAt=audio.currentTime+.065
    }
    if (battle.result) {
      run.finish(battle.result)
      battle=undefined
      renderer.draw()
      render()
    } else {
      renderer.draw(battle)
      if (battle.time>=hudTime) {hudTime=battle.time+.1; render()}
    }
  }
  const listeners=new AbortController()
  const options={signal:listeners.signal}
  function press(code:string) {
    if (code==='Escape') {
      if (controls.confirming) controls.confirm()
      else if (!paused && !battle && run && !run.victory && ['shop','chest','exit'].includes(run.room??'')) {
        run.room=null
        render()
      } else toggle()
      return
    }
    if (menuInput(code) || !run || paused) return
    if (code==='KeyE' || code==='Enter') {
      if (battle && (battle.gathering || battle.survivalLeft===0)) controls.leave()
      return
    }
    const dir=directions[code]
    if (!dir) return
    if (battle) keys.add(code)
    else controls.move(dir[0],dir[1])
  }
  window.addEventListener('keydown',e=>{
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const code=e.code==='NumpadEnter'?'Enter':e.code
    if (!directions[code] && !['Enter','Escape','KeyE'].includes(code)) return
    e.preventDefault()
    if (!e.repeat) press(code)
  },options)
  window.addEventListener('keyup',e=>keys.delete(e.code),options)
  window.addEventListener('blur',()=>{keys.clear();if(battle && !paused) toggle()},options)
  app.ticker.add(tick)
  ctx.effect(()=>()=>{
    listeners.abort()
    app.ticker.remove(tick)
    renderer.dispose()
    void audio?.close()
    gui.render(null)
  },'expedition.session')
  render()
}
