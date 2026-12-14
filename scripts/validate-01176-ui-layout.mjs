import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { SKILLS } from '../src/config/skills.js';
import { createPlayerRuntime } from '../src/config/balance.js';
import { RunStates } from '../src/core/CombatEvents.js';
import GameSpeedSystem from '../src/systems/GameSpeedSystem.js';
import UpgradeSystem from '../src/systems/UpgradeSystem.js';
import UiLayout,{normalizeUiLayout,uiBounds,moveUiGroup,choiceLayout,fitSafeViewport,UI_LAYOUT_KEY} from '../src/ui/uiLayout.js';
import { drawPixelSkillFrame } from '../src/ui/selectionFrameRenderer.js';
import { getSkillSelectionPreview } from '../src/ui/skillDetailContent.js';
globalThis.window??={};
const context={fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray([0,0,0,255])};},putImageData(){},createImageData(){return {data:new Uint8ClampedArray(4)};},clearRect(){}};
globalThis.document??={documentElement:{style:{}},createElement:()=>({getContext:()=>context,style:{}})};
globalThis.HTMLCanvasElement??=class {};
globalThis.Image??=class {set src(_){setTimeout(()=>this.onload?.(),0);}};
await import('../src/config/gameConfig.js');
const {default:GameScene}=await import('../src/scenes/GameScene.js');
const {default:Hud}=await import('../src/ui/Hud.js');
const {default:SkillBar}=await import('../src/ui/SkillBar.js');
const {default:HudSettings}=await import('../src/ui/HudSettings.js');
const {default:UpgradePanel}=await import('../src/ui/UpgradePanel.js');

