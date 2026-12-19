import { actorScale, bindDuelSheet, duelCell, duelFeet } from './duelSheet.js';
import { CombatEvents, RunStates } from '../core/CombatEvents.js';
import { getWeapon } from '../config/weapons.js';
import { isEnemyFrozen } from '../systems/EnemyColdControl.js';
import { drawFighter } from './duelArt.js';

const size=112;
const cycle=i=>Math.sin(i*Math.PI/6);
const clips={
  idle:Array.from({length:12},(_,i)=>({raise:Math.max(0,Math.round(cycle(i)*0.6))})),
  walk:Array.from({length:12},(_,i)=>({
    running:true,step:cycle(i),lift:cycle(i+3),bob:0.6*Math.abs(cycle(i+3)),
    raise:Math.round(cycle(i)*0.55),
  })),
  ready:[
    {raise:1},{raise:2,blade:-0.08},{raise:3,blade:-0.19},{raise:4,blade:-0.22,lean:-0.05},
  ],
  attack:[
    {raise:3,blade:1.16,reach:1},
    {raise:1,blade:1.57,reach:1},
    {raise:1,blade:1.68,reach:1},
    {raise:0,blade:1.43,reach:1},
    {raise:0,blade:0.91},
    {raise:0,blade:0.34},
  ],
  hurt:[1,0.75,0.35].map(amount=>({turn:-0.16*amount,lean:-0.09*amount,blade:0.25*amount})),
  fall:[0.16,0.35,0.58,0.88,1.2,1.48].map(fall=>({fall,blade:0.34})),
};

const runCycle=fast=>Array.from({length:12},(_,strideFrame)=>({strideFrame,fast}));
// Pose offsets are local to the sprite. Combat still owns range and hit timing.
const cut=(degrees,raise,reach,shift)=>({blade:degrees*Math.PI/180,raise,reach,shift});
const heroClips={
  ...clips,walk:runCycle(false),sprint:runCycle(true),
  ready:[
    cut(-12,1,0,-0.5),cut(-27,3,0,-1),cut(-40,4,1,-2),cut(14,3.5,0,-2),
  ],
  attack:[
    cut(68,2,-1,-2),cut(102,2,-1,-1.5),cut(135,2.5,-1,-1),
    cut(125,2,-1,-0.5),cut(80,1,0,0),cut(32,0,0,0),
  ],
};

function bake(scene,hero,key){
  const posesByName=hero?heroClips:clips;
  const atlas=scene.textures.createCanvas(key,12*size,Object.keys(posesByName).length*size);
  const ctx=atlas.getContext();
  ctx.imageSmoothingEnabled=false;
  Object.entries(posesByName).forEach(([name,poses],row)=>poses.forEach((pose,col)=>{
    ctx.save();
    ctx.translate(col*size+size/2,row*size+size/2);
    drawFighter(ctx,hero,pose);
    if(name==='hurt'){
      ctx.globalCompositeOperation='source-atop';
      ctx.fillStyle='rgba(238,28,57,'+[0.58,0.42,0.22][col]+')';
      ctx.fillRect(-size/2,-size/2,size,size);
    }
    ctx.restore();
    atlas.add(name+col,0,col*size,row*size,size,size);
  }));
  atlas.refresh();
  atlas.setFilter(scene.textures.get('cozy-combat').source[0].scaleMode);
}

// Anticipate the existing melee check without moving the actor or delaying damage.
function preparation(scene,actor,hero,t){
  const target=hero?scene.currentTarget:scene.player;
  if(!target?.active || target.isDefeated || actor.isKnockbackActive) return -1;
  const range=hero?getWeapon(scene.playerData.weaponId).attackRange:actor.attackRange;
  const cooldown=(hero?scene.combatSystem.nextPlayerAttackAt:actor.nextAttackAt)-t;
  const gap=Math.abs(target.x-actor.x)-range;
  const speed=Math.abs(actor.body.velocity.x-target.body.velocity.x);
  if(gap>0 && (!speed || gap>speed*0.16)) return -1;
  const remaining=Math.max(cooldown,gap>0?1000*gap/speed:0);
  return remaining<160?Math.min(3,Math.floor((160-remaining)/40)):-1;
}

