import assert from 'node:assert/strict';
import { GAME_VERSION } from '../src/config/version.js';

import { SkillBar, makeScene } from './skill-bar-fixture.mjs';
import { readFileSync } from 'node:fs';

assert.equal(GAME_VERSION,JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version);

function openDetail(opts){ const {scene,calls}=makeScene(opts); const bar=new SkillBar(scene); bar.showDetail(0); return {bar,scene,calls}; }
function localPoint(node,worldX,worldY){ return {localX:worldX-(node.x-node.width*node.originX),localY:worldY-(node.y-node.height*node.originY)}; }
function hitTest(node,worldX,worldY){ const {localX,localY}=localPoint(node,worldX,worldY); return !!node.hitAreaCallback?.(node.hitArea,localX,localY); }
function dispatchPointerDownIfHit(node,pointer,event){ if(!hitTest(node,pointer.x,pointer.y)) return false; const {localX,localY}=localPoint(node,pointer.x,pointer.y); node.handlers.pointerdown?.(pointer,localX,localY,event); return true; }

let {bar,scene,calls}=openDetail();
const detail=bar.detail;
assert.ok(detail.copyButton,'myriad detail creates fixed copy button');
assert.equal(detail.body.children.includes(detail.copyButton.bg),false,'button background is not inside scroll body container');
assert.equal(detail.body.children.includes(detail.copyButton.label),false,'button label is not inside scroll body container');
assert.ok(detail.copyButton.bg.interactive,'enabled button has independent interactive background');
assert.deepEqual(detail.copyButton.bg.hitArea,{x:0,y:0,width:660,height:116},'default rectangle hitArea starts at local 0,0 and covers the full button');
assert.ok(hitTest(detail.copyButton.bg,31,787),'left-top inside point hits the button');
assert.ok(hitTest(detail.copyButton.bg,360,844),'center point hits the button');
assert.ok(hitTest(detail.copyButton.bg,689,901),'right-bottom inside point hits the button');
assert.equal(hitTest(detail.copyButton.bg,29,844),false,'left outside point misses the button');
assert.equal(hitTest(detail.copyButton.bg,691,844),false,'right outside point misses the button');
assert.equal(hitTest(detail.copyButton.bg,360,785),false,'top outside point misses the button');
assert.equal(hitTest(detail.copyButton.bg,360,903),false,'bottom outside point misses the button');
assert.ok(detail.copyButton.bg.depth>detail.body.depth,'button background is above scrolling body');
assert.ok(detail.copyButton.label.depth>detail.body.depth,'button label is above scrolling body');
assert.equal(detail.maxScroll,Math.max(0,detail.bodyText.height-300),'maxScroll uses reserved fixed-button body height');

let stopped=0;
assert.equal(dispatchPointerDownIfHit(detail.copyButton.bg,{id:7,x:360,y:844},{stopPropagation(){stopped+=1;}}),true,'center hit dispatches pointerdown');
assert.equal(stopped,1,'Phaser event parameter stops propagation on pointerdown');
assert.equal(calls.show,1,'button click opens myriad selection panel');
assert.equal(bar.detail,null,'button click closes detail before selection opens');
assert.ok(scene.upgradePanel.last,'selection panel is open after detail closes');

scene.upgradePanel.last.onCancel();
assert.ok(bar.detail,'cancel returns to refreshed skill detail');
assert.equal(scene.playerData.myriadAfterimageChangeCount,1,'cancel does not consume change count');
scene.upgradePanel.last=null;
assert.equal(dispatchPointerDownIfHit(bar.detail.copyButton.bg,{id:8,x:360,y:844},{stopPropagation(){}}),true,'confirmed replacement click is dispatched only after hit test');
assert.equal(scene.upgradePanel.last.onConfirm({skillId:'fireball'}),true,'confirming replacement succeeds');
assert.equal(scene.playerData.myriadAfterimageSkillId,'fireball');
assert.equal(scene.playerData.myriadAfterimageChangeCount,0);
assert.ok(bar.detail,'confirm returns to refreshed skill detail');
assert.match(bar.detail.copyButton.label.text,/当前复制：火球/);
assert.match(bar.detail.copyButton.label.text,/剩余更换次数：0/);

({bar}=openDetail({changeCount:0}));
assert.ok(!bar.detail.copyButton.bg.handlers.pointerdown,'zero-count button has no pointerdown handler');
assert.match(bar.detail.copyButton.label.text,/暂无更换次数/);

({bar,scene}=openDetail());
bar.startScroll({id:1,x:360,y:844});
assert.equal(bar.detail.isDragging,false,'pointerdown inside button bounds does not start dragging');
bar.startScroll({id:2,x:300,y:300});
assert.equal(bar.detail.isDragging,true,'body pointerdown still starts scroll');
bar.dragScroll({id:2,x:300,y:240});
assert.ok(bar.detail.scrollY>=0,'body drag path remains active');
const before=bar.detail.scrollY;
bar.endScroll({id:2,x:300,y:240});
assert.equal(bar.detail.isDragging,false);
bar.startScroll({id:3,x:300,y:300});
bar.dragScroll({id:3,x:360,y:844});
bar.endScroll({id:3,x:360,y:844});
assert.equal(scene.upgradePanel.last,null,'scrolling body does not invoke copy button click');

({bar,scene}=openDetail());
bar.showDetail(1);
assert.equal(bar.detail.copyButton,null,'ordinary skill detail does not show myriad copy button');

