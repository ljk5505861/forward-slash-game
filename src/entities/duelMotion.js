import { CombatEvents, RunStates } from '../core/CombatEvents.js';
import { isEnemyFrozen } from '../systems/EnemyColdControl.js';

// Source coordinates in each 48px cell. The blade angles are relative to the grip.
const rigs = {
  hero: { cell:0, facing:1, hip:41, split:24, neck:28, grip:[31,39], blade:[30,37,18,11], shoulder:[20,32] },
  grunt: { cell:1, facing:-1, hip:41, split:31, neck:31, grip:[21,40], blade:[0,34,22,10], shoulder:[27,34] },
};
const size=80, pad=(size-48)/2;
const cycle=i=>Math.sin(i*Math.PI/6);
const clips={
  idle: Array.from({length:12},(_,i)=>({ rise:cycle(i), sword:cycle(i-1)*0.09 })),
  walk: Array.from({length:12},(_,i)=>({
    step:cycle(i), lift:cycle(i+3), rise:1.4*Math.abs(cycle(i+3)), lean:0.09, sword:-0.23+cycle(i+2)*0.21,
  })),
  // Damage is instantaneous. Start at contact, then follow through and recover.
  attack:[
    {lean:0.26, reach:6, sword:-0.96, step:0.7},
    {lean:0.29, reach:6, sword:-0.66, step:0.8},
    {lean:0.25, reach:5, sword:-0.22, step:0.8},
    {lean:0.18, reach:3, sword:0.19, step:0.6},
    {lean:0.12, reach:1, sword:0.12, step:0.4},
    {lean:0.05, sword:0.04, step:0.2},
  ],
  hurt:[-0.18,-0.13,-0.06].map(lean=>({lean,sword:lean*2})),
  fall:[0.16,0.35,0.58,0.88,1.2,1.48].map(angle=>({angle,sword:angle*0.4})),
};

function bake(scene,rig,key) {
  const src=scene.textures.get('cozy-combat').getSourceImage();
  const body=document.createElement('canvas');
  body.width=body.height=48;
  const ink=body.getContext('2d');
  ink.drawImage(src,48*rig.cell,0,48,48,0,0,48,48);
  const {hip,split,neck,blade,grip,shoulder,facing:d}=rig;
  const weapon=document.createElement('canvas');
  weapon.width=weapon.height=48;
  weapon.getContext('2d').drawImage(body,...blade,...blade);
  ink.clearRect(...blade);

  // Bake the joint hierarchy once. All warriors share the same texture and draw once each.
  const atlas=scene.textures.createCanvas(key,12*size,Object.keys(clips).length*size);
  const ctx=atlas.getContext();
  ctx.imageSmoothingEnabled=false;
  function pivot(x,y,a,draw){
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(a);
    ctx.translate(-x,-y);
    draw();
    ctx.restore();
  }
  function pose({rise=0,step=0,lift=0,lean=0,reach=0,sword=0,angle=0}){
    ctx.translate(0,-Math.round(9*Math.sin(angle)));
    pivot(24,47,-d*angle,()=>{
      for(const side of [-1,1]){
        const x=side<0?0:split, w=side<0?split:48-split;
        pivot(split+side*4,hip,-side*step*0.40,()=>{
          ctx.translate(0,-Math.max(0,Math.round(side*lift*2)));
          ctx.drawImage(body,x,hip-1,w,49-hip,x,hip-1,w,49-hip);
        });
      }
      ctx.translate(0,-Math.round(rise));
      pivot(24,hip,d*lean,()=>{
        ctx.drawImage(body,0,neck,48,hip-neck+1,0,neck,48,hip-neck+1);
        pivot(24,neck,-d*lean*0.6,()=>ctx.drawImage(body,0,0,48,neck+1,0,0,48,neck+1));
        // Extend the sleeve between the shoulder and moving hand.
        if(reach){
          ctx.lineCap='round';
          ctx.beginPath();
          ctx.moveTo(...shoulder);
          ctx.lineTo(grip[0]+d*reach,grip[1]-reach*0.65);
          ctx.lineWidth=5; ctx.strokeStyle='#392930'; ctx.stroke();
          ctx.lineWidth=3; ctx.strokeStyle=d===1?'#956553':'#837050'; ctx.stroke();
        }
        ctx.translate(d*reach,-reach*0.65);
        pivot(...grip,d*sword*(d===1?1:0.62),()=>ctx.drawImage(weapon,0,0));
      });
    });
  }
  Object.entries(clips).forEach(([name,poses],row)=>poses.forEach((p,col)=>{
    ctx.save();
    ctx.translate(col*size+pad,row*size+pad);
    pose(p);
    ctx.restore();
    atlas.add(name+col,0,col*size,row*size,size,size);
  }));
  atlas.refresh();
  atlas.setFilter(scene.textures.get('cozy-combat').source[0].scaleMode);
}

export function attachMotion(scene,actor,type){
  if(!scene.textures.createCanvas) return;
  const hero=type==='hero', key='duel-'+type;
  if(!scene.textures.exists(key)) bake(scene,rigs[type],key);
  const image=actor.visual;
  const anchor=(image.originY-0.5)*48;
  image.setTexture(key,'idle0').setOrigin(0.5,0.5+anchor/size);
  const now=()=>scene.getGameplayTime();
  let defeatedAt, attack=-Infinity, hurt=-Infinity, distance=0, last=now();
  const strike=()=>{ attack=now(); };
  const offAttack=hero?scene.eventBus.on(CombatEvents.PLAYER_ATTACK,strike):null;
  if(!hero) actor.playMelee=strike;
  const offHit=scene.eventBus.on(hero?CombatEvents.PLAYER_DAMAGED:CombatEvents.ENEMY_HIT,event=>{
    if(hero?event.hpDamage>0:event.enemy===actor && event.damage>0) hurt=now();
  });
  image.once('destroy',()=>{
    offAttack?.();
    offHit();
    if(!hero) delete actor.playMelee;
  });
  return ()=>{
    const t=now(), elapsed=t-last;
    last=t;
    const frame=(clip,index)=>image.setFrame(clip+Math.min(index,clips[clip].length-1));
    if(hero && scene.runState===RunStates.DEFEAT){
      // Gameplay time stops on defeat. Finish the pose under the result panel.
      defeatedAt??=scene.time.now;
      return frame('fall',Math.floor((scene.time.now-defeatedAt)/45));
    }
    if(actor.isDefeated) return frame('fall',Math.floor((1-actor.alpha)*6));
    if(!hero && actor.coldSources?.size && isEnemyFrozen(actor,t)) return;
    // On a trade, show the contact frames before the recoil.
    const age=t-attack;
    if(age<80 || (age<240 && attack>hurt)) return frame('attack',Math.floor(age/40));
    const recoil=t-Math.max(hurt,attack+80);
    if(hurt>=attack && recoil<135) return frame('hurt',Math.floor(recoil/45));
    if(!elapsed) return;
    const speed=Math.abs(actor.body.velocity.x);
    if(speed>1 && !actor.isKnockbackActive && !actor.gravityPull){
      distance+=speed*elapsed/1000;
      return frame('walk',Math.floor(distance/5)%12);
    }
    frame('idle',Math.floor(t/120)%12);
  };
}
