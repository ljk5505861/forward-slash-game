import assert from 'node:assert/strict';
import '../src/skills/handlers/index.js';
import { makeScene, enemy, visual, runPassives, Bus } from './strength-scene.mjs';

function setup(level){
  const s=makeScene(), images=[], labels=[];
  s.events=new Bus();
  s.textures={exists:()=>true};
  s.add.image=(x,y,key)=>{
    const image={...visual(),key,width:320,height:160,setAlpha(a){this.alpha=a;return this;}};
    images.push(image);
    return image;
  };
  s.add.graphics=()=>({...visual(),clear(){},fillStyle(){return this;},fillTriangle(){},fillCircle(){},fillEllipse(){},fillPoints(){}});
  s.add.text=(x,y,text)=>{
    const node={...visual(),x,y,text,setY(y){this.y=y;return this;},setAlpha(a){this.alpha=a;return this;}};
    labels.push(node);
    return node;
  };
  if(level)s.playerData.skills=[{id:'last_stand',level}];
  runPassives(s);
  const render=ms=>{s.now=ms;s.events.emit('prerender');};
  const hit=(e,overrides={})=>s.combatSystem.damageEnemy(e,100,{
    source:'skill',tags:['physical'],critResolved:true,crit:true,noKnockback:true,...overrides
  });
  return {s,images,labels,hit,render};
}
{
  const {s,hit,render,images}=setup(0);
  hit(enemy({hp:1000}));
  render(60);
  assert.equal(images.length,0);
  assert.equal(s.floatTexts.length,1);
}
for(const level of [1,9]){
  const {s,hit,render,images,labels}=setup(level);
  const e=enemy({hp:3000});
  e.visual={active:true,rotation:0,x:e.x};
  s.enemies=[e];
  hit(e,{crit:false});
  hit(e,{tags:['fire']});
  render(0);
  assert.equal(s.floatTexts.length,2);
  assert(!images.some(o=>o.visible));
  const before=e.hp;
  hit(e,{source:'attack'});
  const damage=before-e.hp;
  assert.equal(damage,level===9?180:115);
  render(16);
  assert(images.every(o=>o.visible));
  assert.equal(labels.length,0);
  render(50);
  assert.equal(images.find(o=>o.key==='jidao-guardian').alpha,level===9 ? .61 : .57);
  assert.equal(labels[0].text,'-'+damage+'!');
  assert(e.visual.rotation>0);
  assert.equal(e.x,380);
  assert.equal(s.floatTexts.length,2);
  s.events.emit('render');
  assert.equal(e.visual.rotation,0);
  assert.equal(e.visual.x,380);
  assert.equal(e.hp,before-damage);
  hit(e);
  hit(enemy({x:500,hp:3000,isBoss:true}));
  render(90);
  assert.equal(images.length,2);
  assert.equal(labels.length,3);
  s.events.emit('render');
  render(401);
  assert(images.every(o=>!o.visible));
  render(700);
  assert(labels.every(o=>o.destroyed));
  s.skillSystem.removeSkillRuntime('last_stand');
  assert(images.every(o=>o.destroyed));
  assert.equal(s.events.map.get('prerender').length,0);
  s.skillSystem.ensurePassiveBound('last_stand');
  hit(e);
  e.active=false;
  e.visual=null;
  render(740);
  assert.equal(labels.length,4);
  s.events.emit('shutdown');
  assert(images.every(o=>o.destroyed));
  assert(labels.every(o=>o.destroyed));
}
{
  const {s,hit,labels,render}=setup(9);
  const e=enemy({hp:12});
  s.enemies=[e];
  hit(e);
  render(34);
  assert.equal(labels[0].text,'-12!');
  s.playerData.skills=[];
  runPassives(s);
  assert.equal(s.skillSystem.passiveState.jidaoView,undefined);
  assert(labels[0].destroyed);
}
console.log('Jidao crit routing, damage, overlay, recoil, kill and cleanup passed');
