import { createDeparture } from '../src/ui/Departure.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { EventEmitter } from "node:events";
import { BALANCE, createPlayerRuntime } from '../src/config/balance.js';
import { RunStates } from '../src/core/CombatEvents.js';
const source=fs.readFileSync(new URL('../src/scenes/GameScene.js',import.meta.url),'utf8');
const methods=source.slice(source.indexOf('  showStartMenu(){'),source.indexOf('  queueArtifactReward('));
const Entry=vm.runInNewContext(`(class { ${methods} })`,{createDeparture,RunStates,DESIGN_WIDTH:720,DESIGN_HEIGHT:1280});
function harness(){
 const s=new Entry();s.playerData=createPlayerRuntime();s.created=[];s.starts=0;s.choices=0;s.added=[];
 const object=(text)=>{const o={text,list:[],each(fn){this.list.forEach(fn);},visible:true,interactive:false,handlers:{},add(items){this.list.push(...(Array.isArray(items)?items:[items]));return this;},on(name,fn){this.handlers[name]=fn;return this;},destroy(){this.destroyed=true;},setVisible(v){this.visible=v;return this;},setInteractive(){this.interactive=true;return this;},disableInteractive(){this.interactive=false;return this;}};for(const k of ['setScrollFactor','setDepth','setOrigin','setDisplaySize','setStrokeStyle','setFlipX','fillStyle','fillRoundedRect'])o[k]=()=>o;s.created.push(o);return o;};
 s.children={list:[]};s.cameras={main:{ignore(){},followOffset:{x:720*(BALANCE.camera.playerScreenAnchorX-.5)}}};
 s.events=new EventEmitter();s.player={x:220};

 s.add={graphics:()=>object(),container:()=>object(),image:(x,y,key)=>Object.assign(object(),{x,y,key}),rectangle:(x,y,w,h)=>Object.assign(object(),{x,y,w,h}),text:(x,y,text)=>Object.assign(object(text),{x,y})};
 s.beginGameplayPause=()=>{s.paused=true;};s.endGameplayPause=()=>{s.paused=false;};
 s.runMode='normal';s.stageSystem={updateHud(){},start(){s.starts++;}};s.hud={setStatus(){}};
 s.upgradeSystem={rollStartingOptions(){s.choices++;return [{skillId:'fireball'}];}};
 s.upgradePanel={show(config){s.choice=config;},hide(){s.choice=null;}};
 s.skillSystem={addOrLevel(id){s.added.push(id);}};
 return s;
}
const s=harness();
s.showStartMenu();
assert.equal(s.created.find(n=>n.text==='Lv. '+s.playerData.level).x,180);
assert.equal(s.paused,true);
assert.equal(s.startRun('test'),false);
assert.equal(s.starts,0);
assert.equal(s.choices,0);
assert.ok(s.created.filter(n=>n.key).every(n=>n.key==='shop-goods'),'no substitute background or hero');
for(const label of ['角色','技能','战斗','遗物','物品','出 发'])assert.ok(s.created.some(n=>n.text===label));
const buttons=s.created.filter(n=>n.handlers.pointerup&&n.x===574&&n.y===873);
assert.equal(buttons.length,1);
const [start]=buttons,panel=s.startMenu;
assert.equal(start.w,209);
assert.equal(start.h,84);
const count=s.created.length;
start.handlers.pointerup();
start.handlers.pointerup();
for(const travel of [0,40,80,128,240,548,800]){
 s.player.x=BALANCE.player.startX+travel;
 s.events.emit('postupdate',0,50);
 assert.equal(360+s.cameras.main.followOffset.x,180,'fixed camera at travel '+travel);
}
assert.equal(s.created.length,count);
assert.ok(panel.destroyed);
assert.equal(s.startMenu,null);
assert.equal(s.starts,1);
assert.equal(s.runMode,'normal');
assert.equal(s.runState,RunStates.RUNNING);
assert.equal(s.paused,false);
assert.equal(s.choices,0);
assert.deepEqual(s.added,[]);
assert.equal(s.playerData.attack,20);
assert.equal(s.playerData.healthRegenPerSecond,1);
console.log('PASS single tap normal entry, no replacement scene or skill menu');
