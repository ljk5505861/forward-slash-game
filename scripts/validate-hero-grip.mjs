import TargetingSystem from '../src/systems/TargetingSystem.js';
import { RunStates } from '../src/core/CombatEvents.js';
import {readFileSync} from 'node:fs';
import {attachEnemyMotion} from '../src/entities/enemyMotion.js';
import {duelCell,duelFeet} from '../src/entities/duelSheet.js';
import {playerHitTextY} from '../src/ui/PlayerHealthBar.js';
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
enemy.playAttack();
events.emit(CombatEvents.PLAYER_DAMAGED,{hpDamage:1});
events.emit(CombatEvents.ENEMY_HIT,{enemy,damage:1});
for(let i=0;i<6;i++) check(130+40*i,'attack'+i);
check(370,'hurt0');
for(const a of [player,enemy]) a.visual.emit('destroy');
assert.equal(events.eventNames().length,0);
assert.equal(enemy.playAttack,undefined);
console.log('PASS independent boots, boot and weapon attachments, full simultaneous swings, recoil and cleanup');

const hero={body:{top:160,height:71,width:32},visual:{texture:{key:'duel-hero'}}};
const topOfHood=hero.body.top+71-40*121/48;
const y=playerHealthBarY(hero);
assert.ok(y+playerHealthBarSize(hero).outlineHeight/2+6<topOfHood);
hero.visual.y=140;
assert.equal(playerHealthBarY(hero),y,'pose must not move the health bar');

// Observe the actual baked hero frames, including translation inherited from
// the body. No stepping motion may lift the head or the upright sword.
const baked=new Map(), stack=[];
let x=0,yOffset=0,angle=0,parts=[];
const context={
  save(){stack.push([x,yOffset,angle]);},
  restore(){[x,yOffset,angle]=stack.pop();},
  translate(dx,dy){x+=dx;yOffset+=dy;},
  rotate(delta){angle+=delta;},scale(){},fillRect(){},
  drawImage(layer,dx,dy){parts.push({height:layer.height,x:x+dx,y:yOffset+dy,angle});},
};
scene.textures={
  exists:()=>false,get:()=>({source:[{scaleMode:1}]}),
  createCanvas:()=>({getContext:()=>context,refresh(){},setFilter(){},
    add(name,_,left,top){
      baked.set(name,parts.map(p=>({...p,x:p.x-left,y:p.y-top})));
      parts=[];
    }}),
};
scene.balance={player:{speedX:185}};
scene.runMode='normal';
scene.currentTarget=null;
player.visual.scaleX=121/48;
const run=attachMotion(scene,player,'hero');
const spans=[];
for(const clip of ['walk','sprint']){
  const hood=[],sword=[],feet=[];
  for(let i=0;i<12;i++){
    const layers=baked.get(clip+i);
    hood.push(layers.find(p=>p.height===12).y);
    sword.push(layers.find(p=>p.height===14).y);
    feet.push(layers.filter(p=>p.height===4)[1].x);
  }
  assert.equal(new Set(hood).size,1);
  assert.equal(new Set(sword).size,1);
  spans.push(Math.max(...feet)-Math.min(...feet));
}
assert.ok(spans[1]>spans[0] && spans[0]>0);
function move(speed,ms){
  player.body.velocity.x=speed;
  time+=ms;
  run();
  return player.visual.frame;
}
assert.match(move(129.5,180),/^walk/);
assert.match(move(154,32),/^walk/);
const fastFrame=move(156,16);
assert.match(fastFrame,/^sprint[1-9]/,'speed transitions preserve the step phase');
assert.equal(move(0,0),fastFrame,'pause holds the frame');
assert.match(move(129.5,32),/^walk/);
assert.match(move(0,16),/^idle/);
player.visual.emit('destroy');
console.log('PASS steady hood and sword, stride length, speed transition, pause and stop');


// Measure the weapon in the baked player frames, not a second copy of the pose table.
const swordAngle=name=>Math.round(baked.get(name).find(p=>p.height===14).angle*180/Math.PI);
assert.equal(swordAngle('ready2'),-40);
assert.equal(swordAngle('attack2'),135);
assert.ok(swordAngle('attack0')<90 && swordAngle('attack1')>90);
assert.ok(swordAngle('attack3')<swordAngle('attack2'));
const hoodX=name=>baked.get(name).find(p=>p.height===12).x;
assert.ok(hoodX('attack0')<hoodX('idle0'),'head stays back at contact');
for(const clip of ['ready','attack']){
  const count=clip==='ready'?4:6;
  for(let i=0;i<count;i++){
    assert.deepEqual(baked.get(clip+i).slice(0,2),baked.get('idle0').slice(0,2),'feet stay planted');
  }
}
console.log('PASS player sword arc, contact pose and planted feet');

