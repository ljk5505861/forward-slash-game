import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import '../src/skills/handlers/index.js';
import { formatSkillSelectionOption } from '../src/ui/selectionFormatters.js';
globalThis.window??={};
const context={fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray([0,0,0,255])};},putImageData(){},createImageData(){return {data:new Uint8ClampedArray(4)};},clearRect(){}};
globalThis.document??={documentElement:{style:{}},createElement:()=>({getContext:()=>context,style:{}})};
globalThis.navigator??={userAgent:'node'};
globalThis.HTMLCanvasElement??=class {};
globalThis.Image??=class { set src(_value){setTimeout(()=>this.onload?.(),0);} };
const {default:UpgradePanel}=await import('../src/ui/UpgradePanel.js');
function node(x=0,y=0,text='',style={}){
 const n=new EventEmitter();const size=parseInt(style.fontSize)||22,width=style.wordWrap?.width||624;
 const lines=String(text).split('\n').reduce((sum,t)=>sum+Math.max(1,Math.ceil(t.length/(width/size))),0);
 Object.assign(n,{x,y,text,style,width,height:lines*(size+6),destroyed:false,visible:true});
 for(const method of ['setOrigin','setScrollFactor','setDepth','setInteractive','setStrokeStyle','fillStyle','fillRect'])n[method]=(...args)=>{n[method+'Args']=args;return n;};
 n.setMask=mask=>{n.mask=mask;return n;};n.destroy=()=>{n.destroyed=true;n.removeAllListeners();};
 n.createGeometryMask=()=>({destroyed:false,destroy(){this.destroyed=true;}});
 return n;
}
const scene={input:new EventEmitter(),events:new EventEmitter(),
 add:{text:node,rectangle:(x,y,w,h)=>Object.assign(node(x,y),{width:w,height:h})},make:{graphics:()=>node()}};
const unrelated=()=>{};scene.input.on('pointermove',unrelated);
const panel=new UpgradePanel(scene);
const fmt=(type,level)=>formatSkillSelectionOption({type,skillId:'fire_seed'},{skills:[{id:'fire_seed',level}]});
const upgrade=fmt('skillLevel',2);
assert.equal(upgrade.milestoneRows[0].activatesNow,true);
assert.equal(fmt('myriadCopySkill',3).milestoneRows[0].activatesNow,false);
assert.equal(fmt('skillLevel',3).milestoneRows[0].active,true);
const neutron=formatSkillSelectionOption({type:'newSkill',skillId:'neutron_star'},{skills:[]});
assert.ok(neutron.effectLines.join('\n').includes('单体脉冲72'));assert.ok(!neutron.effectLines.join('\n').includes('Lv3'));
assert.equal(neutron.milestoneRows.length,3);assert.ok(neutron.milestoneRows.every(row=>row.text.length>0));
panel.detailTop=448;panel.detailBottom=742;
panel.createDetails(upgrade);
assert.ok(!panel.detailNodes.some(n=>!n.text&&n.height>400),'no opaque detail backdrop over battlefield');
assert.ok(panel.detailNodes.find(n=>n.text==='!'));
assert.ok(!panel.detailNodes.some(n=>n.text==='等级成长'||n.text==='获得'));
assert.ok(panel.detailNodes.find(n=>n.text?.startsWith('Lv.3')).text.includes('本次激活'));
assert.equal(panel.detailNodes.find(n=>n.text?.startsWith('Lv.6')).style.color,'#f2f6ff');
const summary=panel.detailNodes.filter(n=>n.text&&!['!','火种'].includes(n.text));
assert.ok(summary.every(n=>n.mask||n.y+n.height<=742),'summary has a clipped safe area');
for(const top of [448,572,640]){
 panel.detailTop=top;panel.detailBottom=742;
 const long={...upgrade,preview:{...upgrade.preview,description:'长说明'.repeat(300),parameters:['伤害：100','冷却时间：4秒','法力消耗：8',...Array(80).fill('详细范围与机制')]},milestoneRows:upgrade.milestoneRows};
 panel.state.open();panel.state.select(0,{id:'same'});
 panel.createDetails(long);
 const summaryNodes=[...panel.detailNodes],info=summaryNodes.find(n=>n.text==='!');
 info.emit('pointerdown',{id:1},0,0,{stopPropagation(){}});
 assert.equal(panel.infoOpen,true);assert.equal(panel.state.selectedIndex,0);
 assert.ok(summaryNodes.every(n=>n.destroyed));
 assert.ok(panel.detailNodes.some(n=>n.text?.includes('冷却时间：4秒')));
 const mask=panel.detailMask,clip=panel.detailClip,oldNodes=[...panel.detailNodes],hit=oldNodes.find(n=>n.listenerCount('pointerdown')&&n.height>100&&n.width===672);
 assert.ok(hit&&mask&&clip);
 const last=oldNodes.find(n=>n.text?.startsWith('Lv.9'));
 const origin=last.y;
 // Mask remains screen-space as the camera moves: no shifted/clipped right edge.
 for(const worldScroll of [0,120,720,2400]){
   const factor=clip.setScrollFactorArgs[0],textFactor=last.setScrollFactorArgs[0];
   assert.equal(factor,0);assert.equal(textFactor,0);
   assert.equal(24-worldScroll*factor,24);assert.ok(last.x+632-worldScroll*textFactor<=696);
 }
 hit.emit('pointerdown',{id:7,y:650});scene.input.emit('pointermove',{id:7,y:-10000,isDown:true});scene.input.emit('pointerup');
 assert.ok(last.y<origin&&last.y+last.height<=880,'last real milestone reachable');
 const close=oldNodes.find(n=>n.text==='×');close.emit('pointerdown',{id:1},0,0,{stopPropagation(){}});
 assert.equal(panel.infoOpen,false);assert.equal(panel.state.selectedIndex,0);assert.ok(oldNodes.every(n=>n.destroyed));assert.ok(mask.destroyed&&clip.destroyed);
}
panel.hide();assert.deepEqual(scene.input.listeners('pointermove'),[unrelated]);
assert.equal(scene.input.listenerCount('pointerup'),0);assert.equal(scene.events.listenerCount('shutdown'),0);
panel.createDetails(upgrade);const remaining=[...panel.detailNodes];scene.events.emit('shutdown');assert.ok(remaining.every(n=>n.destroyed));
console.log('PASS 01116: bounded concise summary, complete level detail, camera-safe scroll, close preserves choice, cleanup');
