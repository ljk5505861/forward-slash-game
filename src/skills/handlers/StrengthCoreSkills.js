import { createJidaoView } from '../../systems/JidaoView.js';
import { createBloodthirstView } from '../../systems/BloodthirstView.js';
import { hasRelic } from '../../config/artifacts.js';
import { SKILLS } from '../../config/skills.js';
import { TAGS } from '../../config/tags.js';
import { CombatEvents } from '../../core/CombatEvents.js';
import { getTotalStrength, sumRuntimeBonuses } from '../../config/balance.js';

const levels=(rows,build,milestones={})=>rows.map((row,i)=>({...build(row,i+1),...(milestones[i+1]?{milestoneText:milestones[i+1]}:{})}));
const pct=v=>`${Math.round(v*100)}%`;
const setBonus=(p,bucket,source,value)=>{ p[bucket]??={}; if(value) p[bucket][source]=value; else delete p[bucket][source]; };
const clearSource=(p,source)=>['strengthBonuses','attackRangeMultiplierBonuses','physicalDamageBonuses','physicalCritChanceBonuses','physicalCritMultiplierBonuses','physicalCritFinalMultiplierBonuses','physicalCritDefenseIgnoreBonuses','physicalLifeStealBonuses'].forEach(k=>{ if(p[k]) delete p[k][source]; });
export const getGiantForceStrength=data=>(data?.strength||0)+(data?.bonusStrength||0);

const giantRows=[[4,0,3],[6,0,3],[9,0,3],[12,0,3],[15,0,3],[19,4,3],[23,4,3],[28,4,3],[34,4,4]];
const bladeRows=[[.40,220,110,0],[.45,230,116,0],[.55,253,127,0],[.58,263,133,0],[.62,274,139,0],[.65,285,145,.90],[.70,300,153,.98],[.75,315,161,1.06],[.80,330,170,1.15]];
const bloodRows=[[.05,.10,5000,10000],[.06,.11,5000,10000],[.07,.14,5000,10000],[.08,.15,5500,9500],[.09,.17,5500,9000],[.10,.20,6000,8000],[.11,.21,6000,8000],[.12,.22,6000,8000],[.12,.24,6000,8000]];
const lastRows=[[.15,.15,.40],[.18,.18,.50],[.22,.22,.60],[.26,.25,.75],[.30,.28,.90],[.35,.37,1.05],[.40,.41,1.20],[.45,.45,1.35],[.50,.50,1.50]];