// Exercise named frames on the shipped illustrated sheets as well as the
// procedural fallback above. The two actors release on the same tick.
{
  const sheets=new Map([['cozy-combat',{source:[{scaleMode:1}]}]]);
  for(const [key,file] of [['duel-hero','hero'],['actor-grunt','warrior']]){
    const bytes=readFileSync(new URL('../src/assets/duel-'+file+'.png',import.meta.url));
    const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
    const cols=file==='hero'?6:4;
    assert.equal(width,cols*duelCell);
    assert.equal(height,(file==='hero'?9:10)*duelCell);
    const frames=new Map();
    sheets.set(key,{source:[{width}],setFilter(){},has:name=>frames.has(name),frames,
      add(name,source,x,y,w,h){
        assert.ok(x>=0&&x+w<=width&&y>=0&&y+h<=height);
        assert.ok(!frames.has(name));
        frames.set(name,y/h*cols+x/w);
      }});
  }
  const hero=actor(0),foe=actor(86);
  for(const a of [hero,foe]){
    a.height=a===hero?78:83;
    Object.assign(a.visual,{
      scaleX:121/48,setTexture(key){this.key=key;return this;},
      setOrigin(x,y){this.originY=y;return this;},setScale(k){this.scaleX=k;return this;},
      setFrame(name){this.frame=sheets.get(this.key).frames.get(name);assert.notEqual(this.frame,undefined);}
    });
  }
  Object.assign(foe,{enemyId:'grunt',nextAttackAt:0,attackRange:86,alpha:1});
  const s={...scene,player:hero,currentTarget:foe,textures:{createCanvas(){},exists:k=>sheets.has(k),get:k=>sheets.get(k)}};
  time=0;
  const h=attachMotion(s,hero,'hero'),e=attachEnemyMotion(s,foe);
  for(const a of [hero,foe])assert.ok(Math.abs((duelFeet-duelCell*a.visual.originY)*a.visual.scaleX-a.height/2)<1e-6);
  const frames=sheets.get('duel-hero').frames;
  for(let i=0;i<12;i++) assert.equal(frames.get('walk'+i),16+i);
  assert.equal(hero.visual.scaleX,.9);
  assert.equal(foe.visual.scaleX,.9);
  hero.body.top=0;hero.body.height=71;
  assert.ok(playerHealthBarY(hero)+7<71-hero.artHeight);
  assert.ok(playerHitTextY(hero,106)+18<playerHealthBarY(hero)-5);
  events.emit(CombatEvents.PLAYER_ATTACK,{enemy:foe});foe.playAttack('melee');
  h();e();assert.deepEqual([hero.visual.frame,foe.visual.frame],[8,9]);
  time=40;h();e();assert.deepEqual([hero.visual.frame,foe.visual.frame],[9,10]);
  for(const [at,pose] of [[80,10],[120,8],[160,11],[200,4]]){
    time=at;h();assert.equal(hero.visual.frame,pose,'sword recovery at '+at);
  }
  foe.isDefeated=true;foe.alpha=0;time=300;e();assert.equal(foe.visual.frame,15);
  s.runState=RunStates.RUNNING;
  s.enemies=[foe];
  s.balance={player:{encounterDistance:520,speedX:185}};
  s.targeting=new TargetingSystem(s);
  s.combatSystem={nextPlayerAttackAt:2000,isPlayerAttackRecovering:t=>t<500};
  h();assert.equal(hero.visual.frame,5,'recovery after lethal hit');
  time=501;h();assert.equal(hero.visual.frame,0,'stopped, no living enemy');
  Object.assign(foe,{hp:1,isDefeated:false,x:520});
  time=520;h();assert.equal(hero.visual.frame,5,'guard at encounter boundary');
  foe.x=521;time=540;h();assert.equal(hero.visual.frame,0,'outside encounter range');
  foe.x=-30;time=560;h();assert.equal(hero.visual.frame,5,'enemy behind hero');
  hero.body.velocity.x=129.5;time=580;h();assert.ok(hero.visual.frame>=16&&hero.visual.frame<28);
  hero.body.velocity.x=0;
  events.emit(CombatEvents.PLAYER_ATTACK,{enemy:foe});
  h();assert.equal(hero.visual.frame,8);
  s.shopPanel={isOpen:true};h();assert.equal(hero.visual.frame,0,'shop on frozen attack frame');
  s.shopPanel.isOpen=false;s.runState=RunStates.REST;h();assert.equal(hero.visual.frame,0);
  s.runState=RunStates.STARTING;h();assert.equal(hero.visual.frame,0);
  s.runState=RunStates.DEFEAT;s.time={now:100};h();assert.equal(hero.visual.frame,12);
  hero.visual.emit('destroy');foe.visual.emit('destroy');
  assert.equal(foe.playAttack,undefined);
}
console.log('PASS illustrated duel sheet bounds, feet, HUD clearance, contact, death and cleanup');
