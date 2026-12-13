import { getRarity, RARITY_UI_STYLE } from '../config/rarities.js';

export function rarityStyle(rarityId){
  const id = typeof rarityId === 'string' ? rarityId : rarityId?.id;
  return RARITY_UI_STYLE[id] || RARITY_UI_STYLE[getRarity(id)?.id] || RARITY_UI_STYLE.COMMON;
}

export function drawRarityFrame(graphics, { x, y, width, height, rarity, selected=false, alpha=0.9 } = {}){
  const s = rarityStyle(rarity);
  const left=x-width/2, right=x+width/2, top=y-height/2, bottom=y+height/2;
  const cut=18, tab=34;
  graphics.clear();
  graphics.fillStyle(0x0b1020, selected?0.24:0.14);
  graphics.beginPath();
  graphics.moveTo(left+cut, top); graphics.lineTo(right-cut, top); graphics.lineTo(right, top+cut);
  graphics.lineTo(right, bottom-cut); graphics.lineTo(right-cut, bottom); graphics.lineTo(left+cut, bottom);
  graphics.lineTo(left, bottom-cut); graphics.lineTo(left, top+cut); graphics.closePath(); graphics.fillPath();
  graphics.lineStyle(selected?7:5, s.secondaryColor, selected?0.95:0.55);
  graphics.strokePoints([{x:left+cut-5,y:top-5},{x:right-cut+5,y:top-5},{x:right+5,y:top+cut-5},{x:right+5,y:bottom-cut+5},{x:right-cut+5,y:bottom+5},{x:left+cut-5,y:bottom+5},{x:left-5,y:bottom-cut+5},{x:left-5,y:top+cut-5},{x:left+cut-5,y:top-5}], true);
  graphics.lineStyle(selected?5:4, s.mainColor, selected?1:alpha);
  graphics.strokePoints([{x:left+cut,y:top},{x:right-cut,y:top},{x:right,y:top+cut},{x:right,y:bottom-cut},{x:right-cut,y:bottom},{x:left+cut,y:bottom},{x:left,y:bottom-cut},{x:left,y:top+cut},{x:left+cut,y:top}], true);
  graphics.lineStyle(selected?4:3, 0xffffff, selected?0.5:0.2);
  graphics.lineBetween(left+24, top+12, left+tab+52, top+12);
  graphics.lineBetween(right-tab-52, bottom-12, right-24, bottom-12);
  graphics.lineStyle(selected?5:3, s.mainColor, selected?0.95:0.55);
  graphics.lineBetween(left+tab, bottom+10, left+tab+58, bottom+10);
  graphics.lineBetween(right-tab-58, top-10, right-tab, top-10);
  if(selected){
    graphics.fillStyle(s.mainColor, 0.95);
    graphics.fillTriangle(x-10, bottom+18, x+10, bottom+18, x, bottom+31);
  }
  return graphics;
}