export function attachMotion(scene,actor,type){
  if(!scene.textures.createCanvas) return;
  const hero=type==='hero', key='duel-'+type;
  const illustrated=hero && bindDuelSheet(scene.textures,key,true);
  if(!scene.textures.exists(key)) bake(scene,hero,key);
  const posesByName=hero?heroClips:clips;
  const image=actor.visual;

  const anchor=(image.originY-0.5)*48;
  if(illustrated){
    actor.artHeight=103*actorScale; // Clearance above the hood, constant across the cycle.
    image.setTexture(key,'idle0').setOrigin(.5,(duelFeet-actor.height/(2*actorScale))/duelCell).setScale(actorScale);
  }else image.setTexture(key,'idle0').setOrigin(0.5,0.5+anchor/size);
  const now=()=>scene.getGameplayTime();
  let defeatedAt, attack=-Infinity, hurt=-Infinity, phase=0, last=now();
  const strike=()=>{ attack=now(); };
  const offAttack=hero?scene.eventBus.on(CombatEvents.PLAYER_ATTACK,strike):null;
  if(!hero) actor.playAttack=strike;
  const offHit=scene.eventBus.on(hero?CombatEvents.PLAYER_DAMAGED:CombatEvents.ENEMY_HIT,event=>{
    if(hero?event.hpDamage>0:event.enemy===actor && event.damage>0) hurt=now();
  });
  image.once('destroy',()=>{
    offAttack?.();
    offHit();
    if(!hero) delete actor.playAttack;
  });
  return ()=>{
    const t=now(), elapsed=t-last;
    last=t;
    const frame=(clip,index)=>image.setFrame(clip+Math.min(index,posesByName[clip].length-1));
    if(hero && scene.runState===RunStates.DEFEAT){
      // Gameplay time stops on defeat. Finish the pose under the result panel.
      defeatedAt??=scene.time.now;
      return frame('fall',Math.floor((scene.time.now-defeatedAt)/45));
    }
    // Safe stops can open while gameplay time is frozen on the last attack.
    if(illustrated && (scene.runState===RunStates.STARTING || scene.runState===RunStates.REST ||
      scene.shopPanel?.isOpen || scene.campfirePanelOpen)) return frame('idle',0);
    const age=t-attack;
    // The queued strike can resolve after a lethal counter-hit. Show the cut
    // during the original fade, without keeping the enemy alive any longer.
    if(actor.isDefeated){
      if(age<120) return frame('attack',Math.floor(age/20));
      return frame('fall',Math.floor((1-actor.alpha)*6));
    }
    if(age<240) return frame('attack',Math.floor(age/40));
    if(!hero && actor.coldSources?.size && isEnemyFrozen(actor,t)) return;
    const recoil=t-Math.max(hurt,attack+240);
    if(hurt>=attack && recoil<105) return frame('hurt',Math.floor(recoil/35));
    if(!elapsed) return;
    const ready=preparation(scene,actor,hero,t);
    if(ready>=0 && !illustrated) return frame('ready',ready);
    const speed=Math.abs(actor.body.velocity.x);
    if(speed>1 && !actor.isKnockbackActive && !actor.gravityPull){
      const base=hero?scene.balance.player.speedX*(scene.runMode==='normal'?0.7:1):0;
      const fast=hero && speed>=base*1.2;
      // Preserve foot phase through speed changes. Game time already includes playback speed.
      const stride=hero?(illustrated?(fast?78:65):(fast?40:32)*image.scaleX):60;
      phase=(phase+speed*elapsed/(1000*stride))%1;
      if(ready>=0) return image.setFrame((ready<2?'approach':'raise')+Math.floor(phase*12));
      return frame(fast?'sprint':'walk',Math.floor(phase*12));
    }
    if(ready>=0) return frame('ready',ready);
    if(illustrated && (scene.combatSystem.isPlayerAttackRecovering(t) ||
      scene.targeting.aroundPlayer(scene.balance.player.encounterDistance,{includeEntering:true}).length)){
      return image.setFrame('guard'+Math.floor(t/720)%2);
    }
    frame('idle',Math.floor(t/120)%12);
  };
}
