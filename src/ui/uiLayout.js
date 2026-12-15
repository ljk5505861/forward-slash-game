// Layout lives in the fixed 720 × 1280 game coordinates. The canvas itself is
// fitted inside the browser's safe area (styles.css); the two full-width groups
// can move vertically without crossing reserved combat/reward space.
export const UI_LAYOUT_KEY='forward-slash-ui-layout-v1';
export const HUD_BASE_BOTTOM=204;
export const HUD_TRAVEL=44;
export const TRAY_TOP=986;
export const TRAY_MIN_TOP=924;
export const DEFAULT_UI_LAYOUT=Object.freeze({hud:0,tray:1});
const unit=(value,fallback)=>typeof value==='number'&&Number.isFinite(value)?Math.min(1,Math.max(0,value)):fallback;
export const normalizeUiLayout=value=>({hud:unit(value?.hud,0),tray:unit(value?.tray,1)});
export function uiBounds(value){
  const p=normalizeUiLayout(value);
  const hudOffset=Math.round(p.hud*HUD_TRAVEL);
  const trayTop=TRAY_MIN_TOP+Math.round(p.tray*(TRAY_TOP-TRAY_MIN_TOP));
  return {hudOffset,hudBottom:HUD_BASE_BOTTOM+hudOffset,trayTop,trayOffset:trayTop-TRAY_TOP};
}
export function moveUiGroup(value,group,deltaY){
  const p=normalizeUiLayout(value);
  if(group==='hud') p.hud+=deltaY/HUD_TRAVEL;
  if(group==='tray') p.tray+=deltaY/(TRAY_TOP-TRAY_MIN_TOP);
  return normalizeUiLayout(p);
}
export function fitSafeViewport(width,height,{top=0,right=0,bottom=0,left=0}={}){
  const w=Math.max(1,width-left-right),h=Math.max(1,height-top-bottom);
  const scale=Math.min(w/720,h/1280);
  return {x:left+(w-720*scale)/2,y:top+(h-1280*scale)/2,width:720*scale,height:1280*scale,scale};
}
export default class UiLayout{
  constructor(scene,storage){
    this.scene=scene;
    try{this.storage=storage??globalThis.localStorage;}catch{}
    let saved;try{saved=JSON.parse(this.storage?.getItem(UI_LAYOUT_KEY)||'null');}catch{}
    this.saved=normalizeUiLayout(saved);
    this.position={...this.saved};
    this.groups={hud:[],tray:[]};
  }
  bind(hud,tray){
    this.groups={hud:hud.map(node=>({node,x:node.x,y:node.y})),tray:tray.map(node=>({node,x:node.x,y:node.y}))};
    this.apply(this.saved);
  }
  bounds(){return uiBounds(this.position);}
  apply(value){
    this.position=normalizeUiLayout(value);const b=this.bounds();
    for(const [group,dy] of [['hud',b.hudOffset],['tray',b.trayOffset]]) this.groups[group].forEach(({node,x,y})=>{
      if(node.active===false||node.destroyed)return;
      if(node.setPosition)node.setPosition(x,y+dy);else{node.x=x;node.y=y+dy;}
    });
    this.scene.skillBar?.trayBackground?.setDisplaySize?.(720,1280-b.trayTop);
    this.scene.skillBar?.update?.();
    return b;
  }
  move(group,delta){return this.apply(moveUiGroup(this.position,group,delta));}
  defaults(){return this.apply(DEFAULT_UI_LAYOUT);}
  cancel(){return this.apply(this.saved);}
  save(){this.saved=normalizeUiLayout(this.position);try{this.storage?.setItem(UI_LAYOUT_KEY,JSON.stringify(this.saved));}catch{} return this.bounds();}
}

// Keep selection content above the combatant's zone regardless of user offsets.
export function choiceLayout(position={}, {count=3,hideTitle=false,canCancel=false,skillTrio=false}={}){
  const {hudBottom,trayTop}=uiBounds(position);
  const columns=Math.min(3,Math.max(1,count)),rows=Math.max(1,Math.ceil(count/columns));
  if(skillTrio){
    const inset=64,width=152,height=170,gapX=(720-2*inset-width)/2;
    // The frame texture includes transparent margins above and below the rails.
    const firstY=hudBottom+182;
    return {columns,rows,width,height,inset,gapX,gapY:0,startX:inset+width/2,
      qualityY:firstY-height/2-4,firstY,detailTop:firstY+128,
      detailBottom:Math.min(800,trayTop-18),hudBottom,trayTop};
  }
  const three=count===3;
  const width=three?160:rows>1?112:144,height=three?180:rows>1?126:162;
  const titleY=hudBottom+17;
  const qualityY=hudBottom+(hideTitle&&!canCancel?18:47);
  const firstY=qualityY+20+height/2;
  const gapY=height+50,gapX=rows===1?236:190;
  const detailTop=three?516:firstY+(rows-1)*gapY+height/2+(rows===1?62:25);
  return {columns,rows,width,height,titleY,qualityY,firstY,gapX,gapY,startX:360-gapX*(columns-1)/2,detailTop,detailBottom:Math.min(728,trayTop-18),hudBottom,trayTop};
}
