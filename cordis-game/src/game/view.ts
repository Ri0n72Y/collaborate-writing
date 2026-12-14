import { Sprite, Text, Texture, type Application } from 'pixi.js'
import { art } from './art.ts'
import { arenaRadius, type Battle } from './battle.ts'

export async function loadView(app: Application) {
  const images = new Map<string,Texture>()
  const labels: Text[] = []
  const sprites: Sprite[] = []
  const assets = Object.values(art).flat()
  const loaded = await Promise.all(assets.map(async ({src})=>{
    const image = new Image()
    image.src = src
    await image.decode()
    return {src,image}
  }))
  for (const {src,image} of loaded) images.set(src,Texture.from(image))
  function draw(battle?: Battle) {
    let i = 0, used = 0
    if (battle) {
      const { width, height } = app.screen
      // Reserve space outside the boss arena for both HUD rows.
      const s = Math.min(width/960, (battle.boss ? Math.max(height*.65,height-114) : height)/600)
      const shake = Math.max(0,1-(battle.time-battle.hurtAt)/.23)*8*s
      const cx = shake*Math.sin(127*battle.time) + app.screen.width/2 - (battle.boss ? 0 : battle.player.position.x*s)
      const cy = shake*Math.cos(103*battle.time) + app.screen.height/2 - (battle.boss ? 0 : battle.player.position.y*s)
      const put = (src:string,x:number,y:number,size:number,rotation=0,alpha=1,height=size,tint=0xffffff)=>{
        if (!sprites[i]) {
          const sprite = new Sprite()
          sprite.anchor.set(.5)
          app.stage.addChildAt(sprite,sprites.length)
          sprites.push(sprite)
        }
        const sprite=sprites[i++]
        sprite.texture=images.get(src)!
        sprite.position.set(cx+x*s,cy+y*s)
        sprite.width=size*s
        sprite.height=height*s
        sprite.rotation=rotation
        sprite.alpha=alpha
        sprite.tint=tint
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
      // Ground XP flies to the reserve counter. Already attracted drops go to the player.
      const t = battle.recovery**2
      const bankX = (width/2-cx)/s, bankY = (42-cy)/s
      for (const cell of battle.pickups.ground.values()) for (const d of cell) {
        const {x,y}=d.position
        if (d.value) put(d.sprite.src,x+(bankX-x)*t,y+(bankY-y)*t,d.sprite.size*(1-.4*t))
        else put(d.sprite.src,x,y,d.sprite.size,0,1-t)
      }
      for (const d of battle.pickups.flying) {
        const {x,y}=d.position, p=battle.player.position
        put(d.sprite.src,x+(p.x-x)*t,y+(p.y-y)*t,d.sprite.size)
      }
      for (const n of battle.nodes()) {
        const jitter = n===battle.boss ? 7*Math.max(0,1-battle.time/.65)*Math.sin(85*battle.time) : 0
        put(n.sprite.src,n.position.x+jitter,n.position.y,n.sprite.size,n.rotation,n.opacity,n.sprite.size,n.tint)
      }
      for (const d of battle.damage) {
        if (!labels[used]) {
          const label = new Text({style:{fontFamily:'Arial',fontWeight:'bold',fontSize:24,
            fill:0xffe5a3,stroke:{color:0x241426,width:4}}})
          label.anchor.set(.5)
          app.stage.addChild(label)
          labels.push(label)
        }
        const label=labels[used++]
        label.visible=true
        label.text=String(d.amount)
        label.position.set(cx+d.at.x*s, Math.max(18,cy+(d.at.y-76*d.age)*s))
        label.scale.set(s*(.82+Math.max(0,.35-3*d.age)))
        label.alpha=Math.min(1,(.6-d.age)*4)
      }
    }
    for (;used<labels.length;used++) labels[used].visible=false
    for (;i<sprites.length;i++) sprites[i].visible=false
  }
  return {draw,dispose(){
    for (const label of labels) label.destroy()
    for (const s of sprites) s.destroy()
    for (const tex of images.values()) tex.destroy(true)
  }}
}
