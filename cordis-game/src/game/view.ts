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
      const put = (src:string,x:number,y:number,size:number,rotation=0,alpha=1,height=size)=>{
        if (!sprites[i]) {
          const sprite = new Sprite()
          sprite.anchor.set(.5)
          app.stage.addChild(sprite)
          sprites.push(sprite)
        }
        const sprite=sprites[i++]
        sprite.texture=images.get(src)!
        sprite.position.set(cx+x*s,cy+y*s)
        sprite.width=size*s
        sprite.height=height*s
        sprite.rotation=rotation
        sprite.alpha=alpha
        sprite.visible=true
      }
      if (battle.boss) put(art.room.src,0,0,960,0,1,600)
      else {
        put(art.field.src,0,0,2*arenaRadius)
        const p = battle.player.position
        const halfWidth = app.screen.width/(2*s)
        const halfHeight = app.screen.height/(2*s)
        for (const {position} of battle.enemies) {
          const x = position.x-p.x, y = position.y-p.y
          if (Math.abs(x)<halfWidth && Math.abs(y)<halfHeight) continue
          const ratio = Math.max(Math.abs(x)/(halfWidth-23), Math.abs(y)/(halfHeight-62))
          put(art.arrow.src,p.x+x/ratio,p.y+y/ratio,art.arrow.size,Math.atan2(y,x))
        }
      }
      for (const n of battle.nodes()) put(n.sprite.src,n.position.x,n.position.y,n.sprite.size,n.rotation,n.opacity)
    }
    for (;i<sprites.length;i++) sprites[i].visible=false
  }
  return {draw,scale,dispose(){
    for (const s of sprites) s.destroy()
    for (const tex of images.values()) tex.destroy(true)
  }}
}
