import { Sprite, Texture, type Application } from 'pixi.js'
import { art } from './art.ts'
import { arenaRadius, type Battle } from './battle.ts'

export async function loadView(app: Application) {
  const images = new Map<string,Texture>()
  const sprites: Sprite[] = []
  const assets = Object.values(art).flat()
  const loaded = await Promise.all(assets.map(async ({src})=>{
    const image = new Image()
    image.src = src
    await image.decode()
    return {src,image}
  }))
  for (const {src,image} of loaded) images.set(src,Texture.from(image))
  function scale() { return Math.min(app.screen.width/960,app.screen.height/600) }
  function draw(battle?: Battle) {
    let i = 0
    if (battle) {
      const s = scale()
      const cx = app.screen.width/2 - (battle.boss ? 0 : battle.player.position.x*s)
      const cy = app.screen.height/2 - (battle.boss ? 0 : battle.player.position.y*s)
      const put = (src:string,x:number,y:number,size:number,rotation=0,alpha=1)=>{
        if (!sprites[i]) {
          const sprite = new Sprite()
          sprite.anchor.set(.5)
          app.stage.addChild(sprite)
          sprites.push(sprite)
        }
        const sprite=sprites[i++]
        sprite.texture=images.get(src)!
        sprite.position.set(cx+x*s,cy+y*s)
        sprite.width=sprite.height=size*s
        sprite.rotation=rotation
        sprite.alpha=alpha
        sprite.visible=true
      }
      if (!battle.boss) put(art.ring.src,0,0,2*arenaRadius/.96,0,.3)
      for (const n of battle.nodes()) put(n.sprite.src,n.position.x,n.position.y,n.sprite.size,n.rotation,n.opacity)
    }
    for (;i<sprites.length;i++) sprites[i].visible=false
  }
  return {draw,scale,dispose(){
    for (const s of sprites) s.destroy()
    for (const tex of images.values()) tex.destroy(true)
  }}
}
