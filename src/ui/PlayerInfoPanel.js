import { getEffectiveAttack, getTotalStrength, getEffectiveDefense, getEffectiveDamageReduction, getEffectiveCritMultiplier, sumRuntimeBonuses, BALANCE } from '../config/balance.js';
import { TUNING } from '../config/tuning.js';
import { getWeapon } from '../config/weapons.js';
import { DESIGN_WIDTH, DESIGN_HEIGHT } from '../config/gameConfig.js';
import { ARTIFACTS } from '../config/artifacts.js';
import { PROFESSIONS, ADVANCED_PROFESSIONS } from '../config/professions.js';
import { SKILLS } from '../config/skills.js';
import { getSummonCreatureContract } from '../config/summonCreatureContracts.js';

const DEPTH=4300;
const REFRESH_INTERVAL_MS=100;
const number=v=>Math.round((Number(v)||0)*100+1e-8)/100;
const pct=v=>`${Math.round((Number(v)||0)*100)}%`;
const cap70=v=>Math.max(0,Math.min(0.70,Number(v)||0));
const cap95=v=>Math.max(0,Math.min(0.95,Number(v)||0));
const bonus=(p,k)=>sumRuntimeBonuses(p?.[k]);

export default class PlayerInfoPanel {
  constructor(scene){ this.scene=scene; this.nodes=[]; this.content=[]; this.valueNodes=new Map(); this.valueSnapshot=new Map(); this.page=0; this.isOpen=false; this.lastRefreshAt=0; }
  show(){ if(this.isOpen) return; this.isOpen=true; this.page=0; this.lastRefreshAt=0; const s=this.scene; s.beginGameplayPause?.();
    this.mask=s.add.rectangle(DESIGN_WIDTH/2,DESIGN_HEIGHT/2,DESIGN_WIDTH,DESIGN_HEIGHT,0x030712,0.48).setScrollFactor(0).setDepth(DEPTH).setInteractive();
    this.mask.on('pointerdown',()=>{}); this.mask.on('pointerup',()=>{}); this.nodes.push(this.mask);
    this.nodes.push(s.add.rectangle(DESIGN_WIDTH/2,620,620,640,0x0b1020,0.96).setStrokeStyle(4,0x7da7ff,0.86).setScrollFactor(0).setDepth(DEPTH+1));
    this.title=this.text(DESIGN_WIDTH/2,330,'角色信息',{fontSize:'34px',color:'#fff'},[0.5,0]);
    const close=this.text(DESIGN_WIDTH/2+266,326,'×',{fontSize:'40px',color:'#fff',backgroundColor:'#633',padding:{left:14,right:14,top:2,bottom:2}},[0.5,0]).setInteractive({useHandCursor:true}); close.on('pointerdown',()=>this.hide());
    const prev=this.text(DESIGN_WIDTH/2-245,885,'‹',{fontSize:'46px',color:'#dbeafe',backgroundColor:'#24324f',padding:{left:20,right:20,top:0,bottom:0}},[0.5,0]).setInteractive({useHandCursor:true}); prev.on('pointerdown',()=>this.flip(-1));
    const next=this.text(DESIGN_WIDTH/2+245,885,'›',{fontSize:'46px',color:'#dbeafe',backgroundColor:'#24324f',padding:{left:20,right:20,top:0,bottom:0}},[0.5,0]).setInteractive({useHandCursor:true}); next.on('pointerdown',()=>this.flip(1));
    this.pageText=this.text(DESIGN_WIDTH/2,900,'1/3',{fontSize:'22px',color:'#cbd6ee'},[0.5,0]);
    this.buildPage(); }
  text(x,y,t,style={},origin=[0,0]){ const n=this.scene.add.text(x,y,t,{fontFamily:'Arial',fontSize:'22px',color:'#e5edff',stroke:'#000',strokeThickness:3,lineSpacing:8,wordWrap:{width:540,useAdvancedWrap:true},...style}).setOrigin(...origin).setScrollFactor(0).setDepth(DEPTH+2); this.nodes.push(n); return n; }
  flip(d){ if(!this.isOpen) return; this.page=(this.page+d+3)%3; this.buildPage(); }
  render(){ if(!this.isOpen) return; this.refreshValues(true); }
  update(time=0){ if(!this.isOpen) return; if(time-this.lastRefreshAt<REFRESH_INTERVAL_MS) return; this.lastRefreshAt=time; this.refreshValues(false); }
  addContent(n){ this.content.push(n); this.nodes.push(n); return n; }
  clearContent(){ const old=new Set(this.content); this.content.forEach(n=>{n.removeAllListeners?.();n.destroy();}); this.nodes=this.nodes.filter(n=>!old.has(n)); this.content=[]; this.valueNodes.clear(); this.valueSnapshot.clear(); }
  buildPage(){ this.clearContent(); this.pageText?.setText(`${this.page+1}/3`); if(this.page===0) this.renderList('战斗属性',this.pageOneRows()); else if(this.page===1) this.renderList('生命与法力',this.pageTwoRows()); else this.renderBuild(); this.refreshValues(true); }
  pageOneRows(){ return [['attack','攻击力'],['strength','力量'],['attackSpeed','攻击速度'],['moveSpeed','移动速度'],['defense','护甲'],['damageReduction','伤害减免'],['dodge','闪避率'],['critChance','暴击率'],['critMultiplier','暴击伤害'],['armorPenetration','固定破甲'],['attackRange','普攻距离'],['normalAttackDamage','普攻伤害倍率'],['skillDamage','技能伤害倍率']]; }
  pageTwoRows(){ return [['maxHp','最大生命'],['hp','当前生命'],['healthRegen','每秒回血'],['healingReceived','受治疗效果'],['maxMana','最大法力'],['mana','当前法力'],['manaRegen','每秒回蓝'],['lifeSteal','吸血'],['cooldownReduction','冷却缩减'],['spellPower','法术强度'],['skillHaste','技能急速']]; }
  contractText(p){ const skillId=this.scene.professionSystem?.summonContract?.()||null; if(!skillId) return '未签订'; const slot=(p.skills||[]).findIndex(skill=>skill.id===skillId); const skillName=SKILLS[skillId]?.name||skillId; const contractName=getSummonCreatureContract(skillId)?.name||'召唤契约'; return `${skillName}（槽位${slot+1}）·${contractName}`; }
  snapshot(){ const p=this.scene.playerData||{}; if(this.page===2){ const prof=PROFESSIONS[p.professionId]?.name||'未觉醒'; const advanced=ADVANCED_PROFESSIONS[p.advancedProfessionId]?.name||'未进阶'; const arts=(p.artifacts||[]).map(a=>ARTIFACTS[typeof a==='string'?a:a.id]?.name||(typeof a==='string'?a:a.id)).join('、')||'无'; return new Map([['buildText',[`当前阶段：${this.scene.stageSystem?.phase?.()?.name||'-'}`,`当前等级：${p.level}`,`进度等级：${p.level}`,`法力：${p.mana??0}/${p.maxMana??0}`,`体力：${p.stamina??0}/${p.maxStamina??0}`,`二阶职业：${advanced}`,`召唤师契约：${this.contractText(p)}`,`击杀数：${this.scene.killCount}`,`runState：${this.scene.runState}`,`护盾：${p.shield||0}/${p.maxShield||0}`,`减伤：${pct(Math.max(p.temporaryDamageReduction||0,getEffectiveDamageReduction(p)))}`,`职业：${prof}`,`遗物：${arts}`].join('\n')]]); }
    const strength=getTotalStrength(p), base=Number(p.attack)||0, eff=getEffectiveAttack(p);
    const healing=Math.max(0,1+bonus(p,'healingReceivedMultiplierBonuses'));
    const moveSpeed=(this.scene.balance?.player?.speedX??BALANCE.player.speedX)*Math.max(.4,1+bonus(p,'moveSpeedMultiplierBonuses'))*(this.scene.runMode==='normal'?.7:1);
    return new Map([['attack',`${eff}（基础${base}＋力量${strength}）`],['strength',strength],
      ['spellPower',p.spellPower??0],['attackSpeed',pct((p.attackSpeedMultiplier||1)+bonus(p,'attackSpeedMultiplierBonuses'))],
      ['moveSpeed',`${number(moveSpeed)}/秒`],['defense',getEffectiveDefense(p)],['damageReduction',pct(Math.max(p.temporaryDamageReduction||0,getEffectiveDamageReduction(p)))],
      ['dodge',pct(cap70((p.dodgeChance||0)+bonus(p,'dodgeChanceBonuses')))],['maxHp',p.maxHp??0],['hp',p.hp??0],['maxMana',p.maxMana??0],['mana',number(p.mana)],
      ['healthRegen',`${number(Math.max(0,(p.healthRegenPerSecond||0)+bonus(p,'healthRegenPerSecondBonuses'))*healing)}/秒`],
      ['manaRegen',`${number(Math.max(0,TUNING.leveling.playerManaRegenPerSecond+bonus(p,'manaRegenPerSecondBonuses')))}/秒`],
      ['healingReceived',pct(healing)],['armorPenetration',number(Math.max(0,(p.armorPenetration||0)+bonus(p,'armorPenetrationBonuses')))],
      ['attackRange',number(getWeapon(p.weaponId).attackRange*(1+bonus(p,'attackRangeMultiplierBonuses')))],
      ['critChance',pct(cap95((p.critChance||0)+bonus(p,'physicalCritChanceBonuses')))],['critMultiplier',pct(getEffectiveCritMultiplier(p,{physical:true}))],
      ['skillHaste',pct(p.skillHaste||0)],['cooldownReduction',pct(Math.min(.8,p.cooldownReduction||0))],
      ['lifeSteal',pct((p.lifeSteal||0)+bonus(p,'lifeStealBonuses')+bonus(p,'physicalLifeStealBonuses'))],
      ['skillDamage',pct(p.skillDamageMultiplier||1)],['normalAttackDamage',pct(1+bonus(p,'attackDamageBonuses')+bonus(p,'normalAttackDamageBonuses'))]]); }