// Original low-resolution (72 × 81) pixel frame. The four-sided material
// rail and two continuous winding plant strands share one rarity palette.
const FRAME_W=72, FRAME_H=81;
function makeVineFrame(){
  const cells=Array.from({length:FRAME_H},()=>new Uint8Array(FRAME_W));
  const put=(x,y,c,reverse=false)=>{if(reverse){x=FRAME_W-1-x;y=FRAME_H-1-y;}if(x>=0&&x<FRAME_W&&y>=0&&y<FRAME_H)cells[y][x]=c;};
  const shape=(inset,cut,c)=>{
    for(let y=inset;y<FRAME_H-inset;y++)for(let x=inset;x<FRAME_W-inset;x++){
      const dx=Math.min(x-inset,FRAME_W-inset-1-x),dy=Math.min(y-inset,FRAME_H-inset-1-y);
      if(dx+dy>=cut)put(x,y,c);
    }
  };
  // Four concentric stair-step rails, followed by a completely clear interior.
  shape(3,6,1); shape(4,5,2); shape(5,4,3); shape(6,3,4); shape(7,3,0);
  function line(points,r,c,reverse){
    for(let i=1;i<points.length;i++){
      let [x,y]=points[i-1];const [ex,ey]=points[i];const dx=Math.abs(ex-x),dy=-Math.abs(ey-y),sx=x<ex?1:-1,sy=y<ey?1:-1;let err=dx+dy;
      for(;;){
        for(let yy=-r;yy<=r;yy++)for(let xx=-r;xx<=r;xx++)if(xx*xx+yy*yy<=r*r+1)put(x+xx,y+yy,c,reverse);
        if(x===ex&&y===ey)break;const e2=2*err;if(e2>=dy){err+=dy;x+=sx;}if(e2<=dx){err+=dx;y+=sy;}
      }
    }
  }
  function leaf(points,c,reverse){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    for(let y=Math.min(...ys);y<=Math.max(...ys);y++)for(let x=Math.min(...xs);x<=Math.max(...xs);x++){
      let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [xi,yi]=points[i],[xj,yj]=points[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;}
      if(inside)put(x,y,c,reverse);
    }
    line([...points,points[0]],0,1,reverse);
  }
  for(const reverse of [false,true]){
    // The slimmer companion curves from the horizontal edge into the vertical
    // edge. The brighter strand crosses alternately over and around the rail.
    const companion=[[28,5],[25,7],[20,7],[16,4],[13,3],[9,5],[7,10],[4,13],[2,17],[3,21],[7,24],[6,28]];
    line(companion,1,1,reverse);line(companion,0,3,reverse);
    const main=[[25,3],[22,1],[18,2],[16,6],[13,8],[9,7],[5,8],[2,12],[2,16],[6,19],[8,22],[6,25],[3,28]];
    line(main,1,1,reverse);line(main,0,4,reverse);
    // Two pointed, veined leaves, not decorative dots or rectangular blocks.
    leaf([[18,5],[22,6],[25,8],[29,11],[24,12],[20,11],[17,8]],3,reverse);
    line([[18,7],[21,9],[25,10],[27,11]],0,4,reverse);
    leaf([[5,20],[9,20],[13,23],[15,29],[10,27],[7,25],[5,23]],3,reverse);
    line([[7,21],[9,23],[12,26],[14,28]],0,4,reverse);
    // Small lit turns, visible as the vine weaves across the rail.
    line([[22,1],[19,2],[17,4]],0,5,reverse);
    line([[2,12],[2,15],[4,17]],0,5,reverse);
  }
  const runs=[];for(let y=0;y<FRAME_H;y++){const row=cells[y];for(let x=0;x<FRAME_W;){const c=row[x];let end=x+1;while(end<FRAME_W&&row[end]===c)end++;if(c)runs.push([x,y,end-x,c]);x=end;}}
  return runs;
}
const VINE_RUNS=makeVineFrame();
const mix=(a,b,t)=>[16,8,0].reduce((rgb,shift)=>rgb|(Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift),0);
export function drawPixelSkillFrame(graphics,{x,y,width,height,rarity,selected=false}){
  const quality=getRarity(rarity),color=quality.color;
  const base=quality.id==='COMMON'?0xc9ddeb:quality.id==='RARE'?0x397bdc:color;
  const palette=[0,mix(base,0x10223c,.66),mix(base,0x15243a,.36),base,mix(base,0xf3fbff,.42),color];
  const left=x-width/2,top=y-height/2,sx=width/FRAME_W,sy=height/FRAME_H;
  graphics.clear();
  for(let c=1;c<palette.length;c++){
    graphics.fillStyle(palette[c],1);
    for(const [px,py,w,i] of VINE_RUNS)if(i===c)graphics.fillRect(left+px*sx,top+py*sy,w*sx,sy);
  }
  if(selected){
    graphics.fillStyle(color,1);
    graphics.fillRect(x-10,y+height/2+3,20,3);
    graphics.fillRect(x-6,y+height/2+6,12,3);
    graphics.fillRect(x-2,y+height/2+9,4,3);
  }
  return graphics;
}
