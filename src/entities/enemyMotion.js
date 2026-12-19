import { bindDuelSheet, duelCell, duelFeet } from './duelSheet.js';
import { paint, roster } from './enemyArt.js';
import { isEnemyFrozen } from '../systems/EnemyColdControl.js';

// Tint the single outer pixel without thickening the costume outlines.
export function inkAtlas(image){
  const {data,width,height}=image;
  const mask=new Uint8Array(width*height);
  for(let p=0;p<mask.length;p++)mask[p]=data[4*p+3]>=96;
  for(let y=1;y<height-1;y++){
    for(let p=y*width+1;p<(y+1)*width-1;p++){
      const k=4*p;
      if(!mask[p]){
        if(mask[p-1]||mask[p+1]||mask[p-width]||mask[p+width]){
          data[k]=85;data[k+1]=66;data[k+2]=99;data[k+3]=155;
        }else data[k+3]=0;
        continue;
      }
      data[k+3]=255;
      if(!mask[p+1]||!mask[p+width]){
        data[k]*=.92;data[k+1]*=.90;data[k+2]*=.96;
      }
    }
  }
}

// Reserve extra room for the longest swings and for sideways falls.
function frameSize(id){
  const [height,units,,,,reach]=roster[id];
  const long=reach>=110||id==='abyss_apostle';
  const ratio=Math.min(4,Math.ceil(height/units));
  const foot=long?49:29;
  return {ratio,foot,width:(long?90:54)*ratio,height:(foot+12)*ratio};
}

function bake(textures,key,id){
  const costumes=textures.get('woodland').getSourceImage();
  const {ratio,width,height,foot}=frameSize(id);
  const clips={idle:8,walk:8,ready:4,attack:6,fall:6};
  if(id==='elite') clips.guard=1;
  if(id==='elite_gambler'||id==='elite_golden_guard')clips.charged=4;
  if(id==='armored_guard') clips.throw=6;
  if(id==='emperor') Object.assign(clips,{kick:6,fire:6});
  if(['uncrowned_king','elite_golden_guard','thornless_rose'].includes(id)) clips.thrust=6;
  if(['healer','elite_hell_envoy','foreseer','elite_thunder_mage','abyss_apostle','thornless_rose'].includes(id)) clips.cast=6;
  if(roster[id][5]>=110){
    for(const action of ['attack','fire','thrust'])if(clips[action])clips['close'+action]=6;
  }
  const rows=Math.ceil(Object.values(clips).reduce((sum,n)=>sum+n,0)/8);
  const atlas=textures.createCanvas(key,8*width,rows*height);
  const ctx=atlas.getContext();
  ctx.scale(ratio,ratio);
  let frame=0;
  Object.entries(clips).forEach(([clip,n])=>{
    for(let i=0;i<n;i++){
      ctx.save();
      const x=frame%8*width,y=Math.floor(frame/8)*height;
      ctx.translate((x+width/2)/ratio,y/ratio+foot);
      paint(ctx,id,clip,i,costumes);
      ctx.restore();
      atlas.add(clip+i,0,x,y,width,height);
      frame++;
    }
  });
  const pixels=ctx.getImageData(0,0,8*width,rows*height);
  inkAtlas(pixels);
  ctx.putImageData(pixels,0,0);
  atlas.refresh();
  atlas.setFilter(0);
}

// Release events and game time drive only the image. Do not schedule combat
// from a frame, or let a projectile impact play a second release.
export function attachEnemyMotion(scene,e){
  const id=e.enemyId,key='actor-'+id,image=e.visual;
  const [height,units,,,,reach]=roster[id],scale=height/units;
  const illustrated=id==='grunt' && bindDuelSheet(scene.textures,key,false);
  if(!scene.textures.exists(key)) bake(scene.textures,key,id);
  e.artHeight=height;
  if(illustrated){
    image.setTexture(key,'idle0').setOrigin(.5,(duelFeet-e.height/2)/duelCell).setScale(1);
  }else{
    const frame=frameSize(id);
    image.setTexture(key,'idle0').setOrigin(.5,(frame.foot-e.height/2/scale)*frame.ratio/frame.height)
      .setScale(scale/frame.ratio);
  }
  let started=-Infinity,action='attack',last=scene.getGameplayTime(),phase=0;
  e.playPose=(clip='attack',targetX=scene.player.x)=>{
    started=scene.getGameplayTime();
    const gap=Math.abs(e.x-targetX);
    const tuck=reach>=110&&gap<reach-24&&['attack','fire','thrust'].includes(clip);
    action=tuck?'close'+clip:clip;
  };
  e.playAttack=(type,targetX)=>{
    if(['projectile','ground','bomb','spell'].includes(type)){
      // A late hit holds the follow-through, without drawing or firing again.
      const time=scene.getGameplayTime();
      if(time-started>=240){ action='attack'; started=time-120; }
      return;
    }
    const state=scene.enemyBehaviors?.items?.get(e)?.state;
    if(id==='emperor'&&state==='kickRelease')e.playPose('kick');
    else if(id==='emperor'&&e.emperorFireSwordActive)e.playPose('fire',targetX);
    else if(id==='elite_golden_guard'||id==='uncrowned_king'&&state!=='cleaveStrike'||id==='thornless_rose'&&state!=='dash')e.playPose('thrust',targetX);
    else e.playPose('attack',targetX);
  };
  image.once('destroy',()=>{delete e.playAttack;delete e.playPose;});
  return ()=>{
    const t=scene.getGameplayTime(),elapsed=t-last,age=t-started;
    last=t;
    const b=scene.enemyBehaviors?.items?.get(e),state=b?.state||'idle';
    const show=(clip,n=0)=>image.setFrame(clip+n);
    if(e.isDefeated){
      if(age<120)return show(action,Math.floor(age/20));
      return show('fall',Math.min(5,Math.floor((1-e.alpha)*6)));
    }
    if(b?.knife)return show('throw',Math.min(5,Math.floor(age/40)));
    if(age<240)return show(action,Math.floor(age/40));
    if(e.coldSources?.size&&isEnemyFrozen(e,t))return;
    if(state==='guard')return show('guard');
    if(/windup$/i.test(state)){
      const charged=id==='elite_gambler'&&b.nextIsExplosive()||id==='elite_golden_guard'&&b.heavy;
      return show(charged?'charged':'ready',Math.min(3,Math.max(0,3-Math.floor((b.until-t)/50))));
    }
    if(state==='releaseChannel')return show('cast',Math.floor(t/70)%6);
    if(state==='charge'||state==='dash')return show('attack');
    const speed=Math.abs(e.body.velocity.x);
    if(!e.isKnockbackActive&&!e.gravityPull){
      if(!b||id==='archer'||id==='bomber'||id==='hell_head'||id==='hell_small'||id==='elite_sharpshooter'){
        const gap=Math.abs(e.x-scene.player.x)-e.attackRange;
        const closing=Math.abs(e.body.velocity.x-scene.player.body.velocity.x);
        const remaining=Math.max((b?.nextNormal??b?.next??e.nextAttackAt)-t,gap>0?1000*gap/closing:0);
        if(remaining<160)return show('ready',Math.min(3,Math.floor((160-remaining)/40)));
      }
      if(speed>1){
        phase=(phase+elapsed*speed/(height*800))%1;
        return show('walk',Math.floor(phase*8));
      }
    }
    show('idle',Math.floor(t/130)%8);
  };
}
