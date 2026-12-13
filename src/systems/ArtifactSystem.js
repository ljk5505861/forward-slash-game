import { ARTIFACTS, hasRelic } from '../config/artifacts.js';

const FALLBACK_OPTIONS = [
  { id:'fallback_attack', title:'临时磨炼\n攻击力 +10%', statBonus:{ attackMultiplier:1.1 } },
  { id:'fallback_hp', title:'生命精粹\n最大生命 +15；当前生命 +15', instant:{ maxHp:15, heal:15 } },
  { id:'fallback_crit', title:'鹰眼符\n暴击率 +4%', statBonus:{ critChance:0.04 } },
];

export const artifactIdOf = entry => typeof entry==='string'?entry:entry?.id;
export const artifactLevelOf = () => 1;

export default class ArtifactSystem {
  constructor(scene){ this.scene=scene; }
  load(){ this.normalizeArtifacts(); }
  normalizeArtifacts(){
    const p=this.scene.playerData;
    p.artifacts=[...new Set((p.artifacts||[]).map(artifactIdOf).filter(id=>Object.hasOwn(ARTIFACTS,id)))].map(id=>({id}));
    p.artifactLevels=Object.fromEntries(p.artifacts.map(({id})=>[id,1]));
  }
  has(id){ return hasRelic(this.scene,id); }
  level(id){ return this.has(id)?1:0; }
  optionFor(id){ const cfg=ARTIFACTS[id]; return {id:'artifact_'+id,type:'new',artifactId:id,title:cfg.name,category:cfg.category}; }
  rollRewardOptions(count=3){
    this.normalizeArtifacts();
    const fresh=Object.keys(ARTIFACTS).filter(id=>!this.has(id)).map(id=>this.optionFor(id));
    const picked=[];
    const draw=pool=>{ while(pool.length&&picked.length<count) picked.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]); };
    draw(fresh);
    if(picked.length<count) draw(FALLBACK_OPTIONS.map(f=>({...f,type:'fallback'})));
    return picked;
  }
  add(id){
    if(!Object.hasOwn(ARTIFACTS,id)||this.has(id)) return false;
    this.normalizeArtifacts();
    this.scene.playerData.artifacts.push({id});
    this.scene.playerData.artifactLevels[id]=1;
    this.scene.hud?.update();
    return true;
  }
  upgrade(){ return false; }
  applyFallback(option){
    const p=this.scene.playerData;
    for(const [key,value] of Object.entries(option.statBonus||{})){
      if(key==='attackMultiplier') p.attack=Math.max(1,Math.round(p.attack*value));
      else p[key]=(p[key]||0)+value;
    }
    if(option.instant){ p.maxHp+=option.instant.maxHp||0; p.hp=Math.min(p.maxHp,p.hp+(option.instant.heal||0)); }
    this.scene.hud?.update();
  }
  update(){}
  cleanup(){}
  shiftTimers(){}
}