function node(kind,x=0,y=0,w=0,h=0,fill=0,fillAlpha=1,style={},text=''){
 const n=new EventEmitter();
 const measure=()=>{
   const size=parseInt(style.fontSize)||20,wrap=style.wordWrap?.width||Infinity;
   const chunks=String(n.text).split('\n').flatMap(t=>{let line='',length=0;const result=[];for(const c of t){const cw=/[^\x00-\x7F]/.test(c)?size:size*.62;if(length+cw>wrap&&line){result.push(line);line='';length=0;}line+=c;length+=cw;}result.push(line);return result;});
   const widths=chunks.map(t=>Array.from(t).reduce((a,c)=>a+(/[^\x00-\x7F]/.test(c)?size:size*.62),0));
   n.width=style.fixedWidth||Math.max(1,...widths);n.height=style.fixedHeight||chunks.length*(size+4)+(chunks.length-1)*(style.lineSpacing||0);n.displayWidth=n.width;n.displayHeight=n.height;
   n.lines=chunks;
 };
 Object.assign(n,{kind,x,y,width:w,height:h,displayWidth:w,displayHeight:h,fill,fillAlpha,style,text,active:true,visible:true,originX:.5,originY:.5,alpha:1,depth:0,rects:[],texture:{key:kind},frame:{name:''},
  setPosition(x,y){this.x=x;this.y=y;return this;},setOrigin(x,y=x){this.originX=x;this.originY=y;return this;},setDepth(d){this.depth=d;return this;},setScrollFactor(v){this.scrollFactor=v;return this;},
  setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h;return this;},setScale(x,y=x){this.displayWidth=this.width*x;this.displayHeight=this.height*y;return this;},
  setText(v){this.text=v;measure();return this;},setVisible(v){this.visible=v;return this;},setAlpha(v){this.alpha=v;return this;},
  setInteractive(){this.interactive=true;return this;},disableInteractive(){this.interactive=false;return this;},
  setStrokeStyle(w,c,a=1){this.stroke=[w,c,a];return this;},setFillStyle(c,a=1){this.fill=c;this.fillAlpha=a;return this;},
  setTexture(k){this.texture.key=k;return this;},setFrame(f){this.frame.name=f;return this;},
  clear(){this.rects=[];return this;},fillStyle(c,a=1){this.color=c;this.drawAlpha=a;return this;},
  fillRect(x,y,w,h){this.rects.push({x,y,w,h,c:this.color,a:this.drawAlpha});return this;},
  fillRoundedRect(x,y,w,h,r){this.rects.push({x,y,w,h,r,c:this.color,a:this.drawAlpha});return this;},
  setMask(m){this.mask=m;return this;},createGeometryMask(){return {destroy(){this.destroyed=true;}};},
  getBounds(){return {x:this.x-this.displayWidth*this.originX,y:this.y-this.displayHeight*this.originY,width:this.displayWidth,height:this.displayHeight};},
  destroy(){this.destroyed=true;this.active=false;this.removeAllListeners();}
 });
 if(kind==='text')measure();
 return n;
}
function fixture(mode,storage){
 const created=[],add=n=>{created.push(n);return n;};
 const s={created,runMode:mode,runState:RunStates.RUNNING,modalPausedAt:null,playerData:createPlayerRuntime(),enemies:[],player:{body:{setVelocityX(){}}},input:new EventEmitter(),events:new EventEmitter(),time:{timeScale:1},
  physics:{world:{timeScale:1,isPaused:false,pause(){this.isPaused=true;},resume(){this.isPaused=false;}}},tweens:{setGlobalTimeScale(v){this.scale=v;},add(){}},
  textures:{exists:()=>true,get:()=>null},
  add:{rectangle:(x,y,w,h,c,a)=>add(node('rect',x,y,w,h,c,a)),circle:(x,y,r,c,a)=>add(node('circle',x,y,r*2,r*2,c,a)),
    text:(x,y,t,style)=>add(node('text',x,y,0,0,0,1,style,t)),graphics:()=>add(node('graphics',0,0)),image:(x,y,k,f)=>add(node(k,x,y,32,32).setFrame(f))},
  make:{graphics:()=>node('mask',0,0)},
  scene:{restart(){s.restarts=(s.restarts||0)+1;}},
  combatSystem:{pauseKnockbacks(){},resumeKnockbacks(){}},enemyBehaviors:{pause(){},resume(){}},
  stageSystem:{onSkillRewardClosed(){s.advances=(s.advances||0)+1;}},
  eventBus:{emit(){}},skillSystem:{cooldowns:new Map(),passiveState:{},getLevel(id){return s.playerData.skills.find(v=>v.id===id)?.level||0;},getData(id,level=this.getLevel(id)){return SKILLS[id]?.levels[level-1];},
    addOrLevel(id){const a=s.playerData.skills.find(v=>v.id===id);if(a){a.level++;return {applied:true};}if(s.playerData.skills.length>=6)return {needsReplacement:true};s.playerData.skills.push({id,level:1});return {applied:true};},
    replaceSkill(index,id){s.playerData.skills[index]={id,level:1};return {applied:true};}}
 };
 for(const key of ['getGameSpeed','cycleGameSpeed','getGameplayTime','hasBlockingModal','isGameplayPaused','beginGameplayPause','endGameplayPause','canEndGameplayPause','recoverStaleModalPause','isRewardChoiceModalOpen','hasNonRewardBlockingModal','resumeModalFlow','createRestartButton','createPlayerInfoButton','showStartingSkillChoice','claimStartingSkill'])s[key]=GameScene.prototype[key].bind(s);
 s.gameSpeed=new GameSpeedSystem(s);
 s.hud=new Hud(s);s.skillBar=new SkillBar(s);s.upgradePanel=new UpgradePanel(s);s.upgradeSystem=new UpgradeSystem(s);s.createRestartButton();s.createPlayerInfoButton();
 s.uiLayout=new UiLayout(s,storage);s.uiLayout.bind([...s.hud.nodes,s.restartButton,s.playerInfoButton],s.skillBar.nodes);
 s.hudSettings=new HudSettings(s);s.hud.setStage('阶段2 第8组 第3/3波');s.hud.update();
 return s;
}
function click(n,p={id:1,x:n.x,y:n.y,isDown:true}){assert.ok(n?.interactive);n.emit('pointerdown',p,0,0,{stopPropagation(){}});}
function setting(s,label){const t=s.hudSettings.nodes.find(n=>n.text===label);assert.ok(t,label);return s.hudSettings.nodes.find(n=>n.kind==='rect'&&n.interactive&&n.x===t.x&&n.y===t.y);}
const prefs=new Map(),storage={getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)};
assert.deepEqual(normalizeUiLayout({hud:'bad',tray:Infinity}),{hud:0,tray:1});
assert.deepEqual(normalizeUiLayout({hud:-10,tray:10}),{hud:0,tray:1});
assert.deepEqual(moveUiGroup({hud:0,tray:1},'hud',10000),{hud:1,tray:1});
assert.equal(uiBounds({hud:1,tray:0}).trayTop,924);
const css=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');assert.match(css,/inset: env\(safe-area-inset-top\) env\(safe-area-inset-right\) env\(safe-area-inset-bottom\) env\(safe-area-inset-left\)/);
for(const [w,h,inset] of [[720,1280,{}],[360,844,{top:47,bottom:34}],[980,720,{left:32,right:24,top:12,bottom:18}]]){
 const box=fitSafeViewport(w,h,inset);assert.ok(box.x>=(inset.left||0)&&box.y>=(inset.top||0));assert.ok(box.x+box.width<=w-(inset.right||0)+1e-6&&box.y+box.height<=h-(inset.bottom||0)+1e-6);
 for(const pos of [{hud:0,tray:1},{hud:1,tray:0}]){
  for(const count of [3,6]){
   const l=choiceLayout(pos,{count,canCancel:count===6});const last=l.firstY+(l.rows-1)*l.gapY+l.height/2;
   assert.ok(l.qualityY-15>l.hudBottom);assert.ok(last+12<l.detailTop);assert.ok(l.detailTop+54<l.detailBottom);assert.ok(l.detailBottom<=742&&l.detailBottom<l.trayTop);
  }
 }
}
// Frame is a closed rail with a transparent center, both corner accents and
// clean opposing corners. Full actual geometry is also used in docs preview.
for(const rarity of ['COMMON','RARE','EPIC']){
 const n=node('graphics');drawPixelSkillFrame(n,{x:170,y:300,width:144,height:162,rarity});
 const actual=(x,y)=>n.rects.some(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h);
 assert.ok(!actual(170,300));assert.ok(actual(170,225)&&actual(170,374)&&actual(104,300)&&actual(234,300),'all four tracks closed');
 for(let offset=-75;offset<=-64;offset++) assert.ok(actual(170,300+offset),'solid twelve-pixel rail across the top');
 for(let d=0;d<12;d++){
  for(const side of [37,38]){
   assert.ok(actual(98+side,225+d)&&actual(104+d,219+side),'top left vine joins both rails');
   assert.ok(actual(241-side,374-d)&&actual(235-d,380-side),'bottom right vine joins both rails');
  }
 }
 assert.ok(!n.rects.some(r=>r.x<218&&r.x+r.w>122&&r.y<348&&r.y+r.h>252),'corner leaves stay outside the 96px skill icon');
 assert.ok(n.rects.some(r=>r.y<225&&r.x<145)&&n.rects.some(r=>r.y>374&&r.x>195),'vines protrude at opposite corners');
 assert.ok(!n.rects.some(r=>r.x>215&&r.y<225),'upper right corner has no vine debris');
}
for(const mode of ['normal','test']){
 prefs.clear();
 const s=fixture(mode,storage);
 assert.equal(s.hud.speedButton,undefined);assert.ok(s.hud.settingsButton.interactive);assert.equal(s.getGameSpeed(),1);
 const oldSlotY=s.skillBar.slotNodes[0].box.y,oldHpY=s.hud.hpBg.y;
 click(s.hud.settingsButton);
 assert.ok(s.hudSettings.isOpen&&s.isGameplayPaused());s.recoverStaleModalPause();assert.notEqual(s.modalPausedAt,null);
 const before=s.getGameplayTime();click(setting(s,'2×'));assert.equal(s.getGameSpeed(),2);assert.equal(s.physics.world.isPaused,true);
 s.gameSpeed.advance(1000,s.isGameplayPaused());assert.equal(s.getGameplayTime(),before);
 click(setting(s,'1.5×'));assert.equal(s.getGameSpeed(),1.5);
 click(setting(s,'调整界面'));assert.ok(s.hudSettings.editing);
 const editor=s.hudSettings;
 click(editor.hudHandle,{id:3,x:360,y:100,isDown:true});s.input.emit('pointermove',{id:4,y:2000,isDown:true});assert.equal(s.hud.hpBg.y,oldHpY);
 s.input.emit('pointermove',{id:3,y:2000,isDown:true});assert.equal(s.hud.hpBg.y,oldHpY+44);s.input.emit('pointerup');
 click(editor.trayHandle,{id:2,x:360,y:1100,isDown:true});s.input.emit('pointermove',{id:2,y:-1000,isDown:true});assert.equal(s.skillBar.slotNodes[0].box.y,oldSlotY-62);
 s.input.emit('pointerup');
 assert.equal(s.uiLayout.bounds().trayTop,924);assert.equal(s.skillBar.trayBackground.displayHeight,356);
 click(setting(s,'保存'));assert.ok(!editor.editing&&editor.isOpen);
 assert.deepEqual(JSON.parse(prefs.get(UI_LAYOUT_KEY)),{hud:1,tray:0});
 click(setting(s,'返回'));assert.equal(s.isGameplayPaused(),false);s.gameSpeed.advance(1000,false);assert.equal(s.getGameplayTime(),before+1500);
 assert.equal(s.input.listenerCount('pointermove'),0);assert.equal(s.input.listenerCount('pointerup'),0);
 // Reopening the game reconstructs nodes using the normalized, constrained preference.
 const restarted=fixture(mode,storage);
 assert.equal(restarted.getGameSpeed(),1);assert.equal(restarted.hud.hpBg.y,oldHpY+44);assert.equal(restarted.skillBar.slotNodes[0].box.y,oldSlotY-62);
 click(restarted.hud.settingsButton);click(setting(restarted,'调整界面'));click(setting(restarted,'恢复默认'));assert.equal(restarted.hud.hpBg.y,oldHpY);click(setting(restarted,'取消'));assert.equal(restarted.hud.hpBg.y,oldHpY+44);
 click(setting(restarted,'调整界面'));click(setting(restarted,'恢复默认'));click(setting(restarted,'保存'));click(setting(restarted,'返回'));assert.deepEqual(JSON.parse(prefs.get(UI_LAYOUT_KEY)),{hud:0,tray:1});
 // Real reward entry. Open settings over a selected choice and edit without
 // performing another roll or confirming, then close ! and confirm normally.
 const offers=[{type:'newSkill',id:'one',skillId:'fire_seed'},{type:'newSkill',id:'two',skillId:'healing'},{type:'newSkill',id:'three',skillId:'giant_force'}];
 let rolls=0;restarted.upgradeSystem.rollOptions=()=>{rolls++;return offers;};
 restarted.upgradeSystem.requestSkillReward();
 const panel=restarted.upgradePanel;assert.ok(panel.isOpen&&restarted.isGameplayPaused());
 click(panel.cards[0].root);assert.equal(panel.state.selectedIndex,0);
 const oldY=panel.cards[0].y;
 click(restarted.hud.settingsButton);click(setting(restarted,'调整界面'));assert.equal(panel.cards[0].root.visible,false);
 click(restarted.hudSettings.hudHandle,{id:9,x:360,y:100,isDown:true});restarted.input.emit('pointermove',{id:9,y:900,isDown:true});restarted.input.emit('pointerup');
 click(setting(restarted,'保存'));assert.ok(panel.cards[0].root.visible);assert.ok(panel.cards[0].y>oldY);assert.equal(panel.state.selectedIndex,0);assert.equal(rolls,1);assert.deepEqual(panel.options,offers);
 click(setting(restarted,'2×'));click(setting(restarted,'返回'));assert.ok(restarted.isGameplayPaused());assert.equal(restarted.upgradeSystem.pending,1);assert.equal(restarted.playerData.skills.length,0);
 const info=panel.detailNodes.find(n=>n.text==='!');click(info);assert.ok(panel.infoOpen);panel.select(0);assert.equal(restarted.playerData.skills.length,0);
 const close=panel.detailNodes.find(n=>n.text==='×');click(close);assert.equal(panel.infoOpen,false);assert.equal(panel.state.selectedIndex,0);assert.ok(restarted.isGameplayPaused());
 click(panel.cards[0].root);assert.equal(restarted.playerData.skills[0].id,'fire_seed');assert.equal(rolls,1);assert.equal(restarted.upgradeSystem.pending,0);assert.equal(restarted.advances,1);
 // Layout changes do not displace the skill icon, name, badges or hit area relative to its cell.
 restarted.skillBar.update();const slot=restarted.skillBar.slotNodes[0];assert.equal(slot.icon.frame.name,'fire_seed');assert.equal(slot.text.x-slot.box.x,32);assert.equal(slot.box.y,slot.frame.y);
 restarted.hudSettings.destroy();restarted.upgradePanel.hide();restarted.skillBar.destroy();restarted.hud.destroy();
}
// The details use target-level configured data, including normal-only laser damage.
const laserNormal=getSkillSelectionPreview('laser_eyes',2,'normal'),laserTest=getSkillSelectionPreview('laser_eyes',2,'test');
assert.notDeepEqual(laserNormal.parameters,laserTest.parameters);assert.ok(laserNormal.parameters.some(t=>t.includes('冷却时间')));
assert.ok(getSkillSelectionPreview('fire_seed',3,'normal').changes.some(t=>t.includes('伤害')));
if(process.env.UI_LAYOUT_PREVIEW){
 const s=fixture('normal',{getItem:()=>null,setItem(){}});
 s.playerData.hp=430;s.playerData.maxHp=500;s.playerData.mana=62;s.playerData.maxMana=100;s.playerData.stamina=75;s.playerData.maxStamina=100;s.playerData.gold=128;s.playerData.level=5;
 s.playerData.skills=[{id:'fire_seed',level:2},{id:'healing',level:1},{id:'giant_force',level:1}];
 s.hud.update();s.skillBar.update();
 const offers=[{type:'skillLevel',skillId:'healing'},{type:'skillLevel',skillId:'giant_force'},{type:'skillLevel',skillId:'fire_seed'}];
 s.upgradePanel.show({title:'技能三选一',options:offers,onConfirm(){}});s.upgradePanel.select(2);
 const dump=()=>s.created.filter(n=>n.active&&n.visible).map(n=>({kind:n.kind,x:n.x,y:n.y,originX:n.originX,originY:n.originY,width:n.displayWidth,height:n.displayHeight,baseWidth:n.width,baseHeight:n.height,fill:n.fill,fillAlpha:n.fillAlpha,alpha:n.alpha,depth:n.depth,rects:n.rects,stroke:n.stroke,text:n.text,lines:n.lines,style:n.style,texture:n.texture?.key,frame:n.frame?.name,masked:!!n.mask}));
 const preview={selection:dump(),clip:s.upgradePanel.detailClip?.rects?.[0]};
 click(s.hud.settingsButton);preview.settings=dump();
 click(setting(s,'调整界面'));preview.editor=dump();
 writeFileSync(process.env.UI_LAYOUT_PREVIEW,JSON.stringify(preview));
}
console.log('PASS 01176: bounded layout/safe-area model, vine geometry, live settings and legal game speed, normalized drag/save/cancel/default/restart, no early reward confirm, detail modal and target-level data');
