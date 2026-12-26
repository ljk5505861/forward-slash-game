import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { InstantStepSkill } from '../src/skills/handlers/AfterimageAdvancedSkills.js';
import { getSkillDetailData } from '../src/ui/skillDetailContent.js';
import { formatSkillSelectionOption } from '../src/ui/selectionFormatters.js';
import { SKILLS } from '../src/config/skills.js';

const id='instant_step';
function fixture(level, cdr, speed, profession=0, success=()=>true){
  const bus=new EventEmitter(), pending=[], hits=[];
  let now=0;
  const target={x:300,y:880};
  const scene={
    getGameplayTime:()=>now, player:{x:180,y:880,active:true},
    playerData:{hp:500,attack:100,skills:[{id,level}],cooldownReduction:cdr,attackSpeedMultiplier:1+speed},
    professionSystem:{cooldownReduction:()=>profession},
    eventBus:{on(event,fn){bus.on(event,fn);return ()=>bus.off(event,fn);}},
    time:{delayedCall(delay,fn){
      const timer={at:now+delay,fn,remove(){this.removed=true;}};
      pending.push(timer);return timer;
    }},
    targeting:{valid:e=>e===target,all:()=>[target]},currentTarget:target,
    combatSystem:{damageEnemy(e,damage,meta){
      assert.equal(e,target); assert.equal(meta.skillId,id);
      hits.push([now,damage]);return success(hits.length);
    }}
  };
  const remove=InstantStepSkill.bind({scene,getData:()=>SKILLS[id].levels[level-1],getLevel:()=>level,passiveUpdaters:[]});
  function advance(t){
    pending.sort((a,b)=>a.at-b.at);
    while(pending.length&&pending[0].at<=t){
      const timer=pending.shift();now=timer.at;if(!timer.removed)timer.fn();
    }
    now=t;
  }
  function dodge(t){advance(t);bus.emit('PLAYER_DODGED',{});advance(t);}
  return {scene,hits,advance,dodge,remove};
}

for(const [cdr,profession,delay] of [[0,0,3000],[.2,0,2160],[.28,.12,1320],[.5,0,900],[.6,0,500],[.8,.12,500]]){
  const f=fixture(9,cdr,1,profession);
  f.dodge(0);f.dodge(delay-1);
  assert.deepEqual(f.hits,[0,90,120,180,210,300].map(t=>[t,130]));
  f.dodge(delay);assert.equal(f.hits.length,7);
  f.remove();f.advance(delay+500);assert.equal(f.hits.length,7);
}
for(const [level,speed,count,delay] of [[1,0,1,7000],[1,.5,2,7000],[3,0,2,6400],[6,0,2,4600],[9,0,4,3400]]){
  const f=fixture(level,0,speed);
  f.dodge(0);f.dodge(delay-1);assert.equal(f.hits.length,count);
  f.dodge(delay);assert.equal(f.hits.length,count+1);f.remove();
}
// Only the first ghost damages the target, on both passes.
const partial=fixture(9,.5,1,0,n=>n===1||n===3);
partial.dodge(0);partial.dodge(1699);assert.equal(partial.hits.length,6);
partial.dodge(1700);assert.equal(partial.hits.length,7);partial.remove();
const capped=fixture(1,.8,0,.12,()=>false);
capped.dodge(0);capped.dodge(1399);assert.equal(capped.hits.length,1);
capped.dodge(1400);assert.equal(capped.hits.length,2);capped.remove();
const f=fixture(9,.38,1,.12);
const detail=getSkillDetailData(id,{scene:f.scene});
assert.match([...detail.currentEffects,...detail.mechanics].join(''),/4\.2秒.*2\.1秒.*0\.5秒/);
const upgrade=formatSkillSelectionOption({skillId:id,type:'skillLevel'},{skills:[{id,level:8}]});
assert.match(upgrade.choiceEffect,/两击.*冷却缩减.*0\.5秒/);
f.remove();
console.log('Instant step passed');
