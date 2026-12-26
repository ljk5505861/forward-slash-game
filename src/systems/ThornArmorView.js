const near=[[-11,-6,208,17],[-12,1,186,19],[-12,7,161,17],[-9,12,137,12],[11,10,36,13],[12,3,4,16],[12,-2,-20,15]];
const row=[[-9,-25,227,21],[-10,-18,212,25],[-11,-12,200,28],[-11,-6,190,25],[-12,1,178,29],[-12,7,163,25],[-11,12,147,24],[-9,15,129,17],[9,13,45,19],[11,8,27,22],[13,3,10,25],[14,-4,-9,23],[14,-10,-27,20]];
const dense=[...near,[-6,2,222,14],[-4,8,163,13],[4,11,64,11]];
const colors=high=>high?[0x260d1d,0x50132a,0x97233b,0xe54c4a,0xff9973,0xffe0a3]:[0x101c31,0x273954,0x5c7390,0x9cb5cc,0xd4efff,0xffffff];

export function createThornArmorView(s){
 const fx=s.add.graphics().setDepth(25);
 let flash, high, ink, shade, mid, light, edge, hot;
 function play(center,hits,level){
   high=level===9;
   [ink,shade,mid,light,edge,hot]=colors(high);
   flash={center,hits,level,start:s.getGameplayTime()};
 }
 const back=s.add.graphics().setDepth(20.9),front=s.add.graphics().setDepth(21.6);
 function quill(g,x,y,angle,length,w){
  const a=angle*Math.PI/180, c=Math.cos(a), d=Math.sin(a);
  const dx=c*length, dy=d*length, nx=-d*w, ny=c*w;
  function face(color,l1,r1,l2,r2,l3,r3){
    g.fillStyle(color).fillTriangle(
      x+dx*l1+nx*r1,y+dy*l1+ny*r1,
      x+dx*l2+nx*r2,y+dy*l2+ny*r2,
      x+dx*l3+nx*r3,y+dy*l3+ny*r3);
  }
  face(ink,-.12,0,.12,-1,.12,1);
  face(ink,.12,-1,1.05,0,.12,1);
  face(mid,0,0,.15,-.77,.15,.77);
  face(mid,.15,-.77,.94,0,.15,.77);
  const dir=c>0?-1:1;
  face(light,.09,0,.15,.73*dir,.93,0);
  face(edge,.23,.61*dir,.94,0,.42,.28*dir);
  face(shade,0,0,.17,-.68*dir,.55,0);
  face(hot,.67,.19*dir,.95,0,.64,0);
 }
 function drawSpines(u){
  const v=s.player.visual;
  const t=Math.min(1,u/.14),rise=.46+.54*(1-(1-t)**3)+.09*Math.sin(Math.PI*t);
  const fall=Math.min(1,(1-u)/.39),r=rise*fall*(high?1.16:1);
  for(const g of [back,front])g.setPosition(v.x,v.y).setScale(s.player.scaleX,s.player.scaleY).setAlpha(Math.min(1,fall*1.7));
  for(const [a,b,deg,len] of row)quill(back,a,b,deg,len*r,5.3*rise);

  for(const [a,b,deg,len] of (high?dense:near))quill(front,a,b,deg,len*r,4.1*rise);
 }
 function star(a,b,r,k){
  fx.fillStyle(hot,k).fillTriangle(a-1.65,b,a,b-r,a+1.65,b).fillTriangle(a-1.65,b,a,b+r,a+1.65,b).fillTriangle(a-r*.7,b,a,b-1.8,a+r*.7,b).fillTriangle(a-r*.7,b,a,b+1.8,a+r*.7,b)
 }
 function draw(){
  if(!flash || (s.isGameplayPaused() && s.playerData.hp>0)) return;
  const {start,center,hits,level}=flash;
  const u=(s.getGameplayTime()-start)/420;
  front.clear(); back.clear(); fx.clear();
  if(u>=1 || !s.player.visual?.visible || s.playerData.hp<=0){
    flash=undefined;
    return;
  }
  drawSpines(u);
  if(u<.44){
   for(const [i,hit] of hits.entries()){
     const point=hit.target.active && !hit.target.isDefeated ? hit.target : hit;
     star(point.x,point.y-4,i===0?11:8,1-u/.44);
   }
   star(s.player.x+15,s.player.y+2,8,1-u/.44);
  }
  const x=center.x,y=center.y-4;
  if(level>=6&&u<.72){
    const t=u/.72;
    for(let i=0;i<10;i++){
     const a=i*Math.PI/5-.28,c=Math.cos(a),d=Math.sin(a);
     const end=Math.min(14+(i%2?75:98)*(1-(1-t)**3),d>0?(s.player.y+37-y)/d:120),st=Math.max(3,end-(1-t)*28),w=4*(1-t);
     const px=x+c*st,py=y+d*st,ex=x+end*c,ey=y+end*d;
     fx.fillStyle(ink,1-t*t).fillTriangle(px-d*w,py+c*w,px+d*w,py-c*w,ex,ey);
     fx.fillStyle(light,1-t*t).fillTriangle(px-d*w*.65,py+c*w*.65,px+d*w*.65,py-c*w*.65,ex,ey);
     fx.fillStyle(edge,1-t*t).fillTriangle(px-d*w*.65,py+c*w*.65,px,py,ex,ey)
    }
  }
  if(high)for(let i=0;i<8;i++){
    const a=i*2.4,r=10+(25+i%3*9)*(1-(1-u)**2),c=Math.cos(a),d=Math.sin(a),xx=s.player.x+15+c*r,yy=s.player.y+2+d*r+18*u*u;
    fx.fillStyle(0xff9146,1-u).fillTriangle(xx-d*1.5,yy+c*1.5,xx+d*1.5,yy-c*1.5,xx-c*9,yy-d*9);
    fx.fillStyle(0xfff5ca,1-u).fillCircle(xx,yy,1.35);
  }
 }
 s.events.on('postupdate',draw);
 return {play,destroy(){
   s.events.off('postupdate',draw);
   front.destroy();
   back.destroy();
   fx.destroy();
 }};
}
