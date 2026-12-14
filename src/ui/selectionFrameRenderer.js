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

// Half-resolution sprite. The same curled shoot wraps the opposite corner
// after a half turn. Empty pixels leave the rail or the sky visible.
const FRAME_W=72, FRAME_H=81;
const SHOOT=[
  '        1',
  '       171',
  '      1571',
  '11111156421',
  ' 1766545421',
  '  145654321    11111111',
  '   123443211111455554321',
  '     11134554356543211',
  '      1456654565421',
  '     1455433454311',
  '    145421112211',
  '   1454321',
  '  1455321',
  '  1553141',
  '  1541561',
  '  1315651',
  '  1156541',
  ' 11565421',
  ' 1565431',
  '1565421',
  '155421',
  '15421',
  '14321',
  '13421',
  ' 1321',
  '  121',
  '   11',
];

function makeVineFrame(){
  const cells=Array.from({length:FRAME_H},()=>new Uint8Array(FRAME_W));
  // Wide enamel face with the bevel on the lower and right edges.
  for(let y=0;y<FRAME_H;y++){
    for(let x=0;x<FRAME_W;x++){
      const dx=Math.min(x,FRAME_W-1-x)-3;
      const dy=Math.min(y,FRAME_H-1-y)-3;
      const depth=Math.min(dx,dy,Math.floor((dx+dy-9)/1.5));
      if(depth<0||depth>=5) continue;
      const lower=dy<dx ? y>FRAME_H/2 : x>FRAME_W/2;
      cells[y][x]=depth===(lower?0:4)?2:4;
    }
  }
  SHOOT.forEach((row,y)=>{
    for(let x=0;x<row.length;x++){
      if(row[x]===' ') continue;
      cells[y][x]=cells[FRAME_H-1-y][FRAME_W-1-x]=Number(row[x]);
    }
  });
  const runs=[];
  cells.forEach((row,y)=>{
    for(let x=0;x<FRAME_W;){
      const c=row[x];
      let end=x+1;
      while(end<FRAME_W&&row[end]===c) end++;
      if(c) runs.push([x,y,end-x,c]);
      x=end;
    }
  });
  return runs;
}
const VINE_RUNS=makeVineFrame();
const mix=(a,b,t)=>[16,8,0].reduce((rgb,shift)=>rgb|(Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift),0);
export function drawPixelSkillFrame(graphics,{x,y,width,height,rarity,selected=false}){
  const quality=getRarity(rarity),color=quality.color;
  const base=quality.id==='COMMON'?0xbad4f5:quality.id==='RARE'?0x104aff:color;
  const palette=[0,mix(base,0x03153b,.85),mix(base,0x072153,.54),mix(base,0x102959,.28),base,mix(base,0xffffff,.45),mix(base,0xffffff,.85),color];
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
