import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { ARTIFACTS } from '../src/config/artifacts.js';
import { SKILLS } from '../src/config/skills.js';
import { createPlayerRuntime } from '../src/config/balance.js';
import { CombatEvents } from '../src/core/CombatEvents.js';
import ArtifactSystem from '../src/systems/ArtifactSystem.js';
import SkillSystem from '../src/systems/SkillSystem.js';
import StatusEffectSystem,{StatusEffects} from '../src/systems/StatusEffectSystem.js';
import FlyingSwordSystem from '../src/systems/FlyingSwordSystem.js';
import AfterimageSystem from '../src/systems/AfterimageSystem.js';
import { SKILL_HANDLERS } from '../src/skills/handlers/index.js';
import { grantCultivation,getCultivationSnapshot } from '../src/skills/handlers/CultivationCoreSkill.js';
import { isLightningEnchantActive } from '../src/skills/handlers/WeaponCoreSkills.js';
import { getPoweredArmorState } from '../src/skills/handlers/MechFlowSkills.js';

globalThis.window??={};
const ctx={fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray([0,0,0,255])};},putImageData(){},createImageData(){return {data:new Uint8ClampedArray(4)};},clearRect(){}};
globalThis.document??={documentElement:{style:{}},createElement:()=>({getContext:()=>ctx,style:{}})};
globalThis.HTMLCanvasElement??=class {};
globalThis.Image??=class {set src(_){setTimeout(()=>this.onload?.(),0);}};
await import('../src/config/gameConfig.js');
const {default:GameScene}=await import('../src/scenes/GameScene.js');
const {default:StageSystem}=await import('../src/systems/StageSystem.js');
const {default:ArtifactRewardPanel}=await import('../src/ui/ArtifactRewardPanel.js');
const {default:TextureManager}=await import('../node_modules/phaser/src/textures/TextureManager.js');

const ids=Object.keys(ARTIFACTS);
assert.equal(ids.length,40);
assert.deepEqual(Object.values(ARTIFACTS).reduce((counts,a)=>(counts[a.category]=(counts[a.category]||0)+1,counts),{}),{single:26,cross:8,pairing:6});
assert.ok(Object.values(ARTIFACTS).every(a=>a.name&&a.description&&!a.requiredSkillId&&!a.rarity&&!a.levelText));
const old=['thunder_orb','blood_jade','battle_mark','whetstone','gale_feather','black_iron_talisman','rejuvenation_jade','heart_guard_mirror','army_breaker_token','flame_heart','venom_sac','wind_wheel'];
assert.ok(old.every(id=>!ARTIFACTS[id]));
const stats=()=>({playerData:createPlayerRuntime()});
const oldRandom=Math.random;
try {
  for(const mode of ['normal','test']){
    const s=stats();s.runMode=mode;
    const sys=new ArtifactSystem(s);
    for(let i=0;i<40;i++){
      Math.random=()=> (i+.5)/40;
      const none=sys.rollRewardOptions(1);
      s.playerData.skills=[{id:'fire_seed',level:9},{id:'spirit_wolves',level:9}];
      s.playerData.professionId='summoner';
      const built=sys.rollRewardOptions(1);
      assert.equal(none[0].artifactId,ids[i]);assert.deepEqual(none,built,'identical draws regardless of current build');
      s.playerData.skills=[];s.playerData.professionId=null;
    }
    Math.random=()=>0;
    assert.equal(new Set(sys.rollRewardOptions(3).map(a=>a.artifactId)).size,3);
    for(const id of ids.slice(0,38)){assert.equal(sys.add(id),true);assert.equal(sys.add(id),false);}
    assert.equal(sys.add(old[0]),false);
    const options=sys.rollRewardOptions(3);assert.deepEqual(options.slice(0,2).map(o=>o.artifactId),ids.slice(38));assert.equal(options[2].type,'fallback');
    sys.add(ids[38]);sys.add(ids[39]);assert.ok(sys.rollRewardOptions(3).every(a=>a.type==='fallback'));
    s.playerData.artifacts.push(old[0],ids[0]);sys.load();assert.equal(s.playerData.artifacts.length,40);
  }
} finally {Math.random=oldRandom;}

