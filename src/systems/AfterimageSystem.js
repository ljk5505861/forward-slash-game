import { hasRelic } from '../config/artifacts.js';
import { CombatEvents } from '../core/CombatEvents.js';

const DEFAULTS = Object.freeze({ durationMs:5000, attackRatio:0.35, attackSpeedBonus:0, visible:true });

export default class AfterimageSystem {
  constructor(scene){ this.scene=scene; this.afterimages=[]; this.echoHandlers=new Map(); this.nextId=1; this.appliedAttackSpeedBonus=0; }

  createAfterimage(options={}){
    const config={ ...DEFAULTS, ...options };
    if(config.ownerSkillId!=='phantom_step'&&hasRelic(this.scene,'lingering_shadow_silk')) config.durationMs*=2;
    const afterimage={ id:this.nextId++, ownerSkillId:config.ownerSkillId||'', createdAt:this.scene.getGameplayTime(), expiresAt:config.durationMs?this.scene.getGameplayTime()+config.durationMs:0, attackRatio:config.attackRatio, attackSpeedBonus:config.attackSpeedBonus, inheritedSkills:[...(config.inheritedSkills||[])], view:null };
    if(config.visible!==false){ afterimage.view=this.scene.add.rectangle(this.scene.player.x-20,this.scene.player.y-52,34,76,config.color??0x7777ff,0.24).setStrokeStyle(2,0xb9c5ff,0.35).setDepth(95); }
    this.afterimages.push(afterimage);
    this.recalculateAttackSpeed();
    this.scene.eventBus?.emit?.(CombatEvents.AFTERIMAGE_CREATED,{ afterimage });
    return afterimage;
  }

  relicFirstAttack(afterimage,amount){
    if(!afterimage||!this.getById(afterimage.id)||afterimage.relicSwordUsed||!hasRelic(this.scene,'borrowed_shadow_sword')) return;
    afterimage.relicSwordUsed=true;
    const s=this.scene,x=afterimage.view?.x??s.player.x,y=afterimage.view?.y??s.player.y-52;
    const wave=s.add?.rectangle?.(x+100,y,200,12,0xa5d8ff,.6)?.setDepth?.(149);
    if(wave) s.tweens?.add?.({targets:wave,alpha:0,duration:180,onComplete:()=>wave.destroy?.()});
    (s.targeting?.all?.()||[]).filter(e=>s.targeting.valid(e)&&e.x>=x&&e.x-x<=200&&Math.abs((e.y-45)-y)<=45).forEach(e=>s.combatSystem.damageEnemy(e,Math.max(1,Math.round(amount)),{source:'skill',skillId:afterimage.ownerSkillId,damageKind:'relicShadowSword',tags:['physical','shadow'],allowLifeSteal:false,noKnockback:true,noSwordTrigger:true,noInstantStep:true,noHeavenSplit:true,noDeathExplosion:true,noPoisonSpread:true,afterimage:true,fromAfterimage:true,canTriggerArtifacts:false}));
  }
  getAll(){ return [...this.afterimages]; }
  getById(id){ return this.afterimages.find(a=>a.id===id)||null; }

  registerEchoHandler(skillId,handler){ if(!skillId||typeof handler!=='function') return false; this.echoHandlers.set(skillId,handler); return true; }
  unregisterEchoHandler(skillId){ return this.echoHandlers.delete(skillId); }

  triggerEcho(skillId,payload={}){
    const handler=this.echoHandlers.get(skillId);
    if(!handler) return 0;
    let triggered=0;
    this.afterimages.forEach((afterimage,index)=>{ const result=handler({ afterimage, index, total:this.afterimages.length, ...payload }); if(result!==false) triggered+=1; });
    return triggered;
  }

  removeAfterimage(id,reason='removed'){
    const index=this.afterimages.findIndex(a=>a.id===id);
    if(index<0) return false;
    const [afterimage]=this.afterimages.splice(index,1);
    afterimage.view?.destroy?.();
    this.recalculateAttackSpeed();
    this.scene.eventBus?.emit?.(CombatEvents.AFTERIMAGE_REMOVED,{ afterimage, reason });
    return true;
  }

  recalculateAttackSpeed(){
    const playerData=this.scene.playerData;
    if(!playerData) return;
    const current=Math.max(0.2,playerData.attackSpeedMultiplier||1);
    const base=Math.max(0.2,current-this.appliedAttackSpeedBonus);
    this.appliedAttackSpeedBonus=this.afterimages.reduce((sum,a)=>sum+(a.attackSpeedBonus||0),0);
    playerData.attackSpeedMultiplier=Math.max(0.2,base+this.appliedAttackSpeedBonus);
  }

  formationPosition(index){
    const player=this.scene.player;
    const row=index%3;
    const column=Math.floor(index/3);
    return { x:player.x-42-(row*38)-(column*14), y:player.y-52+(row-1)*18, flipX:player.flipX };
  }

  syncAttachedVisuals(){
    if(!this.scene.player) return;
    this.afterimages.forEach((afterimage,index)=>{
      if(!afterimage.view) return;
      const target=this.formationPosition(index);
      afterimage.view.setPosition?.(target.x,target.y);
      afterimage.view.flipX=target.flipX;
    });
  }

  update(time){
    const player=this.scene.player;
    if(!player) return;
    this.afterimages.slice().forEach((afterimage,index)=>{
      if(afterimage.expiresAt&&time>=afterimage.expiresAt){ this.removeAfterimage(afterimage.id,'expired'); return; }
      if(!afterimage.view) return;
      const target=this.formationPosition(index);
      afterimage.view.setPosition?.(target.x,target.y);
      afterimage.view.flipX=target.flipX;
    });
  }

  shiftTimers(pausedDuration,pausedAt){ this.afterimages.forEach(a=>{ if(a.expiresAt>pausedAt) a.expiresAt+=pausedDuration; }); }

  reset(){
    this.afterimages.slice().forEach(a=>this.removeAfterimage(a.id,'reset'));
    this.echoHandlers.clear();
    this.nextId=1;
    if(this.scene.playerData&&this.appliedAttackSpeedBonus){ this.scene.playerData.attackSpeedMultiplier=Math.max(0.2,(this.scene.playerData.attackSpeedMultiplier||1)-this.appliedAttackSpeedBonus); }
    this.appliedAttackSpeedBonus=0;
  }

  destroy(){ this.reset(); }
}