  refreshValues(force=false){ const next=this.snapshot(); for(const [key,value] of next){ if(!force&&this.valueSnapshot.get(key)===value) continue; this.valueSnapshot.set(key,value); const node=this.valueNodes.get(key); if(!node) continue; node.setText(node._formatter?node._formatter(value,node):`${node._label}：${value}`); } }
  renderList(title, rows){ this.addContent(this.scene.add.text(DESIGN_WIDTH/2,388,title,{fontFamily:'Arial',fontSize:'28px',color:'#9fd0ff',stroke:'#000',strokeThickness:3}).setOrigin(0.5,0).setScrollFactor(0).setDepth(DEPTH+2)); const hasAttack=rows[0]?.[0]==='attack'; rows.forEach(([key,label],i)=>{ const full=key==='attack', idx=full?0:i-(hasAttack?1:0), col=full?0:idx%2,row=full?0:Math.floor(idx/2)+(hasAttack?1:0),x=DESIGN_WIDTH/2-250+col*270,y=442+row*48; const n=this.scene.add.text(x,y,`${label}：`,{fontFamily:'Arial',fontSize:'21px',color:'#f2f6ff',stroke:'#000',strokeThickness:3,wordWrap:{width:full?520:250,useAdvancedWrap:true}}).setScrollFactor(0).setDepth(DEPTH+2); n._label=label; n._fullWidth=full; n._layout={fullWidth:full,width:full?520:250,x,y}; this.valueNodes.set(key,n); this.addContent(n); }); }
  renderBuild(){ const n=this.scene.add.text(DESIGN_WIDTH/2-260,392,'',{fontFamily:'Arial',fontSize:'22px',color:'#f2f6ff',stroke:'#000',strokeThickness:3,lineSpacing:10,wordWrap:{width:520,useAdvancedWrap:true}}).setScrollFactor(0).setDepth(DEPTH+2); n._label=''; n._formatter=value=>value; this.valueNodes.set('buildText',n); this.addContent(n);
    if(this.scene.add.image) (this.scene.playerData.artifacts||[]).slice(0,5).forEach((entry,i)=>{
      const id=typeof entry==='string'?entry:entry.id;
      if(ARTIFACTS[id]) this.addContent(this.scene.add.image(120+i*96,831,'relic-icons',id).setDisplaySize(48,48).setScrollFactor(0).setDepth(DEPTH+2));
    });
  }
  hide(){ if(!this.isOpen) return; this.nodes.forEach(n=>{n.removeAllListeners?.();n.destroy();}); this.nodes=[]; this.content=[]; this.valueNodes.clear(); this.valueSnapshot.clear(); this.mask=null; this.isOpen=false; this.lastRefreshAt=0; this.scene.resumeModalFlow?.(); }
  destroy(){ this.hide(); }
}