const png=readFileSync(new URL('../src/assets/relic-icons.png',import.meta.url));
const atlas=JSON.parse(readFileSync(new URL('../src/assets/relic-icons.json',import.meta.url)));
const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
assert.deepEqual([width,height,png[24],png[25]],[atlas.meta.size.w,atlas.meta.size.h,8,6]);
assert.deepEqual(Object.keys(atlas.frames).sort(),[...ids,'fallback_attack','fallback_hp','fallback_crit'].sort());
const compressed=[];
for(let offset=8;offset<png.length;){const size=png.readUInt32BE(offset);if(png.toString('ascii',offset+4,offset+8)==='IDAT')compressed.push(png.subarray(offset+8,offset+8+size));offset+=size+12;}
const scan=inflateSync(Buffer.concat(compressed)),stride=width*4,pixels=Buffer.alloc(stride*height);
const paeth=(a,b,c)=>{const p=a+b-c,ds=[Math.abs(p-a),Math.abs(p-b),Math.abs(p-c)];return ds[0]<=ds[1]&&ds[0]<=ds[2]?a:ds[1]<=ds[2]?b:c;};
for(let y=0;y<height;y++){const filter=scan[y*(stride+1)];for(let x=0;x<stride;x++){const pos=y*stride+x,a=x>=4?pixels[pos-4]:0,b=y?pixels[pos-stride]:0,c=y&&x>=4?pixels[pos-stride-4]:0;pixels[pos]=(scan[y*(stride+1)+x+1]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter])&255;}}
const manager=new TextureManager({events:new EventEmitter(),renderer:null,config:{antialias:false}});
const texture=manager.addAtlas('relic-icons',{width,height},atlas),hashes=new Set();
for(const [id,{frame:{x,y,w,h}}] of Object.entries(atlas.frames)){
  assert.ok(texture.has(id));assert.deepEqual([w,h],[32,32]);
  const bytes=Buffer.concat(Array.from({length:h},(_,i)=>pixels.subarray(((y+i)*width+x)*4,((y+i)*width+x+w)*4)));
  const opaque=Array.from(bytes).filter((_,i)=>i%4===3).filter(a=>a===255).length;
  assert.ok(opaque>50&&opaque<w*h-20,id);assert.equal(bytes[3],0,id);
  hashes.add(createHash('sha256').update(bytes).digest('hex'));
}
assert.equal(hashes.size,43);
const loads=[];
GameScene.prototype.preload.call({textures:{exists:()=>false},load:{atlas:(...a)=>loads.push(a),image(){},spritesheet(){}}});
assert.ok(loads.some(a=>a[0]==='relic-icons'&&a[1].endsWith('relic-icons.png')&&a[2].endsWith('relic-icons.json')));