({bar,calls}=openDetail({getData:false}));
assert.equal(dispatchPointerDownIfHit(bar.detail.copyButton.bg,{id:9,x:360,y:844},{stopPropagation(){}}),true,'failed-open click is dispatched only after hit test');
assert.ok(bar.detail,'failed selection opening restores detail immediately');
assert.equal(calls.show,0,'failed opening does not leave a selection panel');

({bar}=openDetail());
const firstBg=bar.detail.copyButton.bg;
bar.hideDetail();
bar.showDetail(0);
assert.equal(firstBg.destroyed,true,'closing detail destroys old button nodes');
assert.ok(bar.detail.copyButton.bg.handlers.pointerdown,'reopened detail has exactly one active button handler');

console.log('Myriad detail touch validation passed.');

{
  const {scene}=makeScene();
  scene.playerData.skills=[];
  const bar=new SkillBar(scene);
  const frames=bar.nodes.filter(n=>n.type==='skill-slot-frame');
  assert.equal(frames.length,6);
  assert.equal(scene.playerData.skills.length,0);
  const pointer={id:1};
  for(const [i,{box,icon,text}] of bar.slotNodes.entries()){
    const frame=frames[i];
    assert.deepEqual(frame.getBounds(),box.getBounds());
    assert.ok(frame.depth<text.depth && !frame.interactive && box.interactive);
    const {x,y,width,height}=frame.getBounds();
    assert.ok(x>=0 && x+width<=720 && y>=1020 && y+height<=1280);
    assert.match(text.text,/空技能槽/);
    assert.equal(frame.visible,false);
    assert.equal(icon.visible,false);
    assert.equal(box.strokeColor,0x29283e);
    assert.equal(box.strokeWidth,5);
    assert.equal(box.fillColor,0x222236);
    assert.equal(box.fillAlpha,1);
    box.handlers.pointerdown(pointer);
    assert.equal(bar.longPress,null);
  }
  for(const [id,quality,color] of [
    ['super_speed','COMMON',[255,255,255]],
    ['shoulder_missile','FINE',[72,212,106]],
    ['overload_core','RARE',[74,163,255]],
    ['soul_destroying_needle','EPIC',[182,108,255]],
    ['human_god','LEGENDARY',[255,194,71]],
    ['mantra_heavenly_book','MYTHIC',[255,75,75]]
  ]){
    scene.playerData.skills=[{id,level:1}];
    bar.update();
    const key=frames[0].texture.key;
    assert.equal(key,'skill-slot-frame-'+quality);
    assert.equal(frames[0].visible,true);
    assert.equal(bar.slotNodes[0].icon.frame.name,id);
    assert.equal(bar.slotNodes[0].icon.visible,true);
    assert.equal(bar.slotNodes[0].box.strokeWidth,0);
    assert.equal(bar.slotNodes[0].box.fillAlpha,0);
    const pixels=scene.textures.cache.get(key);
    assert.deepEqual(pixels.slice(0,3),color);
    assert.ok(pixels[4]<pixels[0]);
    assert.deepEqual(pixels.slice(7),[220,51,48,65,255]);
    bar.update();
    assert.equal(scene.textures.cache.get(key),pixels);
  }
  scene.playerData.skills=[];
  bar.update();
  assert.equal(frames[0].texture.key,'skill-slot-frame');
  assert.equal(frames[0].visible,false);
  assert.equal(bar.slotNodes[0].icon.visible,false);
  assert.equal(bar.slotNodes[0].box.strokeColor,0x29283e);
  scene.playerData.skills.push({id:'sword_wave',level:2});
  scene.skillSystem.passiveState.swordFlow={effectiveSouls:7};
  bar.update();
  const {box,text,soulBadge}=bar.slotNodes[0];
  assert.match(text.text,/Lv.2/);
  assert.equal(text.alpha,1);
  assert.equal(soulBadge.text,'魂 7');
  box.handlers.pointerdown(pointer);
  assert.ok(bar.longPress);
  box.handlers.pointerup(pointer);
  assert.equal(bar.longPress,null);
  let replaced;
  scene.upgradeSystem={pendingReplacement:true,confirmReplacement:i=>{replaced=i;}};
  const equippedKey=frames[0].texture.key;
  bar.update();
  assert.equal(frames[0].texture.key,equippedKey);
  assert.ok(box.fillAlpha>0);
  box.handlers.pointerup(pointer);
  assert.equal(replaced,0);
  scene.upgradeSystem=null;
  scene.playerData.skills=[{id:'fireball',level:1}];
  scene.professionSystem={summonContract:()=> 'fireball'};
  bar.update();
  assert.equal(bar.slotNodes[0].contractBadge.text,'契');
  assert.equal(soulBadge.visible,false);
  box.handlers.pointerdown(pointer);
  bar.destroy();
  assert.equal(bar.longPress,null);
  assert.ok(frames.every(frame=>frame.destroyed));
  assert.deepEqual(box.handlers,{});
  const cached=scene.textures.cache.get('skill-slot-frame-EPIC');
  scene.playerData.skills=[];
  const restarted=new SkillBar(scene);
  assert.equal(restarted.slotNodes[0].frame.texture.key,'skill-slot-frame');
  assert.equal(restarted.slotNodes[0].frame.visible,false);
  assert.equal(restarted.slotNodes[0].icon.visible,false);
  scene.playerData.skills.push({id:'soul_destroying_needle',level:1});
  restarted.update();
  assert.equal(restarted.slotNodes[0].frame.texture.key,'skill-slot-frame-EPIC');
  assert.equal(scene.textures.cache.get('skill-slot-frame-EPIC'),cached);
  restarted.destroy();
}
