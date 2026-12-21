import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import createEnemy from '../src/entities/createEnemy.js';
import {ENEMIES} from '../src/config/enemies.js';
import {bindDuelSheet,duelCell} from '../src/entities/duelSheet.js';

const frames=new Map();
const sheet={source:[{width:4*duelCell}],has:k=>frames.has(k),setFilter(){},add(k,_,x,y){frames.set(k,y)}};
bindDuelSheet({exists:()=>true,get:()=>sheet},'actor-grunt',false);
for(const [clip,start] of [['walk',16],['approach',28]]){
  const tops=clip==='walk'?[53,54,54,54,53,51]:[53,54,55,54,53,52];
  const heights=Array.from({length:12},(_,i)=>tops[i%6]+Math.floor((i+start)/4)*duelCell-frames.get(clip+i));
  heights.forEach((v,i)=>assert(Math.abs(v-heights[(i+1)%12])<=1));
}
function node(x,y,width,height,fillColor){
  return new Proxy({x,y,width,height,fillColor,alpha:1,rotation:0,scaleX:1,scaleY:1,active:true,visible:true,
    setPosition(x,y){Object.assign(this,{x,y});return this}
  },{get:(obj,k)=>obj[k]??function(){return this}});
}
for(const speed of [1,1.5,2]){
  const world={fixedStep:true,fps:60,timeScale:1/speed,_elapsed:0};
  const events=new EventEmitter();
  const scene={events,player:{x:0},getGameSpeed:()=>speed,textures:{exists:()=>true},
    add:{image:node,text:node,rectangle:node,container:node},
    physics:{world,add:{existing(e){e.body=Object.assign(node(),{enable:true,moves:true,velocity:{x:-90,y:0},blocked:{},position:{x:e.x},prevFrame:{x:e.x}})}}}};
  const e=createEnemy(scene,ENEMIES.archer,500,920);
  Object.assign(e,{isKnockbackActive:false,gravityPull:false,gravityReversalState:false,isCharging:false,isDashing:false,isCasting:false});
  const delta=1000/120;
  for(let i=0;i<48;i++){
    const prev=e.visual.x;
    e.body.prevFrame.x=e.x;
    world._elapsed+=delta;
    while(world._elapsed>=1000/60/speed){
      e.x-=1.5;
      world._elapsed-=1000/60/speed;
    }
    e.body.position.x=e.x;
    events.emit('postupdate',0,delta);
    if(i>3)assert(Math.abs(prev-e.visual.x-.75*speed)<1e-6);
    assert.equal(e.nameText.x,e.visual.x);
    assert.equal(e.x,e.body.position.x);
  }
  e.isKnockbackActive=true;
  e.x+=16;
  events.emit('postupdate',0,delta);
  assert.equal(e.visual.x,e.x);
}