function node(kind,x=0,y=0,w=0,h=0,text='',style={}){
  const n=new EventEmitter();
  Object.assign(n,{kind,x,y,width:w,height:h,text,style,active:true,alpha:1,scaleX:1,scaleY:1,children:[],rects:[],
    setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h;return this;},setOrigin(x,y=x){this.originX=x;this.originY=y;return this;},
    setDepth(){return this;},setScrollFactor(){return this;},setPosition(x,y){this.x=x;this.y=y;return this;},setRotation(v){this.rotation=v;return this;},
    setScale(x,y=x){this.scaleX=x;this.scaleY=y;return this;},setAlpha(a){this.alpha=a;return this;},setVisible(a){this.visible=a;return this;},
    setText(t){this.text=t;return this;},setInteractive(){this.interactive=true;return this;},disableInteractive(){this.interactive=false;return this;},
    setFillStyle(){return this;},setStrokeStyle(){return this;},fillStyle(){return this;},fillRect(x,y,w,h){this.rects.push({x,y,w,h});return this;},lineStyle(){return this;},lineBetween(){return this;},
    beginPath(){return this;},moveTo(){return this;},lineTo(){return this;},strokePath(){return this;},arc(){return this;},closePath(){return this;},fillPath(){return this;},clear(){return this;},
    add(items){this.children.push(...(Array.isArray(items)?items:[items]));return this;},destroy(){this.active=false;this.children.forEach(n=>n?.destroy?.());this.removeAllListeners();return this;}});
  return n;
}
function enemy(x,y=850){return {x,y,width:40,height:60,displayWidth:40,active:true,hp:100000,maxHp:100000,body:{reset(){},setVelocityX(){}}};}
function scene(mode='normal'){
  let now=0;
  const events=new EventEmitter(),emitter=new EventEmitter(),timers=[],hits=[],s={runMode:mode,runState:'RUNNING',playerData:createPlayerRuntime(),player:{x:100,y:850,groundY:850,height:100,width:40,scaleX:1,scaleY:1,body:{setSize(){},setOffset(){},setVelocityX(){}}},enemies:[],events,hits,timers,
    setTime(t){now=t;},getGameplayTime:()=>now,
    eventBus:{on(e,f){emitter.on(e,f);return()=>emitter.off(e,f);},emit(e,p){emitter.emit(e,p);}},
    isGameplayPaused(){return !!this.paused;},beginGameplayPause(){this.paused=true;},endGameplayPause(){this.paused=false;},
    cameras:{main:{scrollX:0,worldView:{x:0,y:0,left:0,right:720,width:720,centerX:360},shake(){}}},
    balance:{stageWorldWidth:20000,groundTopY:920},tweens:{add(){return {stop(){},remove(){}};},killTweensOf(){}},
    time:{delayedCall(ms,f){const timer={at:now+ms,f,removed:false,remove(){this.removed=true;}};timers.push(timer);return timer;}},
    add:{rectangle:(x,y,w,h)=>node('rect',x,y,w,h),circle:(x,y,r)=>node('circle',x,y,r*2,r*2),ellipse:(x,y,w,h)=>node('ellipse',x,y,w,h),
      container:(x,y,children=[])=>node('container',x,y).add(children),image:(x,y,key,id)=>Object.assign(node('image',x,y,32,32),{key,frame:id}),text:(x,y,t,style)=>node('text',x,y,0,0,t,style),
      graphics:()=>node('graphics'),line:()=>node('line'),triangle:()=>node('triangle'),polygon:()=>node('polygon')},
    hud:{update(){},setStatus(){}},skillBar:{update(){}},floatText(){},
    healPlayer(v){let a=Math.min(v,this.playerData.maxHp-this.playerData.hp);this.playerData.hp+=a;return a;},
    targeting:{valid:e=>!!e&&e.hp>0&&e.active!==false&&!e.isDefeated,all(){return s.enemies.filter(this.valid);},nearestAhead(range=760){return this.all().find(e=>e.x>=s.player.x&&e.x-s.player.x<=range)||null;},random(){return this.all()[0]||null;},aroundPlayer(){return this.all();},isEnemyFullyInsideViewport:e=>e.inside!==false},
    combatSystem:{damageEnemy(e,amount,meta){if(!s.targeting.valid(e))return false;hits.push({e,amount,meta,time:now});e.hp-=amount;s.eventBus.emit(CombatEvents.ENEMY_HIT,{enemy:e,damage:amount,actualDamage:amount,...meta});return true;},applyKnockback(){}}
  };
  s.statusEffects=new StatusEffectSystem(s);s.flyingSwords=new FlyingSwordSystem(s);s.afterimages=new AfterimageSystem(s);
  s.artifactSystem=new ArtifactSystem(s);s.skillSystem=new SkillSystem(s);
  s.skillSystem.projectile=()=>{};s.skillSystem.ring=()=>{};
  s.step=(time)=>{s.setTime(time);s.skillSystem.update(time);s.statusEffects.update(time);s.flyingSwords.update(time);s.afterimages.update(time);for(const t of timers.filter(t=>!t.removed&&t.at<=time)){t.removed=true;t.f();}};
  s.give=(...list)=>list.forEach(id=>assert.equal(s.artifactSystem.add(id),true,id));
  s.skill=(id,lv=1)=>{for(let i=0;i<lv;i++)assert.ok(s.skillSystem.addOrLevel(id).applied);};
  return s;
}

