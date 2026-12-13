import { GAME_VERSION_LABEL } from '../config/version.js';
import { getCultivationSnapshot } from '../skills/handlers/CultivationCoreSkill.js';

import { getProfession, getAdvancedProfession } from '../config/professions.js';

const DEPTH=2000;
const CARD_COLOR=0x26364b;
const HP_W=276, RESOURCE_W=276, CULT_W=316;
const clamp01=value=>Math.max(0,Math.min(1,value));
const formatResource=value=>{ const rounded=Math.round((Number(value)||0)*10)/10; return Number.isInteger(rounded)?String(rounded):rounded.toFixed(1); };

const BUTTONS={
  player:{x:376,width:84,depth:4250},
  restart:{x:468,width:126,depth:DEPTH+3},
  settings:{x:602,width:88,depth:4250},
};

export function createHudButton(scene,id,label,onClick){
  const {x,width,depth}=BUTTONS[id];
  const button=scene.add.text(x,102,label,{
    fontFamily:'Arial',fontSize:'20px',fontStyle:'bold',color:'#f1f4ff',backgroundColor:'#43566e',
    align:'center',fixedWidth:width,fixedHeight:48,padding:{left:id==='settings'?27:6,right:6,top:9,bottom:8}
  }).setOrigin(0,0).setScrollFactor(0).setDepth(depth);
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
    const pictogram=(x,y,rows,palette,px,fallback,color)=>{
      const g=this.scene.add.graphics?.();
      if(!g?.fillRect){g?.destroy?.();return text(x,y,fallback,28,color);}
      g.setScrollFactor(0).setDepth(DEPTH+3);
      rows.forEach((row,j)=>[...row].forEach((c,i)=>{if(c!=='.')g.fillStyle(palette[c],1).fillRect(x+i*px,y+j*px,px,px);}));
      this.nodes.push(g);return g;
    };
    // Thin, rounded resource tracks with unboxed pictograms. The inner
    // fill is inset, so it never leaks beyond the rounded end caps.
    const bar=(x,y,w,h,back,fill)=>{
      const cap=this.scene.add.graphics?.();
      if(cap?.fillRoundedRect){
        cap.setScrollFactor(0).setDepth(DEPTH);
        cap.fillStyle(0x172236,.86).fillRoundedRect(x-4,y-4,w+8,h+8,9);
        cap.fillStyle(back,1).fillRoundedRect(x-2,y-2,w+4,h+4,7);
        this.nodes.push(cap);
      }else cap?.destroy?.();
      const bg=rect(x,y,w,h,back,1,DEPTH+1),value=rect(x,y,w,h,fill,1,DEPTH+2);
      return [bg,value];
    };
    this.heart=pictogram(17,22,['.ooo..ooo.','ohhhoohhho','ohmmmmmmho','ommmmmmmmo','.ommmmsso.','..ommmso..','...omso...','....oo....'],{o:0x572737,h:0xffb1ae,m:0xf65e65,s:0xc9364b},4,'♥','#ff626c');
    text(68,2,'生命',18,'#fff0f1');
    this.levelText=text(344,2,'Lv.1',18,'#f5f7ff',1);
    [this.hpBg,this.hpFill]=bar(68,25,HP_W,30,0x502b38,0xe84d57);
    this.hpText=text(206,40,'',20,'#fff7f7',.5,.5);
    pictogram(17,63,['...o...','..oho..','..ohmo.','.ohmmo.','ohmmmmo','ommmsso','.oosoo.'],{o:0x244e7b,h:0xd9f5ff,m:0x65bcff,s:0x3a83c9},3,'◆','#78c8ff'); text(41,70,'法力',13,'#e6f3ff');
    [this.mpBg,this.mpFill]=bar(68,66,RESOURCE_W,22,0x233c59,0x4faae9);
    this.mpText=text(206,77,'',17,'#f0f6ff',.5,.5);
    pictogram(17,98,['...ooo.','..ohho.','.ohmo..','.ommmoo','..ohmo.','..omo..','.omo...','.oo....'],{o:0x6b4b25,h:0xfff0b3,m:0xffcf65,s:0xc98831},3,'ϟ','#ffda76'); text(41,105,'体力',13,'#fff4d6');
    [this.stBg,this.stFill]=bar(68,102,RESOURCE_W,22,0x4e4228,0xe8b74e);
    this.stText=text(206,113,'',17,'#fff8e0',.5,.5);

    pictogram(376,8,['..oooo..','.ohhhmo.','ohmmmmso','ohmhhmso','ohmhhmso','ommmmsso','.omssso.','..oooo..'],{o:0x765028,h:0xffefac,m:0xffc247,s:0xc48835},3,'◉','#ffd166');
    this.gold=text(408,10,'',21,'#ffd166');
    this.version=text(690,12,GAME_VERSION_LABEL,15,'#e4edf8',1);
    this.stage=text(376,42,'',20);
    this.professionText=text(376,69,'',17,'#e4edf8');
    this.settingsButton=createHudButton(scene,'settings','设置',()=>scene.hudSettings?.show());
    this.nodes.push(this.settingsButton);
    pictogram(609,114,['..ooo..','oohhhoo','ohmmmo.','ohm.mho','.ommmho','oohhhoo','..ooo..'],{o:0x91a9bd,h:0xf1f7ff,m:0xc7d9e9},3,'⚙','#f1f7ff').setDepth(4251);

    this.cultPanel=rect(16,146,336,50,CARD_COLOR,.40);
    this.cultBg=rect(24,177,CULT_W,11,0x3f2a30,1,DEPTH+1);
    this.cultFill=rect(24,177,CULT_W,11,0xd83a1e,1,DEPTH+2);
    this.cultText=text(24,151,'',18,'#ffd166');
    this.statusPanel=rect(368,146,336,50,CARD_COLOR,.40);
    this.statusText=text(376,150,'',18,'#f3f7ff');
    this.boss=text(376,176,'',18,'#ffd1ff');
    [this.cultPanel,this.cultBg,this.cultFill,this.cultText,this.statusPanel,this.statusText,this.boss].forEach(n=>n.setVisible(false));
  }
  setGameSpeed(speed){ if(this.destroyed) return; this.scene.hudSettings?.refreshSpeed?.(speed); }
  setStatus(m){ this.statusMessage=m==='自动战斗开始'?'':m||''; }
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
    fitText(this.gold,`金币 ${p.gold??0}`,186);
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
