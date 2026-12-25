import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { SkillBar, makeScene } from './skill-bar-fixture.mjs';

const {scene}=makeScene();
const bar=new SkillBar(scene);
const {box}=bar.slotNodes[1];
const pointer={id:1,x:box.x,y:box.y};
const press=()=>box.handlers.pointerdown(pointer);
const clock=mock.timers;
clock.enable({apis:['setTimeout']});
try {
  press();
  clock.tick(449);
  assert.equal(bar.detail,null);
  box.handlers.pointermove({...pointer,x:pointer.x+18});
  clock.tick(1);
  const detail=bar.detail;
  assert.ok(detail,'长按450毫秒且移动不超过18像素时打开详情');
  box.handlers.pointerup(pointer);
  assert.equal(bar.detail,detail);
  assert.ok(detail.maxScroll>0);
  detail.panel.handlers.pointerdown(pointer);
  detail.panel.handlers.pointermove({...pointer,y:pointer.y-6});
  assert.equal(detail.scrollY,0);
  detail.panel.handlers.pointermove({...pointer,y:pointer.y-7});
  assert.equal(detail.scrollY,7);
  detail.panel.handlers.pointermove({...pointer,y:pointer.y-1000});
  assert.equal(detail.scrollY,detail.maxScroll);
  detail.panel.handlers.pointerup(pointer);
  detail.panel.handlers.wheel(pointer,0,-1000);
  assert.equal(detail.scrollY,0);
  detail.close.handlers.pointerdown();
  assert.equal(bar.detail,null);
  assert.ok(detail.mask.destroyed);
  assert.deepEqual(detail.panel.handlers,{});

  function cancelled(reason, interrupt) {
    press();
    assert.ok(bar.longPress,reason);
    clock.tick(200);
    interrupt();
    clock.tick(300);
    assert.equal(bar.detail,null,reason);
    assert.equal(bar.longPress,null,reason);
  }
  for(const event of ['pointerup','pointerupoutside','pointerout','pointercancel']){
    cancelled(event,()=>box.handlers[event](pointer));
  }
  cancelled('移动超过18像素',()=>box.handlers.pointermove({...pointer,x:pointer.x+19}));
  cancelled('技能被换掉',()=>{scene.playerData.skills[1]={id:'sword_wave',level:1};});
  cancelled('进入替换模式',()=>{scene.upgradeSystem={pendingReplacement:true};});
  press();
  assert.equal(bar.longPress,null);
  scene.upgradeSystem=null;
  cancelled('销毁技能栏',()=>bar.destroy());
} finally {
  clock.reset();
}

console.log('Skill detail input checks passed');