// Actual StageSystem boss-reward -> GameScene modal -> artwork, touch selection, claim, resume, duplicate guard in both modes.
for(const mode of ['normal','test']){
 const s=scene(mode);
 for(const name of ['queueArtifactReward','showArtifactReward','claimArtifactReward','resumeModalFlow'])s[name]=GameScene.prototype[name];
 s.artifactRewardPanel=new ArtifactRewardPanel(s);
 let resumed=0,chosen=0; s.eventBus.on(CombatEvents.ARTIFACT_CHOSEN,()=>chosen++);
 s.stageSystem={scene:s,activeRush:'boss1',nodeDone:new Set(),bossKilled:{},bossTitle:()=> 'Boss 1',beginAfterBossReward(){resumed++;}};
 StageSystem.prototype.onBossKilled.call(s.stageSystem,'boss1');
 const panel=s.artifactRewardPanel;
 assert.ok(s.paused&&panel.isOpen);assert.equal(panel.options.length,3);
 for(const [i,card] of panel.cards.entries()){
   assert.ok(card.root.x-92>=0&&card.root.x+92<=720&&card.root.y-92>260&&card.root.y+92<920);
   assert.equal(card.nodes[1].frame,panel.options[i].artifactId);assert.equal(card.nodes[1].displayWidth,112);
   assert.ok(card.nodes.every(n=>n.interactive));
 }
 const selected=panel.options[1],card=panel.cards[1];
 card.nodes[1].emit('pointerdown');assert.equal(panel.state.selectedIndex,1);assert.equal(panel.cards[0].nodes[1].alpha,.74);
 assert.equal(panel.detailNodes[1].text,ARTIFACTS[selected.artifactId].description);assert.equal(s.playerData.artifacts.length,0);
 card.nodes[2].emit('pointerdown');assert.equal(panel.isOpen,false);assert.equal(s.paused,false);assert.equal(chosen,1);assert.equal(resumed,1);
 assert.equal(s.artifactSystem.has(selected.artifactId),true);assert.equal(s.claimArtifactReward(selected),false);
 StageSystem.prototype.onBossKilled.call(s.stageSystem,'boss1');assert.equal(chosen,1);assert.equal(panel.isOpen,false);
 s.skillSystem.reset();s.artifactSystem.cleanup(); // fresh scene is independent
 assert.equal(scene(mode).playerData.artifacts.length,0);
}
// Effects through real SkillSystem, with relic before skill, repeated grants rejected.
{
 const s=scene();s.give('wolf_fang','split_claw_ring','flame_wolf_fang');s.skill('spirit_wolves');
 const a=enemy(240),b=enemy(280);s.enemies=[a,b];s.step(0);
 const wolves=s.skillSystem.passiveState.spiritWolves.wolves;assert.equal(wolves.length,5);
 wolves.forEach(w=>{w.x=a.x;w.y=a.y;w.nextAttackAt=0;w.target=a;});
 s.step(50);const bites=s.hits.filter(h=>h.meta.damageKind==='summonMelee');
 assert.equal(bites.length,10);assert.equal(bites.filter(h=>h.e===a).length,5);assert.equal(bites.filter(h=>h.e===b).length,5);
 assert.ok(s.statusEffects.getStackCount(a,StatusEffects.BURN)>0);assert.equal(s.artifactSystem.add('wolf_fang'),false);
 s.skillSystem.reset();assert.ok(wolves.every(w=>w.destroyed));
}
{
 const s=scene();s.give('twin_egg');s.skill('spirit_bird');s.step(0);
 const birds=s.spiritBirdRuntime.getAll();assert.equal(birds.length,2);assert.notEqual(birds[0].x,birds[1].x);
 s.playerData.hp=10;s.step(6000);assert.ok(s.playerData.hp>10+Math.round(s.playerData.maxHp*.018));
 birds[0].takeDamage(100000);assert.equal(s.spiritBirdRuntime.getAll().length,1);
 birds[1].takeDamage(100000);assert.equal(s.spiritBirdRuntime,null);s.step(14000);assert.equal(s.spiritBirdRuntime.getAll().length,2);
 s.skillSystem.reset();assert.equal(s.spiritBirdRuntime,null);
}
function fireCount(relics){
 const s=scene();s.give(...relics);s.skill('fire_seed');s.enemies=[enemy(240),enemy(290),enemy(340)];s.step(0);
 for(let t=120;t<=600;t+=120){s.setTime(t);for(const timer of s.timers.filter(ti=>!ti.removed&&ti.at<=t)){timer.removed=true;timer.f();}}
 return s.hits.filter(h=>h.meta.skillId==='fire_seed').length;
}
assert.equal(fireCount([]),3);
assert.equal(fireCount(['split_fire_stone']),5);
assert.equal(fireCount(['lasting_fire_core']),7);
assert.equal(fireCount(['split_fire_stone','lasting_fire_core']),21);

