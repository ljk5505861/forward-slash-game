import { GAME_VERSION_LABEL } from '../config/version.js';
import { getCultivationSnapshot } from '../skills/handlers/CultivationCoreSkill.js';

import { getProfession, getAdvancedProfession } from '../config/professions.js';

const DEPTH=2000;
const CARD_COLOR=0x29283e;
const HP_W=312, RESOURCE_W=248, CULT_W=312;
const clamp01=value=>Math.max(0,Math.min(1,value));
const formatResource=value=>{ const rounded=Math.round((Number(value)||0)*10)/10; return Number.isInteger(rounded)?String(rounded):rounded.toFixed(1); };

const BUTTONS={
  player:{x:380,width:82,depth:4250},
  speed:{x:470,width:82,depth:DEPTH+3},
  restart:{x:560,width:132,depth:DEPTH+3},
};

export function createHudButton(scene,id,label,onClick){
  const {x,width,depth}=BUTTONS[id];
  const button=scene.add.text(x,124,label,{
    fontFamily:'Arial',fontSize:'22px',fontStyle:'bold',color:'#f1f4ff',backgroundColor:'#41465d',
    align:'center',fixedWidth:width,fixedHeight:48,padding:{left:6,right:6,top:9,bottom:8}
  }).setScrollFactor(0).setDepth(depth);
  button.setInteractive?.({useHandCursor:true});
  button.on?.('pointerdown',onClick);
  return button;
}

// Text width is measured by the actual text object after updating. Keep each
// variable label in its own row/cell, including long stage or profession names.
function fitText(node,value,maxWidth){
  if(node.text===value) return;
  node.setText(value);
  node.setScale(Math.min(1,maxWidth/Math.max(1,node.width)));
}

