import { installUiText } from '../ui/typography.js';
import Phaser from 'phaser';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../config/gameConfig.js';
import { BALANCE, createPlayerRuntime } from '../config/balance.js';
import EventBus from '../core/EventBus.js';
import { CombatEvents, RunStates, ACTIVE_STATES } from '../core/CombatEvents.js';
import createPlayer from '../entities/createPlayer.js';
import TargetingSystem from '../systems/TargetingSystem.js';
import MovementSystem from '../systems/MovementSystem.js';
import CombatSystem from '../systems/CombatSystem.js';
import SkillSystem from '../systems/SkillSystem.js';
import ArtifactSystem from '../systems/ArtifactSystem.js';
import UpgradeSystem from '../systems/UpgradeSystem.js';
import StageSystem from '../systems/StageSystem.js';
import StatusEffectSystem from '../systems/StatusEffectSystem.js';
import FlyingSwordSystem from '../systems/FlyingSwordSystem.js';
import AfterimageSystem from '../systems/AfterimageSystem.js';
import UiLayout from '../ui/uiLayout.js';
import HudSettings from '../ui/HudSettings.js';
import Hud, { createHudButton } from '../ui/Hud.js';
import UpgradePanel from '../ui/UpgradePanel.js';
import ArtifactRewardPanel from '../ui/ArtifactRewardPanel.js';
import ResultPanel from '../ui/ResultPanel.js';
import SkillBar from '../ui/SkillBar.js';
import RunStatsSystem from '../systems/RunStatsSystem.js';
import ProfessionSystem from '../systems/ProfessionSystem.js';
import PlaytestPanel from '../ui/PlaytestPanel.js';
import { collectBuildTagStats } from '../utils/buildTags.js';
import RestPanel from '../ui/RestPanel.js';
import ProfessionPanel from '../ui/ProfessionPanel.js';
import PlayerInfoPanel from '../ui/PlayerInfoPanel.js';
import PlayerHealthBar from '../ui/PlayerHealthBar.js';
import ShopSystem from '../systems/ShopSystem.js';
import ShopPanel from '../ui/ShopPanel.js';
import { onShopClosed as closeShopFlow } from '../systems/ShopFlow.js';
import EnemyBehaviorManager from '../enemies/behaviors/EnemyBehaviorManager.js';
import { GAME_VERSION_LABEL } from '../config/version.js';
import { applyCampfireSkillUpgrade } from '../systems/CampfireReward.js';
import { destroyEnemyStatusIndicators } from '../ui/EnemyStatusIndicators.js';
import GameSpeedSystem from '../systems/GameSpeedSystem.js';
import installSmoothCameraRendering from '../utils/smoothCameraRendering.js';

const combatArtUrl = new URL('../assets/cozy-combat.png', import.meta.url).href;
const pathArtUrl = new URL('../assets/blue-sky-dirt-road.png', import.meta.url).href;
const slotFrameUrl = new URL('../assets/skill-slot-frame.png', import.meta.url).href;
const relicIconsUrl = new URL('../assets/relic-icons.png', import.meta.url).href;
const relicIconsAtlasUrl = new URL('../assets/relic-icons.json', import.meta.url).href;
const skillIconsUrl = new URL('../assets/skill-icons.png', import.meta.url).href;
const skillIconsAtlasUrl = new URL('../assets/skill-icons.json', import.meta.url).href;
const propsArtUrl = new URL('../assets/roadside-props.png', import.meta.url).href;
const PATH_STRIP_WIDTH = 720;
const ROADSIDE_PERIOD = 7600;
// World x, atlas frame, display size of the transparent 160px cell.
const ROADSIDE_STOPS = [[490,0,38],[1500,2,62],[3020,1,140],[4520,3,57],[5550,4,64],[6720,5,55]];
const updateDebugStatus = (message) => window.updateGameDebugStatus?.(message);

