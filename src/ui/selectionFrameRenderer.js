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

// The icon interior stays transparent. All geometry is aligned to a 4px grid,
// including the narrow winding vines at the upper-left and lower-right corners.
export function drawPixelSkillFrame(graphics, { x, y, width, height, rarity, selected=false }) {
  const color=getRarity(rarity).color;
  const shade=(factor)=>[16,8,0].reduce((rgb,shift)=>rgb|(Math.round(((color>>shift)&255)*factor)<<shift),0);
  const dark=shade(0.43), middle=shade(0.72);
  const cols=width/4, rows=height/4, left=x-width/2, top=y-height/2;
  const cell=(cx,cy,w=1,h=1)=>graphics.fillRect(left+cx*4,top+cy*4,w*4,h*4);
  graphics.clear();
  graphics.fillStyle(dark,1);
  cell(4,0,cols-8,2); cell(4,rows-2,cols-8,2);
  cell(0,4,2,rows-8); cell(cols-2,4,2,rows-8);
  // Closed stair-step corners. Mirror the same sequence on all four corners.
  for(const flipX of [false,true]) for(const flipY of [false,true]){
    const corner=(cx,cy,w,h)=>cell(flipX?cols-cx-w:cx,flipY?rows-cy-h:cy,w,h);
    corner(2,1,3,2); corner(1,2,2,3);
  }
  graphics.fillStyle(color,1);
  cell(4,1,cols-8,1); cell(4,rows-2,cols-8,1);
  cell(1,4,1,rows-8); cell(cols-2,4,1,rows-8);
  for(const flipX of [false,true]) for(const flipY of [false,true]){
    const corner=(cx,cy)=>cell(flipX?cols-1-cx:cx,flipY?rows-1-cy:cy);
    corner(3,2); corner(2,3); corner(2,2);
  }
  // Same-color leaves wind around two opposing corners.
  for(const reverse of [false,true]){
    const vine=(cx,cy,w=1,h=1)=>cell(reverse?cols-cx-w:cx,reverse?rows-cy-h:cy,w,h);
    graphics.fillStyle(dark,1);
    vine(7,0,3,2); vine(5,1,3,2); vine(4,2,2,3); vine(2,4,3,2);
    vine(1,5,2,3); vine(0,8,2,3);
    graphics.fillStyle(middle,1);
    vine(8,0,2,1); vine(6,1,2,1); vine(5,2,1,2); vine(3,4,2,1); vine(2,5,1,2); vine(1,8,1,2);
    graphics.fillStyle(color,1);
    vine(6,3,2,1); vine(7,4,2,1); vine(7,5,1,1); // curled inner leaf
    vine(2,7,2,1); vine(3,8,2,1); vine(3,9,1,1);
    vine(9,1,2,1); vine(10,2,1,1);
  }
  if(selected){
    graphics.fillStyle(color,1);
    cell(Math.floor(cols/2)-2,rows+1,5,1);
    cell(Math.floor(cols/2)-1,rows+2,3,1);
    cell(Math.floor(cols/2),rows+3);
  }
  return graphics;
}