const STRENGTH_SKILLS={
 giant_force:{id:'giant_force',name:'力量体魄',rarity:'COMMON',handler:'giant_force',passive:true,maxLevel:9,coreSkill:true,tags:['physical',TAGS.NORMAL_ATTACK,TAGS.MELEE,TAGS.BUILD_STRENGTH],cooldownMs:999999,targetType:'passive',color:0xffffff,short:'力',description:'获得基础力量；拥有时总力量转化为最大生命，并让角色可见模型随力量变大。',levels:levels(giantRows,([strength,bonusStrength,hpPerStrength],level)=>({strength,bonusStrength,hpPerStrength,attackRangeMultiplier:level>=3?.05:0,desc:`基础力量+${strength}${bonusStrength?`，额外力量+${bonusStrength}`:''}；每点总力量增加${hpPerStrength}最大生命${level>=3?'，普通攻击范围+5%':''}。`}),{3:'强壮体魄：模型成长增强，普通攻击实际范围+5%',6:'力量突破：额外获得4点力量',9:'极道之躯：每点力量增加4最大生命，体型上限提高'})},
 spinning_blade:{id:'spinning_blade',name:'裂空劲',rarity:'RARE',handler:'spinning_blade',passive:true,maxLevel:9,coreSkill:true,tags:['physical',TAGS.NORMAL_ATTACK,TAGS.BUILD_STRENGTH],cooldownMs:999999,targetType:'passive',color:0x58aaff,short:'裂',description:'普通攻击后向前发出贯穿冲击波，接触敌人时造成物理伤害。',levels:levels(bladeRows,([ratio,range,width,empoweredRatio],level)=>({ratio,range,width,empoweredRatio,empoweredEvery:level>=6?3:0,empoweredRangeMultiplier:1.3,empoweredWidthMultiplier:1.3,explosionRatio:level>=9?.5:0,explosionRadius:level>=9?95:0,desc:`普攻发出贯穿冲击波，接触时造成${pct(ratio)}伤害，距离${range}，宽度${width}${level>=6?`；每第3击强化为${pct(empoweredRatio)}`:''}${level>=9?'；首次命中在半径95内额外造成50%伤害':''}。`}),{3:'裂空：伤害、距离、宽度和视觉冲击提升',6:'叠浪：每第3次真实普通攻击释放强化冲击波',9:'破岳：冲击波首次命中时产生一次范围爆裂'})},
 bloodthirst:{id:'bloodthirst',name:'血炼',rarity:'EPIC',handler:'bloodthirst',passive:true,maxLevel:9,coreSkill:true,tags:['physical','lifesteal',TAGS.BUILD_STRENGTH],cooldownMs:999999,targetType:'passive',color:0xb66cff,short:'血',description:'所有玩家直接物理伤害获得吸血；受到敌人实际生命伤害后短暂提高物理吸血。',levels:levels(bloodRows,([lifeSteal,empoweredLifeSteal,durationMs,cooldownMs],level)=>({lifeSteal,empoweredLifeSteal,durationMs,cooldownMs,lowHpLifeSteal:level>=9?.30:0,lowHpThreshold:.35,desc:`常态物理吸血${pct(lifeSteal)}；受伤后${durationMs/1000}秒提高至${pct(empoweredLifeSteal)}，冷却${cooldownMs/1000}秒${level>=9?'；强化期间低于35%生命时提高至30%':''}。`}),{3:'血涌：常态物理吸血达到7%，强化期间达到14%',6:'沸血：常态物理吸血达到10%，强化期间达到20%，持续时间达到6秒，冷却缩短至8秒',9:'绝境回生：常态物理吸血达到12%，强化期间达到24%，强化期间生命低于35%时提高至30%'})},
 last_stand:{id:'last_stand',name:'极道',rarity:'MYTHIC',handler:'last_stand',passive:true,maxLevel:9,coreSkill:true,ultimateSkill:true,tags:['physical','critical',TAGS.BUILD_STRENGTH],cooldownMs:999999,targetType:'passive',color:0xff4b4b,short:'极',description:'常驻强化全部玩家直接物理伤害、物理暴击率与物理暴击伤害。',levels:levels(lastRows,([physicalDamageBonus,physicalCritChance,physicalCritMultiplierBonus],level)=>({physicalDamageBonus,physicalCritChance,physicalCritMultiplierBonus,physicalCritFinalMultiplier:level>=9?1.20:level>=6?1.15:level>=3?1.08:1,physicalCritDefenseIgnore:level>=9?.30:0,desc:`直接物理伤害+${pct(physicalDamageBonus)}，物理暴击率+${pct(physicalCritChance)}，额外暴击伤害+${pct(physicalCritMultiplierBonus)}${level>=3?`，物理暴击最终×${level>=9?'1.20':level>=6?'1.15':'1.08'}`:''}${level>=9?'，物理暴击无视30%防御':''}。`}),{3:'极力：物理暴击最终伤害×1.08',6:'破限：极道实际物理暴击率加成为37%，物理暴击最终伤害提高为×1.15',9:'力破万法：极道实际物理暴击率加成为50%，物理暴击最终伤害提高为×1.20，物理暴击无视30%防御'})}
};
export function configureStrengthCoreSkills(){ Object.entries(STRENGTH_SKILLS).forEach(([id,cfg])=>{ SKILLS[id]={...cfg}; }); delete SKILLS.frenzy; delete SKILLS.blood_rage_burst; }
const syncUi=(s)=>{ s.hud?.update?.(); s.playerHealthBar?.update?.(); if(s.playerInfoPanel?.isOpen) s.playerInfoPanel.render?.(); };
function applyMaxHp(s,source,nextBonus){ const p=s.playerData; p.maxHpBonuses??={}; const old=p.maxHpBonuses[source]||0; if(old===nextBonus) return false; const base=Math.max(1,(p.maxHp||1)-sumRuntimeBonuses(p.maxHpBonuses)); const ratio=(p.maxHp||0)>0?(p.hp||0)/p.maxHp:1; if(nextBonus) p.maxHpBonuses[source]=nextBonus; else delete p.maxHpBonuses[source]; p.maxHp=Math.max(1,Math.round(base+sumRuntimeBonuses(p.maxHpBonuses))); p.hp=Math.max(0,Math.min(p.maxHp,Math.round(p.maxHp*ratio))); syncUi(s); return true; }
function capturePlayerVisual(s){
  const pl=s.player;
  return {scaleX:pl?.scaleX??pl?.scale??1,scaleY:pl?.scaleY??pl?.scale??1};
}
function setPlayerScale(s,scaleX,scaleY){
  const pl=s.player;
  if(!pl?.setScale) return;
  // 角色以中心为原点，缩放时让脚底保持在同一世界坐标。物理体由 Phaser 随角色缩放。
  const height=pl.displayHeight;
  pl.setScale(scaleX,scaleY);
  if(height!=null) pl.y+=(height-pl.displayHeight)*(1-pl.originY);
}
export const GiantForceSkill={ bind(system){ const s=system.scene,p=s.playerData; let applied=false,visualSnap=null,lastScale=null,lastStrength=null,lastAttack=null,lastRange=null; const updater=()=>{ const data=system.getData('giant_force'),lvl=system.getLevel('giant_force'); clearSource(p,'giant_force'); if(!data){ const hpChanged=applyMaxHp(s,'giant_force',0); if(applied){ setPlayerScale(s,visualSnap.scaleX,visualSnap.scaleY); applied=false; visualSnap=null; lastScale=null; if(!hpChanged) syncUi(s); } lastStrength=getTotalStrength(p); lastAttack=(p.attack||1)+lastStrength; lastRange=0; return; } if(!applied){ visualSnap=capturePlayerVisual(s); applied=true; } setBonus(p,'strengthBonuses','giant_force',getGiantForceStrength(data)); setBonus(p,'attackRangeMultiplierBonuses','giant_force',data.attackRangeMultiplier||0); const total=getTotalStrength(p),attack=(p.attack||1)+total,range=p.attackRangeMultiplierBonuses?.giant_force||0; const hpChanged=applyMaxHp(s,'giant_force',total*(data.hpPerStrength||3)); const scale=Math.min(lvl>=9?1.5:lvl>=3?1.4:1.25,1+total*(lvl>=3?.01:.005)); const scaleChanged=scale!==lastScale; if(scaleChanged){ setPlayerScale(s,visualSnap.scaleX*scale,visualSnap.scaleY*scale); lastScale=scale; } const statChanged=lastStrength!==null&&(lastStrength!==total||lastAttack!==attack||lastRange!==range); if(!hpChanged&&statChanged) syncUi(s); lastStrength=total; lastAttack=attack; lastRange=range; }; system.passiveUpdaters.push(updater); updater(); return ()=>{ clearSource(p,'giant_force'); const hpChanged=applyMaxHp(s,'giant_force',0); if(applied){ setPlayerScale(s,visualSnap.scaleX,visualSnap.scaleY); if(!hpChanged) syncUi(s); } applied=false; visualSnap=null; lastScale=null; system.passiveUpdaters=system.passiveUpdaters.filter(fn=>fn!==updater); }; } };
function drawIceArc(g,w,front,alpha){
   const h=w.h,mid=w.bottom-h,thick=h*.195
   const band=(lo,hi,c,a)=>{
     const A=[],B=[]
     for(let i=0;i<=64;i++){
       const angle=(i/32-1)*1.47,dy=h*Math.sin(angle)/Math.sin(1.47)
       const x=front-h*(1-Math.cos(angle))/Math.sin(1.47),b=thick*Math.pow(Math.sin(Math.PI*i/64),.78)
       A.push({x:x-lo*b,y:mid+dy});B.unshift({x:x-hi*b,y:mid+dy})
     }
     g.fillStyle(c,alpha*a).fillPoints(A.concat(B),true)
   }
   band(-.62,1.62,0x43bdff,.12)
   band(-.31,1.31,0x42cdff,.28)
   band(0,1,0x1554ce,1)
   band(.08,.92,0x289eff,1)
   band(.18,.81,0x7aecff,1)
   band(.31,.68,0xe4ffff,1)
}

