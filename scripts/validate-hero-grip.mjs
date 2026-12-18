import {playerHealthBarY,playerHealthBarSize} from '../src/ui/PlayerHealthBar.js';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {rightArm,legPose,drawFighter} from '../src/entities/duelArt.js';
import {attachMotion} from '../src/entities/duelMotion.js';
import {CombatEvents} from '../src/core/CombatEvents.js';

const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
for(let i=0;i<12;i++){
  const angle=i*Math.PI/6, lift=Math.cos(angle);
  for(const side of [-1,1]){
    const {hip,knee,ankle}=legPose(side,Math.sin(angle),lift,Math.abs(lift),true);
    assert.ok(Math.abs(distance(hip,knee)-5.5)<1e-6);
    assert.ok(Math.abs(distance(knee,ankle)-5.5)<1e-6);
    if(side*lift<=0) assert.equal(ankle[1],21);
  }
}

// Record the actual local attachment points. Boots must never be children of the wrist.
for(const hero of [true,false]){
  for(const upper of [0.15,0.7,1.36]){
    const lower=-0.35;
    const {elbow,wrist}=rightArm(upper,lower);
    assert.ok(Math.abs(distance([0,0],elbow)-7)<1e-6);
    assert.ok(Math.abs(distance(elbow,wrist)-7)<1e-6);
    const stack=[],boots=[],grip=[];
    const ctx={
      save(){stack.push([]);},restore(){stack.pop();},scale(){},rotate(){},
      translate(x,y){if(stack.length)stack[stack.length-1]=[x,y];},
      getTransform(){return {a:1,d:1,e:0,f:0};},setTransform(){},
      fillRect(x,y,w,h){
        if(x===2 && y===0 && w===3 && h===3) boots.push(stack.at(-1));
        if(x===-5 && y===-1 && w===10 && h===3) grip.push(stack.at(-1));
      }
    };
    drawFighter(ctx,hero,{upper,lower});
    assert.deepEqual(grip,[wrist.map(Math.round)]);
    assert.deepEqual(boots,[[4,21],[-4,21]]);
  }
}

let time=0;
const events=new EventEmitter();
const actor=x=>({active:true,x,body:{velocity:{x:0}},visual:Object.assign(new EventEmitter(),{
  originY:0.5,setTexture(){return this;},setOrigin(){},setFrame(name){this.frame=name;}
})});
const player=actor(0), enemy=actor(100);
const scene={player,currentTarget:enemy,playerData:{weaponId:'short_sword'},combatSystem:{nextPlayerAttackAt:0},
  textures:{createCanvas(){},exists:()=>true},getGameplayTime:()=>time,
  eventBus:{on(k,f){events.on(k,f);return ()=>events.off(k,f);}}};
Object.assign(enemy,{nextAttackAt:0,attackRange:86});
enemy.body.velocity.x=-120;
const updatePlayer=attachMotion(scene,player,'hero'),updateEnemy=attachMotion(scene,enemy,'grunt');
function check(t,expected){
  time=t;
  updatePlayer();updateEnemy();
  for(const a of [player,enemy]) assert.equal(a.visual.frame,expected);
}
check(10,'ready1');
time=130;
events.emit(CombatEvents.PLAYER_ATTACK,{enemy});
enemy.playMelee();
events.emit(CombatEvents.PLAYER_DAMAGED,{hpDamage:1});
events.emit(CombatEvents.ENEMY_HIT,{enemy,damage:1});
for(let i=0;i<6;i++) check(130+40*i,'attack'+i);
check(370,'hurt0');
for(const a of [player,enemy]) a.visual.emit('destroy');
assert.equal(events.eventNames().length,0);
assert.equal(enemy.playMelee,undefined);
console.log('PASS rigid legs, boot and weapon attachments, full simultaneous swings, recoil and cleanup');

const hero={body:{top:160,height:71,width:32},visual:{texture:{key:'duel-hero'}}};
const topOfHair=hero.body.top+71-32*121/48;
const y=playerHealthBarY(hero);
assert.ok(y+playerHealthBarSize(hero).outlineHeight/2+6<topOfHair);
hero.visual.y=140;
assert.equal(playerHealthBarY(hero),y,'pose must not move the health bar');
