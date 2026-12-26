import { CombatEvents } from '../core/CombatEvents.js';

const rays=[[-2.1,41],[-1.2,49],[-.56,47],[.24,39],[.93,32],[-2.64,32]];

// Cache only the cloth pixels of each pose. Held frames never need another canvas read.
function clothPixels(ctx,frame,n){
  ctx.clearRect(0,0,n,n);
  ctx.drawImage(frame.source.image,frame.cutX,frame.cutY,n,n,0,0,n,n);
  const pixels=ctx.getImageData(0,0,n,n).data;
  const mask=[];
  for(let i=0;i<pixels.length;i+=4){
    if(!pixels[i+3]) continue;
    const x=(i/4%n)/n, y=Math.floor(i/4/n)/n;
    const luma=.25*pixels[i]+.55*pixels[i+1]+.2*pixels[i+2];
    if(luma<32 || pixels[i]>pixels[i+2]*1.6 || x>.70 || x<.27) continue;
    mask.push(i,x+.42*y-1.12,Math.min(225,12+luma*1.47),pixels[i+3]);
  }
  return new Float32Array(mask);
}

export function bindIronWallView(system){
  const s=system.scene, v=s.player.visual, n=v.frame.cutWidth;
  const texture=s.textures.createCanvas('iron-wall-coat',n,n);
  const ctx=texture.context, image=ctx.createImageData(n,n), masks=new Map();
  const coat=s.add.image(0,0,texture.key).setDepth(21.1).setVisible(false);
  const spark=s.add.graphics().setDepth(23);
  let start, high;
  const off=s.eventBus.on(CombatEvents.PLAYER_DAMAGED,hit=>{
    if(!hit.directAttack || !(hit.hpDamage>0) || s.playerData.hp<=0) return;
    start=s.getGameplayTime();
    high=system.getLevel('healing')===9;
  });

  function draw(){
    if(start===undefined) return;
    if(s.isGameplayPaused() && s.playerData.hp>0) return;
    const age=s.getGameplayTime()-start;
    spark.clear();
    if(!v.visible || !v.active || s.playerData.hp<=0 || age>=(high?295:250)){
      coat.setVisible(false);
      start=undefined;
      return;
    }
    const u=age/250;
    coat.setVisible(u<1);
    if(u<1){
      const f=v.frame;
      if(!masks.has(f)) masks.set(f,clothPixels(ctx,f,n));
      const mask=masks.get(f), d=image.data;
      d.fill(0);
      for(let j=0;j<mask.length;j+=4){
        const i=mask[j], z=mask[j+1]+.83*u;
        const band=Math.max(0,1-Math.abs(z)*15);
        const a=mask[j+2]+(z>0&&z<.13?-26:0)+band*140;
        d[i]=a*.9; d[i+1]=a+7; d[i+2]=a+19; d[i+3]=mask[j+3];
      }
      ctx.putImageData(image,0,0);
      texture.refresh();
      coat.setPosition(v.x,v.y).setRotation(v.rotation).setScale(v.scaleX,v.scaleY)
        .setOrigin(v.originX,v.originY).setAlpha(v.alpha*(high ? .94 : .80)*Math.min(1,(1-u)*1.85));
    }
    if(high){
      const t=age/295;
      for(const [ang,len] of rays){
        const c=Math.cos(ang), b=Math.sin(ang), r=5+len*(1-(1-t)**2);
        const x=v.x+21*s.player.scaleX+r*c, y=v.y+10*s.player.scaleY+r*b+17*t*t, l=10*(1-t);
        spark.fillStyle(0xffb35c,1-t*t).fillTriangle(x-b*1.6,y+c*1.6,x+b*1.6,y-c*1.6,x-c*l,y-b*l);
        spark.fillStyle(0xfff9db,1-t*t).fillCircle(x,y,1.65-t);
      }
    }
  }
  s.events.on('postupdate',draw);
  return ()=>{
    off();
    s.events.off('postupdate',draw);
    coat.destroy();
    spark.destroy();
    s.textures.remove(texture.key);
  };
}