const waveTags=['physical',TAGS.NORMAL_ATTACK,TAGS.BUILD_STRENGTH];
function strike(s,e,amount,damageKind){
  const burst=damageKind==='shockwaveExplosion';
  return s.combatSystem.damageEnemy(e,Math.max(1,Math.round(amount)),{
    source:'skill',skillId:'spinning_blade',damageKind,canCrit:true,allowLifeSteal:false,fromSpinningBlade:true,
    tags:burst?['physical','area',TAGS.BUILD_STRENGTH]:[...waveTags],
    ...(burst?{noKnockback:true}:{})
  });
}

export const SpinningBladeSkill={
  bind(system){
    const s=system.scene, waves=new Set(), rings=[], recoil=new Map();
    system.passiveState.spinningBladeVisuals=waves;
    let count=0,lastAt=0,g,closed=false;
    const valid=e=>s.targeting.valid(e)&&s.targeting.isEnemyFullyInsideViewport(e);
    function fire(payload={}){
      const data=system.getData('spinning_blade');
      if(!data||payload.fromSpinningBlade)return;
      const now=s.getGameplayTime(), player=s.player;
      if(now-lastAt>4000)count=0;
      lastAt=now;
      count++;
      const empowered=!!data.empoweredEvery&&count%data.empoweredEvery===0;
      const range=data.range*(empowered?data.empoweredRangeMultiplier:1);
      const width=data.width*(empowered?data.empoweredWidthMultiplier:1);
      const base=payload.baseDamage??s.combatSystem.calcNonCritAttackBaseDamage(payload.weapon,payload.profile,payload.heavy);
      const x=player.x,y=player.y-45,h=empowered?66:range>250?56:50;
      const bottom=player.y+(player.displayHeight??78)/2-3;
      const front=Math.min(x+range,x+81*(player.visual?.scaleX??1)+7+h*.905);
      // Snapshot the attack corridor. A moving target never steers the arc.
      const hits=s.targeting.all().filter(e=>valid(e)&&e.x>=x&&e.x<=x+range&&Math.abs(e.y-y)<=width/2);
      waves.add({x,y,width,h,bottom,front,end:x+range,empowered,hits:new Set(hits),first:true,
        damage:base*(empowered?data.empoweredRatio:data.ratio),burst:base*data.explosionRatio,
        radius:data.explosionRadius,release:now+32,last:null,pause:0});
    }
    function explode(w,x,y){
      const distance=e=>Math.hypot(e.x-x,e.y-y);
      const nearby=s.targeting.all().filter(e=>valid(e)&&distance(e)<=w.radius).sort((a,b)=>distance(a)-distance(b));
      for(const target of new Set(nearby)){
        if(closed)return;
        if(valid(target))strike(s,target,w.burst,'shockwaveExplosion');
      }
    }
    function advance(w,now){
      if(now<w.release)return;
      if(w.last!==null)w.front+=Math.max(0,now-Math.max(w.last,w.pause))*(w.empowered?.345:.26);
      w.last=now;
      const front=Math.min(w.front,w.end);
      for(const e of [...w.hits].filter(valid).sort((a,b)=>a.x-b.x)){
        if(!valid(e)||e.x<w.x||e.x>w.end||Math.abs(e.y-w.y)>w.width/2)continue;
        const x=e.x,y=e.y,cy=y+e.height/2-(e.artHeight||e.height)/2;
        const v=Math.min(.99,Math.abs(cy-w.bottom+w.h)/w.h);
        const edge=front-w.h*(1-Math.sqrt(1-v*v));
        if(x-e.width*.31>edge)continue;
        w.hits.delete(e);
        const first=w.first;
        w.first=false;
        const hit=strike(s,e,w.damage,w.empowered?'empoweredShockwave':'shockwave');
        if(closed)return;
        if(first)w.pause=now+(w.empowered?70:47);
        if(hit&&valid(e)&&e.visual&&!recoil.has(e.visual)){
          recoil.set(e.visual,{t:now,a:e.visual.rotation,b:w.empowered?1.3:1});
        }
        rings.push({x:Math.min(edge-4,x+6),y:cy+2,t:now,b:(first?1:.63)*(w.empowered?1.28:1)});
        if(first&&w.burst)explode(w,x,y);
        if(closed)return;
      }
      drawIceArc(g,w,front,Math.min(1,(w.end+9-front)/26));
      if(w.front>=w.end)waves.delete(w);
    }
    function update(){
      g?.clear();
      if(!waves.size&&!rings.length&&!recoil.size)return;
      const now=s.getGameplayTime();
      g??=s.add.graphics().setDepth(21.5);
      for(const w of waves){
        advance(w,now);
        if(closed)return;
      }
      for(const [v,r] of recoil){
        const u=Math.min(1,(now-r.t)/155);
        if(v.active)v.rotation=r.a+r.b*.19*Math.min(1,.55+u*4)*Math.pow(1-u,1.4);
        if(!v.active||u>=1)recoil.delete(v);
      }
      while(rings.length&&now-rings[0].t>=165)rings.shift();
      for(const p of rings){
        const u=(now-p.t)/165,b=p.b*(1-u);
        const r=(8+33*(1-(1-u)**2))*Math.sqrt(p.b);
        g.lineStyle(7*b,0xffedb2,.3*(1-u)).strokeEllipse(p.x+u*7,p.y,1.5*r,2*r,48);
        g.lineStyle(2.6*b,0xfffdf2,.95*(1-u)).strokeEllipse(p.x+u*7,p.y,1.5*r,2*r,48);
      }
    }
    const off=s.eventBus.on(CombatEvents.PLAYER_ATTACK_RESOLVED,fire);
    system.passiveUpdaters.push(update);
    function remove(){
      if(closed)return;
      closed=true;
      off?.();
      s.events?.off?.('shutdown',remove);
      system.passiveUpdaters=system.passiveUpdaters.filter(fn=>fn!==update);
      for(const [v,r] of recoil)if(v.active)v.rotation=r.a;
      recoil.clear();
      waves.clear();
      rings.length=0;
      g?.destroy();
      delete system.passiveState.spinningBladeVisuals;
    }
    s.events?.once?.('shutdown',remove);
    return remove;
  }
};
export const BloodthirstSkill={
  bind(system){
    const s=system.scene, p=s.playerData;
    let started=0, activeUntil=0, cooldownUntil=0, view, removed=false;
    const lowLife=d=>d.lowHpLifeSteal>0 && p.hp<p.maxHp*d.lowHpThreshold;
    function update(){
      const d=system.getData('bloodthirst');
      const active=activeUntil>0 && s.getGameplayTime()<activeUntil;
      const rate=!d ? 0 : !active ? d.lifeSteal : lowLife(d) ? d.lowHpLifeSteal : d.empoweredLifeSteal;
      setBonus(p,'physicalLifeStealBonuses','bloodthirst',rate);
    }
    function render(){
      const now=s.getGameplayTime();
      const d=system.getData('bloodthirst');
      const active=!!d && now<activeUntil;
      view.render(now,active,active && lowLife(d),now-started);
    }
    function visuals(){
      if(!view && s.player.visual?.active){
        view=createBloodthirstView(s);
        s.events.on('postupdate',render);
      }
      return view;
    }
    const hitOff=s.eventBus.on(CombatEvents.ENEMY_HIT,m=>{
      if(m._bloodthirstDone)return;
      m._bloodthirstDone=true;
      if(!m.tags?.includes('physical') || m.damage<=0)return;
      if(!['attack','skill','normalAttack'].includes(m.source) &&
         !(m.source==='reflect' && m.skillId==='thorn_armor' && hasRelic(s,'blood_thorn_clasp')))return;
      update();
      const rate=p.physicalLifeStealBonuses?.bloodthirst||0;
      if(rate<=0)return;
      // Healing callbacks may remove the skill or destroy the original target.
      const e=m.enemy, x=e?.x, y=e && e.y+e.height/2-(e.artHeight||e.height)*.54;
      const healed=s.healPlayer?.(Math.floor(m.damage*rate),'bloodthirst');
      if(healed>0 && !removed && Number.isFinite(x) && Number.isFinite(y)){
        visuals()?.returnBlood(x,y,s.getGameplayTime());
      }
    });
    const dmgOff=s.eventBus.on(CombatEvents.PLAYER_DAMAGED,m=>{
      const d=system.getData('bloodthirst'), now=s.getGameplayTime?.()??0;
      if(!d||m.hpDamage<=0||!m.enemy||now<activeUntil||now<cooldownUntil)return;
      started=now;
      activeUntil=now+d.durationMs;
      cooldownUntil=now+d.cooldownMs;
      visuals();
      update();
    });
    system.passiveUpdaters.push(update);
    update();
    function remove(){
      if(removed)return;
      removed=true;
      hitOff?.();
      dmgOff?.();
      s.events?.off?.('shutdown',remove);
      s.events?.off?.('postupdate',render);
      view?.destroy();
      clearSource(p,'bloodthirst');
      system.passiveUpdaters=system.passiveUpdaters.filter(fn=>fn!==update);
    }
    s.events?.once?.('shutdown',remove);
    return remove;
  }
};
export const LastStandSkill={
  bind(system){
    const s=system.scene, p=s.playerData, state=system.passiveState;
    function clearView(){
      state.jidaoView?.destroy();
      delete state.jidaoView;
    }
    function updater(){
      const d=system.getData('last_stand');
      clearSource(p,'last_stand');
      if(!d)return clearView();
      if(!state.jidaoView && s.textures?.exists?.('jidao-guardian') && s.textures.exists('jidao-fist')){
        state.jidaoView=createJidaoView(s,()=>system.getLevel('last_stand')>=9);
      }
      setBonus(p,'physicalDamageBonuses','last_stand',d.physicalDamageBonus);
      setBonus(p,'physicalCritChanceBonuses','last_stand',d.physicalCritChance);
      setBonus(p,'physicalCritMultiplierBonuses','last_stand',d.physicalCritMultiplierBonus);
      setBonus(p,'physicalCritFinalMultiplierBonuses','last_stand',d.physicalCritFinalMultiplier-1);
      setBonus(p,'physicalCritDefenseIgnoreBonuses','last_stand',d.physicalCritDefenseIgnore);
    }
    system.passiveUpdaters.push(updater);
    updater();
    function remove(){
      s.events?.off?.('shutdown',remove);
      clearView();
      clearSource(p,'last_stand');
      system.passiveUpdaters=system.passiveUpdaters.filter(fn=>fn!==updater);
    }
    s.events?.once?.('shutdown',remove);
    return remove;
  }
};
