import assert from 'node:assert/strict';
import '../src/skills/handlers/index.js';
import { makeScene, enemy, visual, Bus } from './strength-scene.mjs';

function setup(level){
  const s=makeScene(), layers=[];
  s.events=new Bus();
  s.player.visual={visible:true,x:220,y:850};
  s.add.graphics=()=>{
    const layer={
      ...visual(),triangles:[],circles:0,
      setAlpha(){return this;},fillStyle(){return this;},
      fillTriangle(...p){this.triangles.push(p);return this;},
      fillCircle(){this.circles++;return this;},
      clear(){this.triangles=[];this.circles=0;return this;}
    };
    layers.push(layer);
    return layer;
  };
  for(let i=0;i<level;i++) s.skillSystem.addOrLevel('thorn_armor');
  const hit=e=>s.combatSystem.damagePlayer(e,20,{directAttack:true});
  const draw=ms=>{s.now=ms;s.events.emit('postupdate');};
  return {s,layers,hit,draw};
}
{
  const {s,layers,hit,draw}=setup(1);
  const e=enemy({hp:5});
  s.enemies=[e];
  s.shieldAll=true;
  const hp=s.playerData.hp;
  s.combatSystem.damagePlayer(e,10,{directAttack:false});
  assert.equal(layers.length,0);
  hit(e);
  draw(0);
  assert.equal(s.playerData.hp,hp);
  assert.equal(e.hp,0);
  assert.deepEqual(s.floatTexts.filter(f=>f.color==='#b7ff85').map(f=>f.text),['-5']);
  assert.ok(!s.floatTexts.some(f=>f.text.startsWith('反伤 ')));
  assert.equal(layers.length,3);
  assert.ok(layers[1].triangles.length>0);
  assert.equal(layers[0].circles,0);
  draw(420);
  assert.ok(layers.every(g=>!g.triangles.length));
}
{
  const {s,layers,hit,draw}=setup(9);
  const main=enemy({x:380,hp:500}), close=enemy({x:285,hp:500}), near=enemy({x:465,hp:500}), far=enemy({x:501});
  s.enemies=[main,close,near,far];
  s.playerData.artifacts=['reverse_spike_plate'];
  hit(main);
  draw(110);
  const damage=500-main.hp;
  assert.equal(close.hp,500-damage);
  assert.equal(near.hp,500-Math.round(damage*.6));
  assert.equal(far.hp,100);
  assert.equal(s.floatTexts.filter(f=>f.color==='#b7ff85').length,3);
  assert.equal(layers[0].circles,8);
  // The first outward shard starts from the attacker, even after relic hits.
  assert.ok(layers[0].triangles[16][4]>main.x);
  hit(main);
  assert.equal(main.hp,500-damage);
  draw(250);
  hit(main);
  assert.equal(main.hp,500-2*damage);
  draw(450);
  assert.equal(layers.length,3);
  assert.ok(layers[1].triangles.length);
  s.skillSystem.removeSkillRuntime('thorn_armor');
  assert.ok(layers.every(g=>g.destroyed));
  assert.equal(s.events.map.get('postupdate').length,0);
  s.skillSystem.ensurePassiveBound('thorn_armor');
  hit(main);
  assert.equal(layers.length,6);
  s.events.emit('shutdown');
  assert.ok(layers.every(g=>g.destroyed));
}
console.log('Thorn armor direct damage, shields, lethal hits, relic, cooldown and cleanup passed');