export default class Hud {
  constructor(scene){
    this.scene=scene;
    this.stageName='';
    this.statusMessage='';
    this.nodes=[];
    const rect=(x,y,w,h,color,alpha=1,depth=DEPTH)=>{
      const node=scene.add.rectangle(x,y,w,h,color,alpha).setOrigin(0,0).setScrollFactor(0).setDepth(depth);
      this.nodes.push(node);
      return node;
    };
    const text=(x,y,value,size,color='#e9efff',originX=0,originY=0)=>{
      const node=scene.add.text(x,y,value,{fontFamily:'Arial',fontSize:`${size}px`,color,stroke:'#161827',strokeThickness:2})
        .setOrigin(originX,originY).setScrollFactor(0).setDepth(DEPTH+3);
      this.nodes.push(node);
      return node;
    };
    this.leftPanel=rect(16,16,336,168,CARD_COLOR,0.96);
    this.heart=text(28,26,'♥ 生命',22,'#ff9da5');
    this.levelText=text(340,26,'Lv.1',22,'#dbeafe',1);
    this.hpBg=rect(28,56,HP_W,32,0x421f2d,1,DEPTH+1);
    this.hpFill=rect(28,56,HP_W,32,0xe94444,1,DEPTH+2);
    this.hpText=text(184,72,'',22,'#fff7f7',0.5,0.5);
    text(28,100,'法力',19,'#b4d7ff');
    this.mpBg=rect(92,100,RESOURCE_W,24,0x182a44,1,DEPTH+1);
    this.mpFill=rect(92,100,RESOURCE_W,24,0x438bd6,1,DEPTH+2);
    this.mpText=text(216,112,'',17,'#f0f6ff',0.5,0.5);
    text(28,138,'体力',19,'#ffe1a3');
    this.stBg=rect(92,138,RESOURCE_W,24,0x403523,1,DEPTH+1);
    this.stFill=rect(92,138,RESOURCE_W,24,0xe8b74e,1,DEPTH+2);
    this.stText=text(216,150,'',17,'#fff8e0',0.5,0.5);

    this.rightPanel=rect(368,16,336,168,CARD_COLOR,0.96);
    this.gold=text(380,26,'',24,'#ffd166');
    this.version=text(692,30,GAME_VERSION_LABEL,16,'#b6bfd1',1);
    this.stage=text(380,58,'',21);
    this.professionText=text(380,88,'',18,'#b6bfd1');
    this.speedButton=createHudButton(scene,'speed','1×',()=>scene.cycleGameSpeed?.());
    this.nodes.push(this.speedButton);

    this.cultPanel=rect(16,192,336,62,CARD_COLOR,0.96);
    this.cultBg=rect(28,229,CULT_W,12,0x3f2a30,1,DEPTH+1);
    this.cultFill=rect(28,229,CULT_W,12,0xd83a1e,1,DEPTH+2);
    this.cultText=text(28,201,'',19,'#ffd166');
    this.statusPanel=rect(368,192,336,62,CARD_COLOR,0.96);
    this.statusText=text(380,201,'',18,'#dbeafe');
    this.boss=text(380,228,'',18,'#ffd1ff');
    [this.cultPanel,this.cultBg,this.cultFill,this.cultText,this.statusPanel,this.statusText,this.boss].forEach(n=>n.setVisible(false));
  }
  setGameSpeed(speed){ if(this.destroyed) return; this.speedButton?.setText(`${speed}×`); }
  setStatus(m){ this.statusMessage=m||''; }
  setStage(n){ this.stageName=n||''; }
  setBar(fill,width,current,max){ const ratio=max>0?clamp01(current/max):0; fill.setDisplaySize(Math.round(width*ratio), fill.height); }
  update(){
    if(this.destroyed) return;
    const p=this.scene.playerData;
    this.setBar(this.hpFill,HP_W,p.hp,p.maxHp);
    fitText(this.levelText,`Lv.${p.level||1}`,140);
    fitText(this.hpText,`${formatResource(p.hp)}/${formatResource(p.maxHp)}`,HP_W-16);
    this.setBar(this.mpFill,RESOURCE_W,p.mana??0,p.maxMana??0);
    fitText(this.mpText,`${formatResource(p.mana??0)}/${formatResource(p.maxMana??0)}`,RESOURCE_W-12);
    this.setBar(this.stFill,RESOURCE_W,p.stamina??0,p.maxStamina??0);
    fitText(this.stText,`${formatResource(p.stamina??0)}/${formatResource(p.maxStamina??0)}`,RESOURCE_W-12);
    const cult=getCultivationSnapshot(this.scene);
    [this.cultPanel,this.cultBg,this.cultFill,this.cultText].forEach(n=>n.setVisible(!!cult.active));
    if(cult.active){
      fitText(this.cultText,cult.isComplete?'渡劫·大道圆满':`${cult.realm}　${Math.floor(cult.progress)} / ${cult.nextThreshold}`,CULT_W);
      this.setBar(this.cultFill,CULT_W,cult.isComplete?1:cult.progress,cult.isComplete?1:cult.nextThreshold);
    }
    fitText(this.gold,`金币 ${p.gold??0}`,224);
    fitText(this.stage,this.stageName||'训练场',312);
    const prof=getProfession(p.professionId)?.name||p.professionId||'未转职';
    const advanced=getAdvancedProfession(p.advancedProfessionId)?.name||p.advancedProfessionId||'未进阶';
    fitText(this.professionText,`${prof} / ${advanced}`,312);
    const boss=this.scene.enemies.find(e=>e.isBoss&&!e.isDefeated);
    this.statusPanel.setVisible(!!(this.statusMessage||boss));
    this.statusText.setVisible(!!this.statusMessage);
    fitText(this.statusText,this.statusMessage,312);
    this.boss.setVisible(!!boss);
    fitText(this.boss,boss?`${boss.name} ${boss.hp}/${boss.maxHp}`:'',312);
  }
  destroy(){
    if(this.destroyed) return;
    this.destroyed=true;
    if(this.scene?.hud===this) this.scene.hud=null;
    this.nodes.forEach(x=>x?.destroy());
    this.nodes=[];
  }
}
