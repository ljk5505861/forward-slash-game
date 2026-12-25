import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { SKILLS } from '../src/config/skills.js'
import '../src/skills/handlers/index.js'
import { SwordTombSkill } from '../src/skills/handlers/SwordReworkSkills.js'

let now=0, swords=0, arrived=0
const events=new EventEmitter(), kills=new EventEmitter(), hits=[], objects=new Set()
class Node extends EventEmitter {
  constructor(){super();objects.add(this)}
  setPosition(x,y){this.x=x;this.y=y;return this}
  setDepth(){return this}
  setFrame(i){this.frame=i}
  add(c){this.child=c}
  clear(){}
  fillStyle(c){this.color=c;return this}
  fillPoints(){if(this.color===0x623011)swords++}
  fillCircle(){}
  lineStyle(){return this}
  lineBetween(){}
  strokeCircle(x,y){if(x===230)arrived++}
  destroy(){this.emit('destroy');this.child?.destroy();objects.delete(this)}
}
const enemy={x:334,y:880,width:48,height:60,hp:1000,maxHp:1000}
const scene={
 runMode:'normal',player:{x:180,y:880,visual:{depth:20}},playerData:{artifacts:[]},events,
 textures:{exists:()=>true},getGameplayTime:()=>now,
 eventBus:{on(key,fn){kills.on(key,fn);return ()=>kills.off(key,fn)}},
 add:{container:()=>new Node(),image:()=>new Node(),graphics:()=>new Node()},
 targeting:{all:()=>[enemy,{...enemy,x:180,width:10},{...enemy,x:351,width:100}]},
 combatSystem:{damageEnemy(e,d,m){if(m.damageKind==='soulDomain') hits.push([e,d,now]);return true}}
}
const sys={scene,passiveUpdaters:[],passiveState:{},getLevel:id=>id==='sword_tomb'?9:0,getData:id=>SKILLS[id].levels[8]}
const off=SwordTombSkill.bind(sys),st=sys.passiveState.swordFlow
function tick(t){
 now=t;swords=0;sys.passiveUpdaters[0]();events.emit('postupdate')
}
st.effectiveSouls=79
tick(10);assert.equal(swords,0)
st.effectiveSouls=80
tick(20);assert.equal(st.tomb.view.child.frame,1)
tick(389);assert.equal(hits.length,0)
tick(471);assert.equal(swords,5);assert.equal(hits.length,0)
tick(628);assert.deepEqual(hits,[[enemy,120,628]])
for(const [souls,expected] of [[104.99,5],[105,6],[139.99,6],[140,7],[174.99,7],[175,8],[209.99,8],[210,9],[244.99,9]]){
  st.effectiveSouls=souls;tick(628);assert.equal(swords,expected)
}
st.effectiveSouls=245
tick(942);assert.equal(swords,10);assert.equal(hits.length,1)
tick(1257);assert.deepEqual(hits[1],[enemy,236,1257])
for(let i=0;i<2;i++)kills.emit('ENEMY_KILLED',{skillId:'sword_tomb',enemy})
assert.equal(st.effectiveSouls,247.5)
scene.player.x=230
tick(1816);assert.equal(arrived,0)
tick(1817);assert.equal(arrived,2)
st.effectiveSouls=400;tick(1818);assert.equal(swords,10)
off()
assert.equal(objects.size,0)
assert.equal(events.listenerCount('postupdate'),0)
assert.equal(kills.listenerCount('ENEMY_KILLED'),0)
assert.equal(sys.passiveUpdaters.length,0)
assert.equal(st.domain,null)
console.log('Sword tomb checks passed')