function swordCount(relics){
 const s=scene();s.give(...relics);s.skill('sword_wave');s.enemies=[enemy(270)];
 for(let t=0;t<=2600;t+=50)s.step(t);
 const result=[s.flyingSwords.getAll().length,s.hits.filter(h=>h.meta.skillId==='sword_wave').length];s.skillSystem.removeSkillRuntime('sword_wave');return result;
}
const base=swordCount([]),caseOnly=swordCount(['flying_sword_case']),bellOnly=swordCount(['ringing_sword_bell']),both=swordCount(['flying_sword_case','ringing_sword_bell']);
assert.equal(base[0],1);assert.equal(caseOnly[0],4);assert.equal(caseOnly[1],base[1]*4);assert.ok(bellOnly[1]>base[1]);assert.equal(both[1],bellOnly[1]*4);
{
 const s=scene();s.give('ignition_oil','poison_nail','poison_sword_tassel');const e=enemy(200);s.enemies=[e];
 const opt={durationMs:3000,intervalMs:700,value:2,stacks:1,maxStacks:15,sourceOwner:'player',sourceId:'test'};
 s.statusEffects.add(StatusEffects.BURN,e,opt);assert.equal(s.statusEffects.getStackCount(e,StatusEffects.BURN),2);
 s.statusEffects.add(StatusEffects.BURN,e,{...opt,sourceId:'higher',stacks:3});assert.equal(s.statusEffects.getStackCount(e,StatusEffects.BURN),5);
 s.statusEffects.add(StatusEffects.POISON,e,opt);s.step(500);s.step(1000);
 assert.equal(s.hits.filter(h=>h.meta.source==='poison').length,2);
 s.skill('sword_wave');s.step(1100);s.step(1300);assert.equal(s.statusEffects.getStackCount(e,StatusEffects.POISON),3);
}
{
 const s=scene();s.give('twin_shadow_marrow','lingering_shadow_silk','wind_chaser_belt','borrowed_shadow_sword');s.skill('phantom_step');s.enemies=[enemy(170)];
 s.eventBus.emit(CombatEvents.PLAYER_DODGED,{});assert.equal(s.afterimages.getAll().length,2);assert.ok(s.afterimages.getAll().every(a=>a.expiresAt===12000));
 s.step(200);const slashes=s.hits.filter(h=>h.meta.damageKind==='relicShadowSword');assert.equal(slashes.length,2);
 s.step(700);assert.equal(s.hits.filter(h=>h.meta.damageKind==='relicShadowSword').length,2);
 assert.ok(s.hits.filter(h=>h.meta.damageKind==='phantomStepAfterimage').length>=4);
}
{
 const s=scene();s.give('giant_bone_pendant','shockwave_belt','cold_breath_pouch','refraction_prism','photon_cell','spare_armor_plate','long_burn_cell','star_tide_wheel');
 const level=id=>SKILLS[id].levels[0],data=id=>s.skillSystem.getData(id,1);
 assert.equal(data('giant_force').hpPerStrength,level('giant_force').hpPerStrength*2);
 assert.equal(data('spinning_blade').width,level('spinning_blade').width*2);
 assert.equal(data('freezing_breath').range,level('freezing_breath').range*2);
 assert.equal(data('laser_eyes').intervalMs,level('laser_eyes').intervalMs/2);assert.equal(data('laser_eyes').durationMs,level('laser_eyes').durationMs);
 s.skillSystem.passiveState.overloadCore.overloaded=true;assert.equal(data('laser_eyes').cooldownMs,level('laser_eyes').cooldownMs/2);
 s.skill('powered_armor');assert.equal(getPoweredArmorState(s.skillSystem).max,2);
 assert.equal(data('overload_core').durationMs,level('overload_core').durationMs*2);
 assert.equal(data('neutron_star').roundCooldownMs,level('neutron_star').roundCooldownMs/2);
}
{
 const s=scene();s.give('everlight_core','thunder_bell','spirit_jade');s.skill('lightning_enchant');s.skill('lightning_mark');s.skill('ninefold_dao');
 const e=enemy(180);s.enemies=[e];s.step(0);s.setTime(9000);assert.equal(isLightningEnchantActive(s.skillSystem,9000),true);
 for(let i=0;i<3;i++)s.eventBus.emit(CombatEvents.PLAYER_HIT,{source:'attack',enemy:e,tags:['normalAttack'],actualDamage:100});
 assert.equal(s.hits.filter(h=>h.meta.damageKind==='lightningMarkExplosion').length,2);
 const result=grantCultivation(s,10);assert.equal(result.actualAmount,20);assert.equal(getCultivationSnapshot(s).autoRate,2);
}
{
 const s=scene();s.give('twin_star_clasp','star_shield_clasp','double_shield_clasp');s.skill('guardian_shield');s.skill('white_dwarf');s.step(0);s.step(5000);
 assert.equal(s.whiteDwarfRuntime.visuals.length,2);
 const shield=s.statusEffects.getEffects(s.playerData,StatusEffects.SHIELD).find(e=>e.guardianShieldKind==='normal');assert.ok(shield);
 const hit=()=>{
   const effect=s.statusEffects.getEffects(s.playerData,StatusEffects.SHIELD)[0];assert.ok(effect);
   const absorbed=s.statusEffects.absorbShield(effect.remainingValue);
   s.eventBus.emit(CombatEvents.PLAYER_DAMAGED,{hpDamage:0,shieldAbsorbed:effect.initialValue,brokenShieldEffects:absorbed.brokenEffects||absorbed.brokenShieldEffects||[effect]});
 };
 hit();const replenished=s.statusEffects.getEffects(s.playerData,StatusEffects.SHIELD);assert.equal(replenished.length,1);assert.equal(replenished[0].remainingValue,Math.round(shield.initialValue/2));assert.ok(s.whiteDwarfRuntime.relicLapRemaining>0);
 hit();assert.equal(s.statusEffects.getEffects(s.playerData,StatusEffects.SHIELD).length,0);
}
{
 const s=scene();s.give('gu_shell');s.skill('parasitic_gu');
 const enemies=[enemy(220),enemy(270),enemy(320)];s.enemies=enemies;
 enemies.forEach((e,i)=>s.statusEffects.add(StatusEffects.POISON,e,{sourceId:'poison'+i,sourceOwner:'player',durationMs:10000,intervalMs:700,value:1,stacks:1,maxStacks:15}));
 s.step(0);const first=s.parasiticGuRuntime.first();assert.ok(first?.host);
 s.eventBus.emit(CombatEvents.STATUS_TICK,{type:StatusEffects.POISON,target:first.host,actualDamage:100,effect:{}});
 assert.equal(s.parasiticGuRuntime.list().length,3);assert.equal(new Set(s.parasiticGuRuntime.list().map(g=>g.host)).size,3);
}
{
 const s=scene();s.give('reverse_spike_plate','blood_thorn_clasp');s.skill('thorn_armor');s.skill('bloodthirst');
 s.playerData.defense=100;s.playerData.hp=20;
 const a=enemy(150),b=enemy(200),far=enemy(410);s.enemies=[a,b,far];
 s.eventBus.emit(CombatEvents.PLAYER_DAMAGED,{enemy:a,directAttack:true,hpDamage:10,shieldAbsorbed:0});
 const hits=s.hits.filter(h=>h.meta.skillId==='thorn_armor');
 assert.equal(hits.length,2);assert.ok(hits.some(h=>h.e===b));assert.ok(!hits.some(h=>h.e===far));assert.ok(s.playerData.hp>20);
}
{
 const s=scene();s.give('double_edge_talisman');s.skill('sword_sheath');s.enemies=[enemy(180)];
 s.step(0);s.step(6000);s.step(6200);
 assert.equal(s.skillSystem.active.filter(a=>a.skillId==='sword_sheath').length,2);
}
{
 const s=scene();s.give('parallel_cannon_core','long_burn_cell','photon_cell');s.skill('overload_core');s.skill('laser_eyes');
 const e=enemy(200);s.enemies=[e];
 for(let i=0;i<10;i++)s.eventBus.emit(CombatEvents.PLAYER_ATTACK_RESOLVED,{enemy:e,baseDamage:100});
 assert.equal(s.skillSystem.passiveState.overloadCore.endsAt,10000);
 s.eventBus.emit(CombatEvents.PLAYER_ATTACK_RESOLVED,{enemy:e,baseDamage:100});
 assert.equal(s.skillSystem.passiveState.mechRuntime.tasks.length,2);
 assert.equal(s.skillSystem.getData('laser_eyes').cooldownMs,2500);
}
{
 const s=scene();s.give('double_palm_talisman','thunder_palm_seal');s.skill('sky_covering_palm');s.skill('lightning_mark');
 const e=enemy(230);s.enemies=[e];s.step(0);s.step(600);s.step(840);
 assert.equal(s.hits.filter(h=>h.meta.skillId==='sky_covering_palm').length,2);
 // Two palm marks, then three ordinary weapon marks reach the existing five-stack threshold.
 for(let i=0;i<3;i++) s.eventBus.emit(CombatEvents.PLAYER_HIT,{source:'attack',enemy:e,tags:['normalAttack'],actualDamage:100});
 assert.equal(s.hits.filter(h=>h.meta.damageKind==='lightningMarkExplosion').length,1);
}
{
 const s=scene();s.give('ignition_star_core','bipolar_pendant','falling_star_iron');s.skill('black_hole');s.skill('fire_seed');
 const e=enemy(190);s.enemies=[e,enemy(300),enemy(400)];s.step(0);
 assert.ok(s.gravityRuntime.blackHole);
 const grav=[...e.gravitySources.values()].find(g=>g.sourceId==='black_hole');
 assert.equal(grav.expiresAt,2080);
 s.step(120);assert.equal(s.timers.filter(t=>!t.removed).length,4,'black-hole hit spawns two extra seeds');
}
{
 const s=scene();s.give('long_day_mirror','star_tide_wheel');s.skill('neutron_star');s.enemies=[enemy(280),enemy(500)];
 let firstAngles=null,passes=0,previous='';
 for(let t=0;t<12000;t+=50){
   s.step(t);const r=s.neutronStarRuntime;
   if(r.phase==='sweep'&&previous!=='sweep'){const angles=[r.sweep.startAngle,r.sweep.endAngle]; if(firstAngles) assert.deepEqual(angles,firstAngles);else firstAngles=angles;passes++;}
   if(passes===2&&r.phase==='cooldown'){assert.equal(r.nextAt-t,3600);break;}previous=r.phase;
 }
 assert.equal(passes,2);
}
console.log('PASS 01175: 40 relics, uniform reward and short pool, 43 unique transparent atlas frames, real boss reward touch flow in both modes, three combinations, cross effects, late skill acquisition and cleanup');
