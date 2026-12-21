import { DESIGN_WIDTH, DESIGN_HEIGHT } from '../config/gameConfig.js';
import { MAX_SKILL_SLOTS } from '../systems/SkillSystem.js';
import { SKILLS } from '../config/skills.js';
import { formatArtifactSelectionOption, formatSkillSelectionOption, resolveSelectionMode, SELECTION_ICON_STYLE, SelectionState } from './selectionFormatters.js';
import { drawRarityFrame, addSkillFrame, drawSkillMarker, rarityStyle } from './selectionFrameRenderer.js';
import { addSkillIcon } from './skillIcons.js';
import { getRarity } from '../config/rarities.js';
import { choiceLayout, uiBounds } from './uiLayout.js';
import { centeredHitArea, makeInteractive } from './interactive.js';

const WHITE='#f2f6ff',MUTED='#cbd6ee';
const DEPTH=3000, INFO_DEPTH=5300;
const shortLine=(value='',max=54)=>{const line=String(value).split(/[。；\n]/)[0].trim();if(line.length<=max)return line;const comma=line.lastIndexOf('，',max);return line.slice(0,comma>max/2?comma:max)+'…';};

export default class UpgradePanel{
  constructor(scene){ this.scene=scene; this.nodes=[]; this.cards=[]; this.detailNodes=[]; this.state=new SelectionState(); this.isOpen=false; this.detailTop=500; this.detailBottom=742; this.infoOpen=false; this.replacement=false; }
  show(titleOrConfig,optionsArg,onPickArg){
    const config=typeof titleOrConfig==='object'?titleOrConfig:{title:titleOrConfig,options:optionsArg,onConfirm:onPickArg};
    this.hide(); this.lastConfig=config; this.isOpen=true; this.state.open(); this.options=config.options||[]; this.mode=resolveSelectionMode(this.options,config.mode); this.onConfirm=config.onConfirm; this.onCancel=config.onCancel; this.skillLayout=this.mode==='card'; this.formatted=this.options.map(option=>this.mode==='icon'?formatArtifactSelectionOption(option):formatSkillSelectionOption(option,this.scene.playerData,this.scene.runMode));
    this.skillTrio=this.skillLayout&&!this.onCancel&&this.options.length===3&&
      this.formatted.every(o=>o.kind==='skill'&&['startingSkill','newSkill','skillLevel'].includes(o.type));
    this.layout=choiceLayout(this.scene.uiLayout?.position,{count:this.formatted.length,skillTrio:this.skillTrio,hideTitle:config.hideTitle,canCancel:!!this.onCancel});
    const bg=this.scene.add.rectangle(DESIGN_WIDTH/2,DESIGN_HEIGHT/2,DESIGN_WIDTH,DESIGN_HEIGHT,0x07101f,this.skillLayout?0:0.18).setScrollFactor(0).setDepth(DEPTH);
    if(this.skillLayout) makeInteractive(bg);
    const label=this.skillLayout||config.hideTitle?null:this.scene.add.text(DESIGN_WIDTH/2,120,config.title||'选择奖励',{fontFamily:'Arial',fontSize:'36px',color:'#fff',stroke:'#000',strokeThickness:4}).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH+1);
    this.nodes.push(bg); if(label){label.setScale?.(Math.min(1,650/Math.max(1,label.width)));this.nodes.push(label);}
    if(config.onCancel) this.createCancelButton(config.cancelText||'取消 / 返回');
    if(this.skillTrio && config.onRefresh){
      const refresh=this.makeText(DESIGN_WIDTH/2,this.layout.hudBottom+36,'刷新',{
        fontSize:'26px',color:'#fff4ce',backgroundColor:'#26374b',padding:{x:40,y:14}
      },[0.5,0.5]);
      makeInteractive(refresh).on('pointerdown',()=>{
        if(!this.infoOpen && !this.scene.hudSettings?.isOpen) config.onRefresh();
      });
    }
    this.createIconOptions();
    this.createDetails(null); this.createDebug();
  }
  makeText(x,y,text,style={},origin=[0,0]){ const node=this.scene.add.text(x,y,text,{fontFamily:'Arial',fontSize:'22px',color:WHITE,wordWrap:{width:540,useAdvancedWrap:true},...style}).setOrigin(...origin).setScrollFactor(0).setDepth(DEPTH+2); this.nodes.push(node); return node; }
  createCancelButton(text){ const cancel=makeInteractive(this.scene.add.text(this.skillLayout?610:DESIGN_WIDTH/2,this.skillLayout?this.layout.titleY:190,text,{fontFamily:'Arial',fontSize:'19px',color:'#fff',backgroundColor:'#4a2d38',padding:{left:12,right:12,top:9,bottom:9}}).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH+2)).on('pointerdown',()=>{ this.hide(); this.onCancel?.(); }); this.nodes.push(cancel); return cancel; }
  createIcon(x,y,formatted,index,size=92){ const style=rarityStyle(formatted.rarityId); const color=formatted.iconColor||SELECTION_ICON_STYLE.colors[index%SELECTION_ICON_STYLE.colors.length]; const graphic=this.scene.add.circle(x,y,size/2,color,0.9).setStrokeStyle(5,style.mainColor,0.9).setScrollFactor(0).setDepth(DEPTH+2); const text=this.scene.add.text(x,y,formatted.iconText||'?',{fontFamily:'Arial',fontSize:'36px',color:'#10172a',fontStyle:'bold'}).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH+3); this.nodes.push(graphic,text); return [graphic,text]; }
  wire(nodes,index,rootHitArea=null){ nodes.forEach(node=>{ makeInteractive(node,node===nodes[0]?rootHitArea:null).on('pointerdown',()=>this.select(index)); }); }
  createCardOptions(){ this.createIconOptions(); }
  createIconOptions(){
    const count=this.formatted.length;
    const columns=Math.min(3,Math.max(1,count)),rows=Math.max(1,Math.ceil(count/columns));
    const l=this.layout, gapX=this.skillLayout?l.gapX:190,gapY=this.skillLayout?l.gapY:178;
    const startX=this.skillLayout?l.startX:DESIGN_WIDTH/2-gapX*(columns-1)/2;
    const width=this.skillLayout?l.width:148,height=this.skillLayout?l.height:148;
    const startY=this.skillLayout?l.firstY:rows>1?254:294;
    this.detailTop=this.skillLayout?l.detailTop:rows>1?650:500;
    this.detailBottom=this.skillLayout?l.detailBottom:742;
    this.formatted.forEach((formatted,index)=>{
      const column=index%columns,row=Math.floor(index/columns),x=startX+column*gapX,y=startY+row*gapY;
      const skillArt=this.skillLayout&&formatted.kind==='skill'&&formatted.skillId;
      const frame=this.scene.add.graphics().setScrollFactor(0).setDepth(DEPTH+1);
      const redraw=skillArt?drawSkillMarker:drawRarityFrame;
      redraw(frame,{x,y,width,height,rarity:formatted.rarityId,selected:false});
      let group;
      if(skillArt){
        const rarity=getRarity(formatted.rarityId);
        const icon=addSkillIcon(this.scene,x,y,formatted.skillId,this.skillTrio?90:rows>1?80:96).setScrollFactor(0).setDepth(DEPTH+2);
        const quality=this.scene.add.text(x,l.qualityY+row*gapY,rarity.name,{fontFamily:'Arial',fontSize:this.skillTrio?'18px':'20px',fontStyle:'bold',color:rarity.uiColor,stroke:'#172333',strokeThickness:4})
          .setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH+3);
        if(this.skillTrio)quality.setVisible(false);
        const border=addSkillFrame(this.scene,x,y,width,height,rarity.id).setScrollFactor(0).setDepth(DEPTH+1);
        group=[frame,icon,quality,border];
        this.nodes.push(icon,quality,border);
      }else group=[frame,...this.createIcon(x,y-8,formatted,index,92)];
      this.nodes.push(frame);
      this.cards[index]={root:frame,nodes:group,x,y,width,height,rarityId:formatted.rarityId,skillArt,redraw};
      this.wire(group,index,centeredHitArea(x,y,Math.max(148,width),Math.max(148,height)));
    });
  }
  select(index,restoring=false){
    if(!this.state.isOpen||this.state.confirmed||this.infoOpen||(!restoring&&this.scene.hudSettings?.isOpen)) return;
    if(this.state.selectedIndex===index){
      this.state.confirmed=true;
      const option=this.state.selectedOption;
      this.cards.forEach(card=>card.nodes.forEach(node=>node.disableInteractive?.()));
      this.hide();
      const result=this.onConfirm?.(option);
      if(result===false && !this.isOpen){ this.show(this.lastConfig); this.select(index); }
      return;
    }
    if(!this.state.select(index,this.options[index])) return;
    this.qualityTween?.remove();
    this.qualityTween=null;
    this.cards.forEach((card,i)=>{
      const selected=i===index;
      card.redraw(card.root,{x:card.x,y:card.y,width:card.width,height:card.height,rarity:card.rarityId,selected,skillTrio:this.skillTrio,alpha:selected?1:0.55});
      if(this.skillTrio){
        const [,icon,quality,border]=card.nodes;
        icon.setAlpha(selected?1:0.45);
        border.setAlpha(selected?1:0.45);
        quality.setVisible(selected);
        quality.y=this.layout.qualityY;
        if(selected)this.qualityTween=this.scene.tweens.add({
          targets:quality,y:quality.y-6,duration:650,ease:'Sine.InOut',yoyo:true,repeat:-1
        });
      }else if(!card.skillArt)card.nodes.forEach(node=>node.setAlpha?.(selected?1:0.52));
      if(!card.skillArt) card.nodes.forEach(node=>{ if(node!==card.root) this.scene.tweens.add({targets:node,scale:selected?1.08:1,duration:140}); });
    });
    if(this.skillTrio||!this.skillLayout||this.cards.length>3)this.createDetails(this.formatted[index]);
    this.updateDebug();
  }
  clearDetails(){
    if(this.detailMove) this.scene.input?.off('pointermove',this.detailMove);
    if(this.detailRelease){ this.scene.input?.off('pointerup',this.detailRelease); this.scene.input?.off('gameout',this.detailRelease); }
    if(this.detailShutdown) this.scene.events?.off('shutdown',this.detailShutdown);
    this.detailMove=null; this.detailRelease=null; this.detailShutdown=null; this.detailDrag=null; this.infoOpen=false;
    this.detailNodes.forEach(node=>{node.removeAllListeners?.();node.destroy();});
    this.detailNodes=[];
    this.detailMask?.destroy();this.detailMask=null;this.detailClip?.destroy();this.detailClip=null;
  }
  detailText(x,y,value,style={},depth=DEPTH+3){
    const n=this.scene.add.text(x,y,value,{fontFamily:'Arial',fontSize:'22px',color:WHITE,stroke:'#172333',strokeThickness:3,
      align:'left',lineSpacing:5,wordWrap:{width:624,useAdvancedWrap:true},...(this.skillTrio&&depth===DEPTH+3?{resolution:2,strokeThickness:0,color:'#ffffff'}:{}),...style}).setOrigin(0,0).setScrollFactor(0).setDepth(depth);
    this.detailNodes.push(n);return n;
  }
  detailRect(x,y,w,h,c,a,depth){
    const n=this.scene.add.rectangle(x,y,w,h,c,a).setScrollFactor(0).setDepth(depth);this.detailNodes.push(n);return n;
  }
  watchDetailShutdown(){this.detailShutdown=()=>this.clearDetails();this.scene.events?.once('shutdown',this.detailShutdown);}
  scrollDetail(moving,top,bottom,depth){
    if(!moving.length||bottom<=top)return;
    const end=moving.at(-1).y+moving.at(-1).node.height,maxScroll=Math.max(0,end-bottom);
    this.detailClip=this.scene.make?.graphics({x:0,y:0,add:false});
    if(this.detailClip){
      this.detailClip.setScrollFactor(0);
      this.detailClip.fillStyle(0xffffff).fillRect(24,top,672,bottom-top);
      this.detailMask=this.detailClip.createGeometryMask();
      moving.forEach(({node})=>node.setMask(this.detailMask));
    }
    if(!maxScroll)return;
    this.detailText(588,bottom+1,'滑动 ↕',{fontSize:'14px',color:WHITE,wordWrap:{width:98}},depth);
    // The scroll catcher is restricted to this body, never the card or !.
    const hit=makeInteractive(this.detailRect(360,(top+bottom)/2,672,bottom-top,0x142238,.001,depth+1));
    let offset=0;
    const scrollTo=value=>{offset=Math.max(0,Math.min(maxScroll,value));moving.forEach(({node,y})=>{node.y=y-offset;});};
    hit.on('pointerdown',(p,_x,_y,event)=>{event?.stopPropagation?.();if(p)this.detailDrag={id:p.id,y:p.y,offset};});
    hit.on('wheel',(_pointer,_dx,dy)=>scrollTo(offset+dy));
    this.detailMove=pointer=>{if(this.detailDrag?.id===pointer.id&&pointer.isDown)scrollTo(this.detailDrag.offset+this.detailDrag.y-pointer.y);};
    this.detailRelease=()=>{this.detailDrag=null;};
    this.scene.input?.on('pointermove',this.detailMove);this.scene.input?.on('pointerup',this.detailRelease);this.scene.input?.on('gameout',this.detailRelease);
  }
  createDetails(formatted){
    this.clearDetails();this.watchDetailShutdown();
    const top=this.detailTop,bottom=this.detailBottom||742;
    if(this.skillTrio&&!formatted)return;
    if(this.skillLayout&&!this.skillTrio){
      const three=this.cards.length===3, singleRow=this.cards.length<=3;
      const options=singleRow?this.formatted:formatted?[formatted]:[];
      options.forEach((f,i)=>{
        const x=singleRow?this.cards[i].x:360;
        const width=three?218:singleRow?210:620;
        const title=this.detailText(x,top,f.title,{fontStyle:'bold',fontSize:three?'27px':'25px',align:'center',wordWrap:{width,useAdvancedWrap:true}}).setOrigin(.5,0);
        const change=f.type==='skillLevel'&&f.preview?.changes?.[0];
        const effect=change?f.levelText+'  '+change:f.choiceSummary||f.preview?.description||f.purposeLines?.[0]||f.detailLines?.[1];
        const y=top+(three?46:title.height+9);
        const line=shortLine(effect,singleRow?32:48);
        // Balance the Chinese summary within its column without changing the text or its anchor.
        let wrapWidth=width;
        if(three&&!change&&line.length>8){
          let chars=Math.ceil(line.length/Math.ceil(line.length/8));
          if(line[chars]==='，'&&chars<9)chars++;
          wrapWidth=chars*24+2;
        }
        const summary=this.detailText(x,y,line,{fontSize:three?'24px':'22px',strokeThickness:2,lineSpacing:3,align:'center',wordWrap:{width:wrapWidth,useAdvancedWrap:true}}).setOrigin(.5,0);
        if(summary.height>bottom-y)summary.setScale?.(Math.max(0,bottom-y)/summary.height);
      });
      return;
    }
    const inset=this.skillTrio?this.layout.inset:44;
    const width=this.skillTrio?DESIGN_WIDTH-2*inset:624;
    const title=this.detailText(inset,top,formatted?.title||'点击选项查看技能',{
      fontSize:formatted?(this.skillTrio?'30px':'28px'):'22px',fontStyle:'bold',color:this.skillTrio?'#ffffff':WHITE,wordWrap:{width:540,useAdvancedWrap:true}});
    if(!formatted)return;
    const info=this.skillTrio
      ?makeInteractive(this.detailRect(DESIGN_WIDTH-inset-22,top+18,64,48,0,0,DEPTH+4))
      :makeInteractive(this.detailRect(643,top+18,64,48,0x324b64,.96,DEPTH+4).setStrokeStyle(2,0xb6d5ed,1));
    const bang=this.skillTrio
      ?this.detailText(DESIGN_WIDTH-inset,top+18,'!',{fontSize:'24px',fontStyle:'bold'},DEPTH+5).setOrigin(1,0.5)
      :this.detailText(635,top+1,'!',{fontSize:'30px',fontStyle:'bold',wordWrap:{width:24}},DEPTH+5);
    makeInteractive(bang);
    const open=(_p,_x,_y,event)=>{event?.stopPropagation?.();this.showInfo(formatted);};
    info.on('pointerdown',open);bang.on('pointerdown',open);
    const bodyTop=top+Math.max(title.height,40)+7;
    const moving=[];let y=bodyTop;
    const append=(value,style={},gap=6)=>{
      if(!value)return;
      const node=this.detailText(inset,y,value,{wordWrap:{width,useAdvancedWrap:true},...style});
      moving.push({node,y});
      y+=node.height+gap;
    };
    const preview=formatted.preview;
    if(preview){
      const description=preview.description||preview.effect;
      append(this.skillTrio?formatted.choiceEffect:shortLine(description,60),{fontStyle:'bold',fontSize:this.skillTrio?'25px':'23px'},this.skillTrio?20:6);
      if(!this.skillTrio&&formatted.type==='skillLevel'){
        const changes=preview.changes.slice(0,3);
        append(`Lv.${formatted.currentLevel} → Lv.${preview.level}${changes.length?'  '+changes.join(' · '):''}`,{color:'#fff1aa'});
      }else if(formatted.type==='myriadCopySkill')append(`复制 Lv.${preview.level}`);
      for(const row of formatted.milestoneRows||[]){
        const text=`Lv.${row.level}  ${this.skillTrio?row.text:shortLine(row.text,32)}`;
        if(this.skillTrio){
          append(text,{color:row.activatesNow?'#ffffff':'#143452',fontSize:'22px',fontStyle:row.activatesNow?'bold':'normal'},13);
        }else{
          append(text+(row.activatesNow?'（本次激活）':''),{color:row.activatesNow?'#ffd166':WHITE,fontSize:'20px'});
        }
      }
    }else append((formatted.detailLines||[]).slice(1).join('\n'));
    this.layoutDetail(moving,bodyTop,this.skillTrio?bottom:bottom-21,DEPTH+3);
  }
  layoutDetail(lines,top,bottom,depth){
    if(!this.skillTrio)return this.scrollDetail(lines,top,bottom,depth);
    if(!lines.length)return;
    const last=lines.at(-1);
    const available=bottom-top;
    if(last.y+last.node.height-top<=available)return;
    // Reflow long descriptions across the full width before reducing their size.
    const width=DESIGN_WIDTH-2*lines[0].node.x-4;
    let scale=1,height;
    do{
      height=0;
      for(const line of lines){
        line.node.setWordWrapWidth(Math.floor(width/scale),true);
        line.y=height;
        height+=line.node.height+7;
      }
      height-=7;
      if(height*scale<=available)break;
      scale-=0.05;
    }while(scale>0.6);
    scale=Math.min(scale,available/height);
    for(const {node,y} of lines){
      node.y=top+y*scale;
      node.setScale(scale);
    }
  }
  showInfo(formatted,restoring=false){
    if(!formatted||this.infoOpen||(!restoring&&this.scene.hudSettings?.isOpen))return;
    this.clearDetails();this.infoOpen=true;this.watchDetailShutdown();
    const bounds=uiBounds(this.scene.uiLayout?.position),top=bounds.hudBottom+12,bottom=Math.min(900,bounds.trayTop-16);
    makeInteractive(this.detailRect(360,640,720,1280,0x050c17,.52,INFO_DEPTH));
    this.detailRect(360,(top+bottom)/2,678,bottom-top,0x26364b,1,INFO_DEPTH+1).setStrokeStyle(3,0x8baacc,1);
    const title=this.detailText(42,top+16,formatted.title,{fontSize:'29px',fontStyle:'bold',wordWrap:{width:530,useAdvancedWrap:true}},INFO_DEPTH+3);
    const close=makeInteractive(this.detailRect(643,top+34,62,54,0x50657f,1,INFO_DEPTH+4));
    const cross=makeInteractive(this.detailText(631,top+15,'×',{fontSize:'32px',wordWrap:{width:30}},INFO_DEPTH+5));
    const finish=(_p,_x,_y,event)=>{event?.stopPropagation?.();this.createDetails(formatted);};
    close.on('pointerdown',finish);cross.on('pointerdown',finish);
    let y=top+Math.max(title.height+28,72),bodyTop=y;const moving=[];
    const append=(value,style={})=>{if(!value)return;const node=this.detailText(42,y,value,{wordWrap:{width:632,useAdvancedWrap:true},...style},INFO_DEPTH+3);moving.push({node,y});y+=node.height+9;};
    const p=formatted.preview;
    if(p){
      append(`Lv.${p.level} / ${p.maxLevel}`,{color:'#ffd166',fontStyle:'bold'});
      append(p.description);
      if(p.effect!==p.description)append(p.effect);
      if(p.passive)append('持续生效');
      if(p.parameters.length)append(p.parameters.join('\n'),{fontSize:'21px'});
      if(formatted.type==='skillLevel'&&p.changes.length)append('本次变化\n'+p.changes.join('\n'),{color:'#ffd166'});
      for(const row of formatted.milestoneRows||[])append(`Lv.${row.level}  ${row.text}${row.activatesNow?'（本次激活）':row.active?'（已激活）':''}`,{color:row.activatesNow?'#ffd166':'#f2f6ff'});
    }else append((formatted.detailLines||[]).slice(1).join('\n'));
    this.layoutDetail(moving,bodyTop,bottom-20,INFO_DEPTH+3);
  }
  setPreviewHidden(hidden){
    if(!this.isOpen)return;
    if(hidden){this.previewVisibility=new Map([...this.nodes,...this.detailNodes].map(n=>[n,n.visible!==false]));this.previewVisibility.forEach((_v,n)=>n.setVisible?.(false));}
    else {this.previewVisibility?.forEach((v,n)=>n.setVisible?.(v));this.previewVisibility=null;}
  }
  refreshLayout(){
    if(!this.isOpen)return;
    if(this.replacement){const {option,onReplace,onCancel}=this.replacementConfig;this.showReplacement(option,onReplace,onCancel);return;}
    if(!this.state.isOpen)return;
    const config=this.lastConfig,index=this.state.selectedIndex,info=this.infoOpen;
    this.show(config);if(index>=0){this.select(index,true);if(info)this.showInfo(this.formatted[index],true);}
  }
  createDebug(){ if(!this.scene.debugMode) return; this.debugText=this.makeText(28,1220,'',{fontSize:'14px',color:'#ffd166',wordWrap:{width:400}}); this.updateDebug(); }
  updateDebug(){ if(this.debugText) this.debugText.setText(`mode=${this.mode} index=${this.state.selectedIndex} id=${this.state.selectedOption?.skillId||this.state.selectedOption?.artifactId||this.state.selectedOption?.id||'-'} locked=${this.state.confirmed}`); }
  showReplacement(option,onReplace,onCancel){
    this.hide(); this.isOpen=true; this.replacement=true; this.replacementConfig={option,onReplace,onCancel}; this.onReplace=onReplace; this.onCancel=onCancel;
    const top=uiBounds(this.scene.uiLayout?.position).hudBottom;
    const bg=this.scene.add.rectangle(DESIGN_WIDTH/2,DESIGN_HEIGHT/2,DESIGN_WIDTH,DESIGN_HEIGHT,0x07101f,0.28).setScrollFactor(0).setDepth(DEPTH);
    const title=this.scene.add.text(DESIGN_WIDTH/2,top+25,'点击选择交换一个技能',{fontFamily:'Arial',fontSize:'36px',color:'#fff',stroke:'#000',strokeThickness:5}).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH+1);
    const hint=this.scene.add.text(DESIGN_WIDTH/2,top+63,'新技能不会立即替换；可取消返回三选一界面',{fontFamily:'Arial',fontSize:'22px',color:'#cbd6ee',stroke:'#000',strokeThickness:3}).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH+1);
    const cancel=makeInteractive(this.scene.add.text(DESIGN_WIDTH/2,top+105,'取消 / 返回',{fontFamily:'Arial',fontSize:'26px',color:'#fff',backgroundColor:'#4a2d38',padding:{left:18,right:18,top:10,bottom:10}}).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH+2)).on('pointerdown',()=>this.onCancel?.());
    this.nodes.push(bg,title,hint,cancel);
    (this.scene.playerData.skills||[]).slice(0,MAX_SKILL_SLOTS).forEach((skillData,index)=>{ const config=SKILLS[skillData.id]||{}; const x=140+(index%3)*220,y=top+220+Math.floor(index/3)*145; const box=makeInteractive(this.scene.add.rectangle(x,y,142,128,0x263f70,0.96).setStrokeStyle(5,0xffd166,1).setScrollFactor(0).setDepth(DEPTH+2)).on('pointerdown',()=>{if(!this.scene.hudSettings?.isOpen)this.onReplace?.(index);}); const text=this.scene.add.text(x,y,`${config.name||skillData.id}\nLv.${skillData.level}`,{fontFamily:'Arial',fontSize:'20px',color:'#fff',align:'center',stroke:'#000',strokeThickness:3,wordWrap:{width:124}}).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH+3); this.nodes.push(box,text); });
  }
  hide(){ this.qualityTween?.remove();this.qualityTween=null;this.clearDetails(); this.nodes.forEach(node=>{ node.removeAllListeners?.(); node.destroy(); }); this.nodes=[]; this.cards=[]; this.detailNodes=[]; this.state.close(); this.isOpen=false; this.replacement=false; this.replacementConfig=null; this.detailTop=500; this.detailBottom=742; this.debugText=null; this.previewVisibility=null; }
}