export default class GameScene extends Phaser.Scene {
  constructor(){ super('GameScene'); this.initStage='尚未开始'; }
  init(){
    if (!this.uiTextInstalled) { installUiText(this.add); this.uiTextInstalled=true; }
  }
  preload(){
    if(!this.textures.exists('relic-icons')) this.load.atlas('relic-icons',relicIconsUrl,relicIconsAtlasUrl);
    if(!this.textures.exists('skill-icons')) this.load.atlas('skill-icons',skillIconsUrl,skillIconsAtlasUrl);
    if(!this.textures.exists('skill-frames')) this.load.spritesheet('skill-frames',new URL('../assets/skill-frames.png',import.meta.url).href,{frameWidth:144,frameHeight:162});
    if(!this.textures.exists('skill-slot-frame')) this.load.image('skill-slot-frame',slotFrameUrl);
    if(!this.textures.exists('duel-hero')) this.load.image('duel-hero',new URL('../assets/duel-hero.png',import.meta.url).href);
    if(!this.textures.exists('woodland')) this.load.image('woodland',new URL('../assets/woodland.png',import.meta.url).href);
    if(!this.textures.exists('actor-grunt')) this.load.image('actor-grunt',new URL('../assets/duel-warrior.png',import.meta.url).href);
    if(!this.textures.exists('cozy-combat')) this.load.spritesheet('cozy-combat',combatArtUrl,{frameWidth:48,frameHeight:48});
    if(!this.textures.exists('roadside-props')) this.load.spritesheet('roadside-props',propsArtUrl,{frameWidth:160,frameHeight:160});
    if(!this.textures.exists('shop-goods')) this.load.spritesheet('shop-goods',new URL('../assets/shop-goods.png',import.meta.url).href,{frameWidth:96,frameHeight:96});
    if(!this.textures.exists('vendor-cart')) this.load.image('vendor-cart',new URL('../assets/vendor-cart.png',import.meta.url).href);
    if(!this.textures.exists('cozy-path')) this.load.image('cozy-path',pathArtUrl);
  }
  clearRunUiReferences(){
    // Phaser reuses this scene instance. Skill constructors can refresh UI before
    // the new HUD exists, so never leave previous-run UI reachable here.
    for(const key of ['hud','skillBar','playerHealthBar','playerInfoPanel','upgradePanel','artifactRewardPanel','resultPanel','restPanel','professionPanel','shopPanel','playtestPanel','debugOverlay','startMenu','hudSettings','uiLayout']) this[key]=null;
  }
  create(){ try { this.clearRunUiReferences(); this.balance=BALANCE; this.queryParams=new URLSearchParams(window.location.search); this.debugMode=this.queryParams.get('debug')==='1'; this.debugTest=this.queryParams.get('test')||''; this.runState=RunStates.STARTING; this.playerData=createPlayerRuntime(); this.enemies=[]; this.killCount=0; this.restCompleted=false; this.claimingProfession=false;  this.currentTarget=null; this.pendingArtifactReward=null; this.pendingShop=null; this.delayedUpgradeUnlockAt=0; this.modalPausedAt=null; this.eventBus=new EventBus(); this.gameSpeed=new GameSpeedSystem(this); this.configureWorld(); this.configurePixelArt(); this.createScrollingBackdrop(); this.createGround(); this.player=createPlayer(this,BALANCE.player,BALANCE.groundTopY); this.physics.add.collider(this.player,this.physicsGround); this.configurePlayerCamera(); this.targeting=new TargetingSystem(this); this.movementSystem=new MovementSystem(this); this.professionSystem=new ProfessionSystem(this); this.combatSystem=new CombatSystem(this); this.skillSystem=new SkillSystem(this); this.artifactSystem=new ArtifactSystem(this); this.statusEffects=new StatusEffectSystem(this); this.flyingSwords=new FlyingSwordSystem(this); this.afterimages=new AfterimageSystem(this); this.enemyBehaviors=new EnemyBehaviorManager(this); this.runStats=new RunStatsSystem(this); this.shopSystem=new ShopSystem(this); this.upgradeSystem=new UpgradeSystem(this); this.stageSystem=new StageSystem(this); this.hud=new Hud(this); this.playerHealthBar=new PlayerHealthBar(this); this.skillBar=new SkillBar(this); this.upgradePanel=new UpgradePanel(this); this.artifactRewardPanel=new ArtifactRewardPanel(this); this.resultPanel=new ResultPanel(this); this.restPanel=new RestPanel(this); this.professionPanel=new ProfessionPanel(this); this.playerInfoPanel=new PlayerInfoPanel(this); this.shopPanel=new ShopPanel(this); if(this.debugMode){ this.playtestPanel=new PlaytestPanel(this); this.playtestPanel.button.setPosition(DESIGN_WIDTH-16,264); } this.createRestartButton(); this.createPlayerInfoButton(); this.uiLayout=new UiLayout(this); this.uiLayout.bind([...this.hud.nodes,this.restartButton,this.playerInfoButton],this.skillBar.nodes); this.hudSettings=new HudSettings(this); this.createDebugOverlay(); this.artifactSystem.load(); this.showStartMenu(); this.hud.update(); this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.cleanupRun()); updateDebugStatus(GAME_VERSION_LABEL); if(this.debugMode&&this.debugTest==='profession-flow') this.time.delayedCall(80,()=>this.runDebugProfessionFlowTest()); } catch(e){ this.showInitError(e); throw e; } }
  update(_time,delta){ const paused=this.isGameplayPaused(); const time=this.gameSpeed.advance(delta,paused); if(!paused){ this.movementSystem.update(time); this.combatSystem.update(time); this.skillSystem.update(time); this.artifactSystem.update(time); this.statusEffects.update(time); this.flyingSwords.update(time); this.afterimages.update(time); this.stageSystem.update(time); this.syncAttachedVisuals(); } else this.player?.body?.setVelocityX(0); this.recoverStaleModalPause?.(); this.hud?.update(); this.playerHealthBar?.update(); this.skillBar?.update(); this.playtestPanel?.update(); this.playerInfoPanel?.update(time); this.updateDebugOverlay(); }
  syncAttachedVisuals(){ this.afterimages?.syncAttachedVisuals?.(); this.skillSystem?.syncAttachedVisuals?.(); this.flyingSwords?.syncAttachedVisuals?.(); }
  hasBlockingModal(){ return this.hudSettings?.isOpen||!ACTIVE_STATES.has(this.runState)||this.upgradePanel?.isOpen||this.artifactRewardPanel?.isOpen||this.resultPanel?.isOpen||this.playtestPanel?.isOpen||this.restPanel?.isOpen||this.professionPanel?.isOpen||this.playerInfoPanel?.isOpen||this.shopPanel?.isOpen||!!this.upgradeSystem?.panelOpen; }
  isGameplayPaused(){ return this.hasBlockingModal(); }
  getGameplayTime(){ return this.gameSpeed?.gameplayTimeMs ?? 0; }
  getRealActivePlayTime(){ return this.gameSpeed?.realActivePlayTimeMs ?? 0; }
  getGameSpeed(){ return this.gameSpeed?.speed ?? 1; }
  cycleGameSpeed(){ const speed=this.gameSpeed?.cycle() ?? 1; this.hud?.setGameSpeed?.(speed); return speed; }
  beginGameplayPause(){ if(this.modalPausedAt!==null) return; this.modalPausedAt=this.getGameplayTime(); this.player?.body?.setVelocityX(0); this.combatSystem?.pauseKnockbacks(); this.enemyBehaviors?.pause(); this.enemies?.forEach(e=>{ if(e?.active&&e.body&&!e.isDefeated) e.body.setVelocityX(0); }); }
  canEndGameplayPause(){ return this.runState!==RunStates.STARTING&&!this.hasBlockingModal(); }
  endGameplayPause(){ if(this.modalPausedAt===null||!this.canEndGameplayPause()) return; if([RunStates.VICTORY,RunStates.DEFEAT].includes(this.runState)) return; this.modalPausedAt=null; this.combatSystem?.resumeKnockbacks(); this.enemyBehaviors?.resume(); }
  recoverStaleModalPause(){ if(this.modalPausedAt===null||![RunStates.RUNNING,RunStates.BOSS].includes(this.runState)) return; const realOpen=this.hudSettings?.isOpen||this.upgradePanel?.isOpen||this.artifactRewardPanel?.isOpen||this.resultPanel?.isOpen||this.playtestPanel?.isOpen||this.restPanel?.isOpen||this.professionPanel?.isOpen||this.playerInfoPanel?.isOpen||this.shopPanel?.isOpen; if(realOpen) return; if(this.upgradeSystem) this.upgradeSystem.panelOpen=false; this.endGameplayPause(); if(this.debugMode&&!this.flowRecoveryLogged){ this.flowRecoveryLogged=true; console.info('[FLOW_RECOVERY] cleared stale modal pause'); } }
  configureWorld(){ const width=BALANCE.stageWorldWidth||12400; this.physics.world.setBounds(0,0,width,DESIGN_HEIGHT); this.cameras.main.setBounds(0,0,width,DESIGN_HEIGHT); }
  configurePlayerCamera(){ const camera=this.cameras.main; const anchor=this.balance.camera?.playerScreenAnchorX ?? 0.5; const offsetX=DESIGN_WIDTH*(anchor-0.5); camera.startFollow(this.player,false,1,0,offsetX,0); installSmoothCameraRendering(this); }
  configurePixelArt(){
    if(this.textures.exists('shop-goods')) this.textures.get('shop-goods').setFilter(Phaser.Textures.FilterMode.LINEAR);
    if(this.textures.exists('vendor-cart')) this.textures.get('vendor-cart').setFilter(Phaser.Textures.FilterMode.NEAREST);
    if(this.textures.exists('relic-icons')) this.textures.get('relic-icons').setFilter(Phaser.Textures.FilterMode.NEAREST);
    if(this.textures.exists('skill-icons')) this.textures.get('skill-icons').setFilter(Phaser.Textures.FilterMode.LINEAR);
    if(this.textures.exists('cozy-combat')) this.textures.get('cozy-combat').setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  createScrollingBackdrop(){
    const camera=this.cameras.main;
    camera.setBackgroundColor('#41639a');
    if(!this.textures.exists('cozy-path')) return;
    this.textures.get('cozy-path').setFilter(Phaser.Textures.FilterMode.NEAREST);
    const strips=[0,1].map(i=>this.add.image(i*PATH_STRIP_WIDTH,0,'cozy-path')
      .setOrigin(0,0).setScrollFactor(0).setDisplaySize(PATH_STRIP_WIDTH,DESIGN_HEIGHT).setDepth(0));
    const prop=this.add.image(0,BALANCE.groundTopY,'roadside-props',0).setOrigin(0.5,1).setDepth(1);
    const sync=(renderCamera=camera)=>{
      const travel=renderCamera.scrollX;
      // Neighbouring stops are farther apart than the viewport plus sprite width.
      let visible=false;
      for(const [offset,frame,size] of ROADSIDE_STOPS){
        const cycle=Math.ceil((travel-size/2-offset)/ROADSIDE_PERIOD);
        const x=cycle*ROADSIDE_PERIOD+offset;
        if(x>travel+PATH_STRIP_WIDTH+size/2) continue;
        if(prop.x!==x){
          prop.x=x;
          prop.setFrame(frame).setDisplaySize(size,size);
        }
        visible=true;
        break;
      }
      prop.setVisible(visible);
      // Read the camera after it follows the player, without snapping to the pixel-art grid.
      const tile=Math.floor(travel/PATH_STRIP_WIDTH);
      const offset=travel-tile*PATH_STRIP_WIDTH;
      strips[0].x=0-offset;
      strips[1].x=PATH_STRIP_WIDTH-offset;
      const flip=(tile&1)===1;
      if(strips[0].flipX!==flip) strips[0].setFlipX(flip);
      if(strips[1].flipX===flip) strips[1].setFlipX(!flip);
    };
    const event=Phaser.Cameras.Scene2D.Events.PRE_RENDER;
    camera.on(event,sync);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>camera.off(event,sync));
    sync();
  }
  createGround(){
    const w=BALANCE.stageWorldWidth||12400;
    if(!this.textures.exists('cozy-path')) this.add.rectangle(w/2,BALANCE.groundTopY+BALANCE.groundHeight/2,w,BALANCE.groundHeight,0xa65d3b,1).setDepth(10);
    this.physicsGround=this.add.rectangle(w/2,BALANCE.groundTopY+BALANCE.groundHeight/2,w,BALANCE.groundHeight,0x000000,0);
    this.physics.add.existing(this.physicsGround,true);
  }
  createRestartButton(){ this.restartButton=createHudButton(this,'restart','重新开始',()=>this.scene.restart()); }
  createPlayerInfoButton(){ this.playerInfoButton=createHudButton(this,'player','角色',()=>this.openPlayerInfoPanel()); }
  isRewardChoiceModalOpen(){ return !!(this.upgradePanel?.isOpen||this.artifactRewardPanel?.isOpen||this.professionPanel?.isOpen); }
  hasNonRewardBlockingModal(){ return !!(this.hudSettings?.isOpen||this.resultPanel?.isOpen||this.playtestPanel?.isOpen||this.restPanel?.isOpen||this.shopPanel?.isOpen||this.campfirePanelOpen||(this.upgradeSystem?.panelOpen&&!this.upgradePanel?.isOpen)||(!ACTIVE_STATES.has(this.runState)&&!this.isRewardChoiceModalOpen())); }
  openPlayerInfoPanel(){ if(this.playerInfoPanel?.isOpen) return false; if(this.hasNonRewardBlockingModal()) return false; if(this.hasBlockingModal()&&!this.isRewardChoiceModalOpen()) return false; this.playerInfoPanel?.show(); return true; }
  showProfessionChoice(){ if(this.playerData.professionId) return false; if(this.playerInfoPanel?.isOpen){ return false; } this.beginGameplayPause(); this.professionPanel.show((id)=>this.claimProfession(id)); return true; }
  profLog(message, extra={}){ if(this.debugMode) console.info(`[PROF_FLOW] ${message}`, extra); }
  claimProfession(id){
    if(this.claimingProfession){ console.warn('[GameScene] duplicate profession claim ignored', { professionId:id, currentProfession:this.playerData.professionId }); return false; }
    if(this.playerData.professionId){ console.warn('[GameScene] profession claim ignored because profession already chosen', { professionId:id, currentProfession:this.playerData.professionId }); return false; }
    this.claimingProfession=true;
    const selected=this.professionSystem.selectProfession(id);
    if(!selected){ this.claimingProfession=false;  console.error('[GameScene] profession claim failed; reward flow remains paused for retry', { professionId:id, runState:this.runState, pendingLevelUps:this.upgradeSystem?.pending }); return false; }
    this.profLog('profession confirmed', { professionId:id });
    try { this.hud?.setStatus('职业觉醒完成'); } catch(error){ console.error('[GameScene] profession status UI refresh failed', { professionId:id, error }); }
    return true;
  }
  onProfessionPanelClosed(){ this.claimingProfession=false; this.stageSystem?.onProfessionChosen?.(); this.resumeModalFlow(); }
  showStartMenu(){
    this.runMode=null;
    this.runState=RunStates.STARTING;
    this.beginGameplayPause();
    this.startMenu?.destroy(true);
    const panel=this.add.container(0,0).setScrollFactor(0).setDepth(20000);
    this.startMenu=panel;
    // Menu-only sprites cover the combat HUD without moving the player's body.
    panel.add(this.add.image(360,750,'cozy-path').setDisplaySize(720,1280).setInteractive());
    panel.add(this.add.rectangle(360,55,720,110,0x28466c));
    panel.add(this.add.rectangle(360,1188,720,184,0x2b2a3f));
    const hero=this.player?.visual;
    if(hero?.texture?.key==='duel-hero'){
      const foot=hero.originY+this.player.height/(2*hero.displayHeight);
      panel.add(this.add.image(108,1033,'duel-hero','idle0').setOrigin(.5,foot).setScale(hero.scaleX*132/94));
    }else{
      panel.add(this.add.image(108,1033,'cozy-combat',0).setOrigin(.5,1).setDisplaySize(132,132));
    }
    panel.add(this.add.image(652,1030,'roadside-props',2).setOrigin(.5,1).setDisplaySize(78,78));
    const label=(x,y,text,size,weight='normal',color='#fff9eb')=>this.add.text(x,y,text,{
      fontSize:size+'px',fontStyle:weight,color,stroke:'#244868',strokeThickness:size<30?1:0,
    }).setOrigin(.5);
    const button=(x,y,width,text,onClick)=>{
      const parts=[];
      // Stepped corners and a flat ochre lower edge, with one continuous hit area.
      for(const [inset,dy,colour] of [[0,5,0x483126],[0,0,0x573925],[4,0,0xda963e],[8,-2,0xffda8a]]){
        const w=width-inset*2,h=80-inset*2;
        parts.push(this.add.rectangle(x,y+dy,w-20,h,colour),
          this.add.rectangle(x,y+dy,w-8,h-8,colour),this.add.rectangle(x,y+dy,w,h-20,colour));
      }
      const hit=this.add.rectangle(x,y,Math.max(width,290),80,0,0).setInteractive({useHandCursor:true});
      hit.on('pointerup',onClick);
      parts.push(hit,label(x,y,text,34,'600','#442d20'));
      panel.add(parts);
      return ()=>{hit.disableInteractive();parts.forEach(part=>part.setVisible(false));};
    };
    panel.add(label(116,76,'自动战斗肉鸽',25,'500'));
    const hideStart=button(542,1072,268,'开始游戏',()=>{
      if(this.modeChoicesShown) return;
      this.modeChoicesShown=true;
      hideStart();
      button(360,494,362,'普通游戏',()=>this.startRun('normal'));
      panel.add(label(360,570,'无开局技能，从战斗中逐步成长',23));
      button(360,674,362,'测试模式',()=>this.startRun('test'));
      panel.add(label(360,750,'开局三选一 · 全品质随机技能',23));
    });
    this.modeChoicesShown=false;
    panel.add(label(659,1250,GAME_VERSION_LABEL,17,'normal','#ccd1de'));
  }
  startRun(mode){
    if(this.runMode!==null||!['normal','test'].includes(mode)) return false;
    this.runMode=mode;
    if(mode==='normal'){ this.playerData.attack*=2; this.playerData.baseAttack*=2; this.playerData.healthRegenPerSecond=1; }
    this.startMenu?.destroy(true);
    this.startMenu=null;
    this.stageSystem.start();
    if(mode==='test') this.showStartingSkillChoice();
    else {
      this.runState=RunStates.RUNNING;
      this.hud?.setStatus('自动战斗开始');
      this.endGameplayPause();
    }
    return true;
  }
  showStartingSkillChoice(){ this.runState=RunStates.STARTING; this.beginGameplayPause(); const options=this.upgradeSystem.rollStartingOptions(); this.upgradePanel.show({ title:'', hideTitle:true, options, onConfirm:(o)=>this.claimStartingSkill(o) }); }
  claimStartingSkill(option){ this.skillSystem.addOrLevel(option.skillId,{starting:true}); this.upgradePanel.hide(); this.hud?.setStatus('自动战斗开始'); this.runState=RunStates.RUNNING; this.endGameplayPause(); }
  queueArtifactReward(enemy, meta={}){ if(this.pendingArtifactReward||[RunStates.VICTORY,RunStates.DEFEAT].includes(this.runState)) return; this.pendingArtifactReward={ enemyId:enemy.id, enemyName:enemy.name, ...meta }; }
  showArtifactReward(){ if(!this.pendingArtifactReward||[RunStates.VICTORY,RunStates.DEFEAT].includes(this.runState)||this.artifactRewardPanel?.isOpen) return; this.beginGameplayPause(); this.runState=RunStates.REWARD; const options=this.artifactSystem.rollRewardOptions(3); this.artifactRewardPanel.show({ title:'获得一个 Boss 奖励', options, onConfirm:(o)=>this.claimArtifactReward(o) }); }
  claimArtifactReward(option){ if(!this.pendingArtifactReward) return false; const reward=this.pendingArtifactReward; if(option.type==='fallback') this.artifactSystem.applyFallback(option); else if(!this.artifactSystem.add(option.artifactId)) return false; this.eventBus.emit(CombatEvents.ARTIFACT_CHOSEN,{ artifactId:option.artifactId, option }); this.pendingArtifactReward=null; this.artifactRewardPanel.hide(); if(reward.afterBoss) this.stageSystem?.beginAfterBossReward?.(reward.afterBoss); this.resumeModalFlow(); return true; }
  resumeModalFlow(){ if([RunStates.VICTORY,RunStates.DEFEAT].includes(this.runState)) return; if(this.hudSettings?.isOpen||this.resultPanel?.isOpen||this.artifactRewardPanel?.isOpen||this.upgradePanel?.isOpen||this.playtestPanel?.isOpen||this.restPanel?.isOpen||this.professionPanel?.isOpen||this.playerInfoPanel?.isOpen||this.shopPanel?.isOpen) return; if(this.pendingArtifactReward){ this.showArtifactReward(); return; } if(this.pendingShop){ const reason=this.pendingShop; this.pendingShop=null; this.shopSystem?.open(reason); return; } const activeState=this.enemies?.some(e=>e.isFinalBoss&&!e.isDefeated)?RunStates.BOSS:RunStates.RUNNING; if(this.upgradeSystem?.pending>0){ this.runState=activeState; this.upgradeSystem.panelOpen=false; this.upgradeSystem.maybeShow({force:true}); return; } this.runState=activeState; this.endGameplayPause(); }

  showSkillReward(title){ this.upgradeSystem?.requestSkillReward(title, { source:'stageSkillReward' }); }
  showAdvancedProfessionChoice(){ if(!this.playerData.professionId||this.playerData.advancedProfessionId) return false; this.beginGameplayPause(); this.runState=RunStates.REWARD; this.player?.body?.setVelocityX(0); this.professionPanel.show((id)=>this.claimAdvancedProfession(id), { advanced:true }); return true; }
  claimAdvancedProfession(id){ const ok=this.professionSystem.selectAdvancedProfession(id); if(!ok) return false; this.professionPanel.hide(); this.stageSystem?.onAdvancedProfessionChosen?.(); this.resumeModalFlow(); return true; }
  showCampfire(source='campfire'){ if(this.campfirePanelOpen) return; this.campfirePanelOpen=true; this.beginGameplayPause(); this.runState=RunStates.REST; const p=this.playerData; const before={hp:p.hp,mana:p.mana??0,stamina:p.stamina??0}; const upgraded=applyCampfireSkillUpgrade(this); p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*0.25)); p.mana=Math.min(p.maxMana??0,(p.mana??0)+Math.round((p.maxMana??0)*0.30)); p.stamina=Math.min(p.maxStamina??0,(p.stamina??0)+Math.round((p.maxStamina??0)*0.35)); this.hud?.update(); const msg=`篝火休整
${upgraded?`技能 ${this.skillSystem.getConfig(upgraded.id)?.name||upgraded.id} 升至 Lv.${upgraded.level}`:'没有可升级技能'}
生命 +${p.hp-before.hp} 法力 +${(p.mana??0)-before.mana} 体力 +${(p.stamina??0)-before.stamina}`; const panel=this.add.text(DESIGN_WIDTH/2,DESIGN_HEIGHT/2,msg,{fontFamily:'Arial',fontSize:'30px',color:'#fff',backgroundColor:'rgba(35,23,12,0.9)',padding:{left:28,right:28,top:22,bottom:22},align:'center',stroke:'#000',strokeThickness:4}).setOrigin(0.5).setScrollFactor(0).setDepth(5000).setInteractive({useHandCursor:true}); panel.on('pointerdown',()=>{ panel.destroy(); this.campfirePanelOpen=false; this.runState=RunStates.RUNNING; this.stageSystem?.onCampfireClosed(source); this.resumeModalFlow(); }); }
  showRestPoint(){ if(this.restPanel?.isOpen||this.restCompleted) return; this.beginGameplayPause(); this.runState=RunStates.REST; this.player?.body?.setVelocityX(0); this.restPanel.show(()=>this.claimRestHeal(),()=>this.claimRestSkill()); }
  finishRest(){ if(this.restCompleted) return; this.restCompleted=true; this.restPanel.hide(); this.runState=RunStates.RUNNING; this.pendingShop='second'; this.resumeModalFlow(); }
  claimRestHeal(){ const heal=Math.round(this.playerData.maxHp*0.6); const actual=this.healPlayer(heal,'rest'); this.statusEffects?.clearNegativeEffects?.(this.playerData); this.eventBus.emit(CombatEvents.REST_CHOSEN,{choice:'heal', healing:actual}); this.hud?.update(); this.finishRest(); }
  claimRestSkill(){ this.eventBus.emit(CombatEvents.REST_CHOSEN,{choice:'skill', healing:0}); this.restPanel.hide(); this.beginGameplayPause(); this.upgradePanel.show('休息点突破：高品质技能三选一', this.upgradeSystem.rollHighQualityOptions(), o=>{ this.upgradeSystem.applyFreeOption(o,{source:'otherFreeReward', rewardKind:'restSkill'}); this.eventBus.emit(CombatEvents.REST_CHOSEN,{choice:'skill', skillId:o.skillId, option:o}); this.upgradePanel.hide(); this.finishRest(); }); }

  awardGold(amount, source='enemy'){ const value=Math.max(0,Math.floor(Number(amount)||0)); if(value<=0) return 0; this.playerData.gold=(this.playerData.gold||0)+value; this.runStats?.recordGold?.(value,source); this.hud?.update(); return value; }
  healPlayer(amount, source='heal', meta={}){ const baseValue=Math.max(0,Math.floor(Number(amount)||0)); const lastStand=this.skillSystem?.passiveState?.lastStand; const isLifeSteal=source==='lifeSteal'||meta?.lifeSteal===true; if(lastStand?.active&&!isLifeSteal) return 0; if(baseValue<=0||this.playerData.hp<=0||this.playerData.hp>=this.playerData.maxHp) return 0; this.playerData.healingReceivedMultiplierBonuses??={}; const multiplier=this.runMode==='normal'&&meta.healingMultiplierApplied?1:1+Object.values(this.playerData.healingReceivedMultiplierBonuses).reduce((sum,value)=>sum+(Number(value)||0),0); let value=Math.max(0,Math.floor(baseValue*multiplier)); if(Number.isFinite(meta?.maxActualHeal)) value=Math.min(value,Math.max(0,Math.floor(meta.maxActualHeal))); if(value<=0) return 0; const before=this.playerData.hp; this.playerData.hp=Math.min(this.playerData.maxHp,this.playerData.hp+value); const actual=this.playerData.hp-before; if(actual<=0) return 0; this.eventBus.emit(CombatEvents.PLAYER_HEALED,{amount:actual,source,...meta}); this.hud?.update(); this.playerHealthBar?.update(); return actual; }
  queueShop(reason){ if(this.pendingShop||[RunStates.VICTORY,RunStates.DEFEAT].includes(this.runState)) return; if(this.shopSystem?.openedReasons?.has(reason)) return; this.pendingShop=reason; this.resumeModalFlow(); }
  onShopClosed(reason){ const r=closeShopFlow(this, reason); this.stageSystem?.onShopClosed?.(reason); return r; }
  finishRun(won){ if([RunStates.VICTORY,RunStates.DEFEAT].includes(this.runState)||this.resultPanel?.isOpen) return; this.beginGameplayPause(); this.runState=won?RunStates.VICTORY:RunStates.DEFEAT; this.player?.body?.setVelocityX(0); this.combatSystem?.reset(); this.skillSystem?.reset(); this.statusEffects?.reset(); this.flyingSwords?.reset(); this.afterimages?.reset(); this.enemyBehaviors?.destroy(); this.pendingArtifactReward=null; this.upgradeSystem?.reset(); this.shopSystem?.reset(); this.shopPanel?.hide({resume:false}); this.playerInfoPanel?.hide(); this.upgradePanel?.hide(); this.artifactRewardPanel?.hide(); this.playerHealthBar?.update(); this.eventBus.emit(CombatEvents.RUN_ENDED,{ won }); this.resultPanel.show(won,()=>this.scene.restart()); }
  floatText(x,y,text,color){ const t=this.add.text(x,y,text,{fontFamily:'Arial',fontSize:'24px',color,stroke:'#000',strokeThickness:4}).setOrigin(0.5).setDepth(2500); this.tweens.add({targets:t,y:y-42,alpha:0,duration:650,onComplete:()=>t.destroy()}); }
  createDebugOverlay(){ if(!this.debugMode) return; this.debugOverlay=this.add.text(18,318,'',{fontFamily:'monospace',fontSize:'18px',color:'#00ff66',backgroundColor:'rgba(0,0,0,0.72)',padding:{left:10,right:10,top:8,bottom:8}}).setScrollFactor(0).setDepth(2500); }
  updateDebugOverlay(){ if(!this.debugOverlay) return; const cds=[...this.skillSystem.cooldowns.entries()].map(([id,t])=>`${id}:${Math.max(0,Math.ceil((t-this.getGameplayTime())/1000))}`).join(' '); const prof=this.playerData.professionId ? this.playerData.professionId : '-'; const cfg=this.playerData.professionId ? (this.professionSystem?.currentConfig?.() || null) : null; const st=this.playerData.professionState||{}; const buildTags=collectBuildTagStats({ skills:this.playerData.skills, artifacts:this.playerData.artifacts, professionId:this.playerData.professionId }).dominantTags.join(',') || '-'; this.debugOverlay.setText([`state:${this.runState}`,`playerX:${Math.round(this.player.x)}`,`playerScreenX:${Math.round(this.player.x-(this.cameras.main?.scrollX||0))}`,`target:${this.currentTarget?.name||'-'}`,`targetFull:${this.currentTarget?this.targeting.isEnemyFullyInsideViewport(this.currentTarget):false}`,`enemies:${this.enemies.length}`,`enemyState:${this.enemies.map(e=>e.entryState||'-').join(',')||'-'}`,`recycles:${this.enemyRecycleCount||0}`,`skills:${cds||'-'}`,`profession:${prof}`,`advanced:${this.playerData.advancedProfessionId||'-'}`,`契约:${this.playerData.summonContractSkillId||'未绑定'}`,`stage:${this.stageSystem.stage.name}`,`buildTags:${buildTags}`,...(this.lastRewardBiasDebug?[`bias:${this.lastRewardBiasDebug.kind} ${this.lastRewardBiasDebug.enabled?'ON':'OFF'}`,`biasPicked:${this.lastRewardBiasDebug.picked?.join(',')||'-'}`,`biasWeights:${(this.lastRewardBiasDebug.candidates||[]).slice(0,5).map(c=>`${c.id}:${c.weight}`).join(' ')||'-'}`]:[]) ]); }
  cleanupRun(){ this.hudSettings?.destroy(); this.startMenu?.destroy(true); this.startMenu=null; this.gameSpeed?.destroy(); this.combatSystem?.clearAllKnockbacks(); this.time.removeAllEvents(); this.tweens.killAll(); this.pendingArtifactReward=null; this.claimingProfession=false;  this.modalPausedAt=null; this.enemyBehaviors?.resume(); this.upgradeSystem?.reset(); this.shopSystem?.reset(); this.artifactSystem?.cleanup(); this.statusEffects?.reset(); this.flyingSwords?.destroy(); this.afterimages?.destroy(); this.professionSystem?.destroy(); this.runStats?.destroy(); this.eventBus?.destroy(); this.shopPanel?.hide({resume:false}); this.playerInfoPanel?.hide(); this.upgradePanel?.hide(); this.artifactRewardPanel?.hide(); this.resultPanel?.hide(); this.restPanel?.hide(); this.shopPanel?.hide({resume:false}); this.professionPanel?.hide(); this.playerInfoPanel?.hide(); this.enemies?.forEach(e=>{ this.enemyBehaviors?.destroyEnemy(e); destroyEnemyStatusIndicators(e); [e.hpBarBg,e.hpBar,e.nameText,e.levelText,e].forEach(o=>o?.destroy()); }); this.enemies=[]; this.skillBar?.destroy(); this.playerHealthBar?.destroy(); this.hud?.destroy(); this.debugOverlay?.destroy(); this.playtestPanel?.destroy(); }
  showInitError(error){ this.add.text(24,220,`初始化失败：${this.initStage}
${error.name||'Error'}: ${error.message||String(error)}`,{fontFamily:'Arial',fontSize:'28px',color:'#fff',backgroundColor:'rgba(190,0,0,0.92)',padding:{left:18,right:18,top:14,bottom:14},wordWrap:{width:DESIGN_WIDTH-48}}).setOrigin(0,0).setScrollFactor(0).setDepth(10000); }
}
