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
panel.skillLayout=true;
panel.cards=[124,360,596].map(x=>({x}));
panel.formatted=[upgrade,neutron,fmt('newSkill',0)];
for(const top of [448,510]){
 panel.detailTop=top;panel.detailBottom=742;
 panel.createDetails();
 assert.equal(panel.detailNodes.length,6);
 for(const [i,n] of panel.detailNodes.entries()){
   assert.equal(n.x,panel.cards[Math.floor(i/2)].x);
   assert.deepEqual(n.setOriginArgs,[.5,0]);
   assert.ok(n.text&&n.text!=='!'&&n.y+n.height<=742,n.text);
 }
 assert.ok(panel.detailNodes[1].text.includes(upgrade.preview.changes[0]));
 const old=panel.detailNodes.slice();panel.clearDetails();assert(old.every(n=>n.destroyed));
}
console.log('PASS: aligned skill summaries, level changes and cleanup');
