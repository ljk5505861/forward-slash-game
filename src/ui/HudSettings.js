import { GAME_SPEEDS } from '../systems/GameSpeedSystem.js';
import { DEFAULT_UI_LAYOUT, moveUiGroup } from './uiLayout.js';
import { makeInteractive } from './interactive.js';
const DEPTH=6100;

export default class HudSettings {
  constructor(scene){this.scene=scene;this.nodes=[];this.isOpen=false;this.editing=false;}
  show(){
    if(this.isOpen||(!this.scene.startMenu&&this.scene.hasNonRewardBlockingModal?.()))return false;
    this.isOpen=true;this.scene.skillBar?.cancelLongPress?.();this.scene.beginGameplayPause?.();this.showMenu();return true;
  }
  rect(x,y,w,h,color,alpha=1,depth=DEPTH){const n=this.scene.add.rectangle(x,y,w,h,color,alpha).setScrollFactor(0).setDepth(depth);this.nodes.push(n);return n;}
  text(x,y,value,size=26,style={}){const n=this.scene.add.text(x,y,value,{fontFamily:'Arial',fontSize:`${size}px`,color:'#f2f6ff',align:'center',...style}).setOrigin(.5).setScrollFactor(0).setDepth(DEPTH+2);this.nodes.push(n);return n;}
  button(x,y,w,h,label,fn){
    const hit=makeInteractive(this.rect(x,y,w,h,0x43566e,1,DEPTH+1).setStrokeStyle(2,0x95b1cf,.95));
    const text=this.text(x,y,label,24);
    hit.on('pointerdown',(_p,_x,_y,event)=>{event?.stopPropagation?.();fn();});
    return {hit,text};
  }
  clear(){
    if(this.moveHandler)this.scene.input?.off('pointermove',this.moveHandler);
    if(this.releaseHandler){this.scene.input?.off('pointerup',this.releaseHandler);this.scene.input?.off('gameout',this.releaseHandler);}
    this.moveHandler=null;this.releaseHandler=null;this.drag=null;
    this.nodes.forEach(n=>{n.removeAllListeners?.();n.destroy();});this.nodes=[];
  }
  showMenu(){
    this.clear();this.editing=false;
    makeInteractive(this.rect(360,640,720,1280,0x070f20,.52));
    this.rect(360,522,560,364,0x26364b,1,DEPTH+1).setStrokeStyle(3,0x9bb7d5);
    this.text(360,370,'设置',32);
    this.speedLabel=this.text(360,432,`当前倍速  ${this.scene.getGameSpeed?.()??1}×`,26);
    this.speedButtons=GAME_SPEEDS.map((speed,i)=>({speed,...this.button(190+i*170,492,150,58,`${speed}×`,()=>{const chosen=this.scene.gameSpeed?.setSpeed(speed)??speed;this.scene.hud?.setGameSpeed?.(chosen);this.refreshSpeed(chosen);})}));
    this.refreshSpeed(this.scene.getGameSpeed?.()??1);
    if(!this.scene.startMenu)this.button(360,564,410,58,'调整界面',()=>this.beginEdit());
    this.button(360,644,210,52,'返回',()=>this.close());
  }
  refreshSpeed(speed){if(!this.isOpen||this.editing)return;this.speedLabel?.setText(`当前倍速  ${speed}×`);this.speedButtons?.forEach(b=>b.hit.setStrokeStyle(b.speed===speed?4:2,b.speed===speed?0xffd166:0x95b1cf,1));}
  beginEdit(){
    if(!this.isOpen||!this.scene.uiLayout)return;
    this.scene.skillBar?.cancelLongPress?.();this.scene.skillBar?.hideDetail?.();
    this.scene.upgradePanel?.setPreviewHidden?.(true);
    this.otherPreview=new Map();
    for(const panel of [this.scene.artifactRewardPanel,this.scene.professionPanel])if(panel?.isOpen)for(const n of [...(panel.nodes||[]),...(panel.detailNodes||[])]){if(!this.otherPreview.has(n))this.otherPreview.set(n,n.visible!==false);n.setVisible?.(false);}
    this.editStart={...this.scene.uiLayout.position};this.editing=true;this.clear();
    // Transparent hit shield blocks every underlying control; the preview remains visible.
    makeInteractive(this.rect(360,640,720,1280,0x07101f,.10));
    this.hudHandle=makeInteractive(this.rect(360,102,704,204,0x457ca2,.12,DEPTH+1).setStrokeStyle(3,0xade8ff,1));
    const trayHeight=294;
    this.trayHandle=makeInteractive(this.rect(360,986+trayHeight/2,716,trayHeight,0x457ca2,.12,DEPTH+1).setStrokeStyle(3,0xade8ff,1));
    this.text(360,417,'调整界面',32);
    this.text(360,462,'上下拖动顶部 HUD 或底部六格',24);
    this.text(360,500,'边界会自动限制，避免遮挡战斗',22,{color:'#d1e7ff'});
    this.button(153,573,170,62,'保存',()=>this.finishEdit(true));
    this.button(360,573,170,62,'取消',()=>this.finishEdit(false));
    this.button(567,573,170,62,'恢复默认',()=>{this.scene.uiLayout.defaults();this.syncHandles();});
    for(const [group,handle] of [['hud',this.hudHandle],['tray',this.trayHandle]])handle.on('pointerdown',(pointer,_x,_y,event)=>{
      event?.stopPropagation?.();if(!pointer)return;
      this.drag={group,id:pointer.id,y:pointer.y,base:{...this.scene.uiLayout.position}};
    });
    this.moveHandler=pointer=>{
      const d=this.drag;if(!d||pointer.id!==d.id||!pointer.isDown)return;
      this.scene.uiLayout.apply(moveUiGroup(d.base,d.group,pointer.y-d.y));this.syncHandles();
    };
    this.releaseHandler=()=>{this.drag=null;};
    this.scene.input?.on('pointermove',this.moveHandler);
    this.scene.input?.on('pointerup',this.releaseHandler);
    this.scene.input?.on('gameout',this.releaseHandler);
    this.syncHandles();
  }
  syncHandles(){const b=this.scene.uiLayout.bounds();this.hudHandle.y=102+b.hudOffset;this.trayHandle.y=b.trayTop+147;}
  restorePreview(){this.scene.upgradePanel?.setPreviewHidden?.(false);this.otherPreview?.forEach((visible,n)=>n.setVisible?.(visible));this.otherPreview=null;}
  finishEdit(save){
    if(!this.editing)return;
    if(save)this.scene.uiLayout.save();else this.scene.uiLayout.apply(this.editStart||DEFAULT_UI_LAYOUT);
    this.restorePreview();this.scene.upgradePanel?.refreshLayout?.();
    this.showMenu();
  }
  close(){
    if(!this.isOpen)return;
    if(this.editing){this.scene.uiLayout.apply(this.editStart||DEFAULT_UI_LAYOUT);this.restorePreview();}
    this.clear();this.isOpen=false;this.editing=false;
    // The scene itself decides whether another reward/menu still owns pause.
    this.scene.endGameplayPause?.();
  }
  destroy(){this.clear();this.isOpen=false;this.editing=false;}
}
