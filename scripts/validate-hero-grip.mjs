import {playerHealthBarY,playerHealthBarSize} from '../src/ui/PlayerHealthBar.js';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {drawFighter} from '../src/entities/duelArt.js';
import {attachMotion} from '../src/entities/duelMotion.js';
import {CombatEvents} from '../src/core/CombatEvents.js';

// Track rendered layers, including their parents, across every baked pose.
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}})})};
function render(hero,pose){
  const stack=[],images=[];
  const ctx={
    save(){stack.push({});},restore(){stack.pop();},scale(){},
    translate(x,y){if(stack.length) Object.assign(stack.at(-1),{x,y});},
    rotate(angle){stack.at(-1).angle=angle;},
    drawImage(layer,x,y){images.push({layer,x,y,parent:stack.at(-1)});}
  };
  drawFighter(ctx,hero,pose);
  return images;
}
for(const hero of [true,false]){
  const idle=render(hero,{});
  const hurt=render(hero,{turn:-0.16,lean:-0.09});
  assert.deepEqual(hurt.slice(0,2),idle.slice(0,2),'no recoil displacement of the boots');
  assert.notEqual(hurt.find(i=>i.layer.height===12).parent.angle,0);
  for(let i=0;i<12;i++){
    const phase=i*Math.PI/6;
    const feet=render(hero,{running:true,step:Math.sin(phase),lift:Math.cos(phase)}).slice(0,2);
    assert.equal(Math.max(...feet.map(f=>f.y)),-4);
    feet.forEach((foot,j)=>assert.equal(foot.layer,idle[j].layer,'boots keep their full image'));
  }
  for(const blade of [0,1.16,1.57,1.68]){
    const parts=render(hero,{blade,reach:1});
    const [weapon,hand]=parts.slice(-2);
    assert.equal(weapon.layer,idle.at(-2).layer);
    assert.equal(weapon.parent,hand.parent,'hand follows grip');
    assert.equal(weapon.parent.angle,blade);
    assert.equal(weapon.x+2,hand.x+2);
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
console.log('PASS independent boots, boot and weapon attachments, full simultaneous swings, recoil and cleanup');

const hero={body:{top:160,height:71,width:32},visual:{texture:{key:'duel-hero'}}};
const topOfHood=hero.body.top+71-40*121/48;
const y=playerHealthBarY(hero);
assert.ok(y+playerHealthBarSize(hero).outlineHeight/2+6<topOfHood);
hero.visual.y=140;
assert.equal(playerHealthBarY(hero),y,'pose must not move the health bar');
