import { CombatEvents, RunStates } from '../core/CombatEvents.js';
import { getWeapon } from '../config/weapons.js';
import { isEnemyFrozen } from '../systems/EnemyColdControl.js';
import { drawFighter } from './duelArt.js';

const size=112;
const cycle=i=>Math.sin(i*Math.PI/6);
const clips={
  idle:Array.from({length:12},(_,i)=>({bob:cycle(i)*0.6,blade:0.29+cycle(i)*0.05})),
  walk:Array.from({length:12},(_,i)=>({
    running:true,step:cycle(i),lift:cycle(i+3),bob:Math.abs(cycle(i+3)),lean:0.12,
    upper:1.3+0.18*cycle(i),lower:-0.34+0.12*cycle(i),blade:0.16+0.1*cycle(i+2),
  })),
  ready:[
    {upper:1.13,lower:-0.66,blade:-0.35},
    {upper:0.89,lower:-1,blade:-0.94,lean:-0.05},
    {upper:0.48,lower:-0.97,blade:-1.18,lean:-0.05},
    {upper:0.11,lower:-0.8,blade:-1.39,lean:0.02},
  ],
  attack:[
    {upper:0.15,lower:-0.35,blade:-0.21,lean:0.22,step:0.6},
    {upper:-0.08,lower:-0.31,blade:0.04,lean:0.33,step:0.84},
    {upper:0.16,lower:-0.39,blade:0.32,lean:0.32,step:0.84},
    {upper:0.41,lower:-0.56,blade:0.5,lean:0.24,step:0.72},
    {upper:0.7,lower:-0.54,blade:0.46,lean:0.17,step:0.5},
    {upper:1,lower:-0.4,blade:0.36,lean:0.08,step:0.25},
  ],
  hurt:[-0.24,-0.16,-0.08].map(lean=>({lean,blade:-0.27,lower:-0.52})),
  fall:[0.16,0.35,0.58,0.88,1.2,1.48].map(fall=>({fall,blade:0.34})),
};

function bake(scene,hero,key){
  const atlas=scene.textures.createCanvas(key,12*size,Object.keys(clips).length*size);
  const ctx=atlas.getContext();
  ctx.imageSmoothingEnabled=false;
  Object.entries(clips).forEach(([name,poses],row)=>poses.forEach((pose,col)=>{
    ctx.save();
    ctx.translate(col*size+size/2,row*size+size/2);
    drawFighter(ctx,hero,pose);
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
  if(!scene.textures.exists(key)) bake(scene,hero,key);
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
    // Finish the swing even when both actors hit in the same update.
    const age=t-attack;
    if(age<240) return frame('attack',Math.floor(age/40));
    const recoil=t-Math.max(hurt,attack+240);
    if(hurt>=attack && recoil<105) return frame('hurt',Math.floor(recoil/35));
    if(!elapsed) return;
    const ready=preparation(scene,actor,hero,t);
    if(ready>=0) return frame('ready',ready);
    const speed=Math.abs(actor.body.velocity.x);
    if(speed>1 && !actor.isKnockbackActive && !actor.gravityPull){
      distance+=speed*elapsed/1000;
      return frame('walk',Math.floor(distance/4)%12);
    }
    frame('idle',Math.floor(t/120)%12);
  };
}
