import { CombatEvents } from '../core/CombatEvents.js';

export function createGuardianShieldView(s){
 const tex=s.textures.createCanvas('guardian-shield-fx',320,320);
 const c=tex.context;
 const v=s.add.image(0,0,tex.key).setDepth(22).setVisible(false);
 const now=()=>s.getGameplayTime(),cl=x=>Math.min(1,Math.max(0,x));
 let current, start, hit, broken, old, damage, side, settled;
 function show(effect){
   current=effect;
   start=now();
   hit=-Infinity;
   broken=undefined;
   old=damage=0;
   side=1;
   settled=false;
 }
 const offHit=s.eventBus.on(CombatEvents.SHIELD_DAMAGED,m=>{
   if(!current || m.effect!==current) return;
   old=old+(damage-old)*cl((now()-hit)/140);
   damage=cl(1-m.remainingValue/m.initialValue);
   side=m.enemy?.x<s.player.x?-1:1;
   hit=now();
   settled=false;
 });
 const offRemoved=s.eventBus.on(CombatEvents.STATUS_REMOVED,m=>{
   if(!current || m.effect!==current) return;
   current=null;
   if(m.reason==='broken') broken=now();
   else v.setVisible(false);
 });
 function path(points){const p=new Path2D();for(const q of points)p.lineTo(...q);return p}
 function line(p,col,w){c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}
 function fill(p,col){c.fillStyle=col;c.fill(p)}
 const pi=Math.PI,tau=2*pi;
 function arc(r,a,b,col,w,k){
  c.globalAlpha=cl(k);c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,a,b);c.stroke()
 }
 const veins=[
  [0,.39,[[50,-8],[45,-7],[43,-10],[39,-10],[36,-14]]],
  [.13,.66,[[45,-7],[41,-3],[42,1],[38,4],[37,8]]],
  [.33,.79,[[43,-10],[44,-16],[40,-18],[40,-23],[36,-25]]],
  [.53,.84,[[42,1],[46,5],[45,8]]],
  [.61,.97,[[48,14],[43,16],[41,21],[37,22],[34,26]]],
  [.78,1,[[40,-18],[36,-17],[33,-20]]]
 ]
 function surface(d,h,age){
  c.lineCap='round';c.lineJoin='round';
  const t=cl(age/255),r=50*(1-.7*(1-t)**3+.048*Math.sin(pi*t)),glow=1-t;
  const grad=c.createRadialGradient(0,0,0,0,0,r);
  grad.addColorStop(0,'rgba(58,184,255,0)');grad.addColorStop(.69,'rgba(37,179,244,.025)');grad.addColorStop(.92,'rgba(77,229,255,.19)');grad.addColorStop(1,'rgba(81,187,255,.38)');
  c.globalAlpha=.88;c.fillStyle=grad;c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  arc(r,0,tau,'#1657b4',3.4,.68);arc(r-.2,0,tau,'#8cf9ff',2,.91);arc(r-1,0,tau,'#ffffff',1,glow+.28);
  for(let i=0;i<2;i++){
   const a=-2.8+i*pi+.09*Math.sin(Math.min(age,335)*.002);arc(r-3,a,a+.83,'#e7ffff',1.5,.96);arc(r-5,a+.13,a+.37,'#ffffff',1,.76);
  }
  c.save();c.scale(side,1);c.beginPath();c.arc(0,0,r,0,tau);c.clip();
  if(h<1){
   for(const [x,y] of [[42,0],[36,-10.4],[36,10.4],[48,-10.4],[48,10.4],[30,0],[42,20.8],[42,-20.8]]){
    const p=path(Array.from({length:6},(_,i)=>[x+6.15*Math.cos(pi*i/3),y+6.15*Math.sin(pi*i/3)]));p.closePath();
    c.globalAlpha=.48*(1-h);fill(p,'#59edff');c.globalAlpha=.84*(1-h*h);line(p,'#f9ffff',1)
   }
   c.save();c.translate(r-1,0);arc(3+32*h,0,tau,'#f1ffff',2,1-h);c.restore();
  }
  for(const [a,b,pts] of veins){
   const m=cl((d-a)/(b-a))*(pts.length-1);if(!m)continue;
   let i=Math.floor(m);const p=path(pts.slice(0,i+1));
   if(i<pts.length-1)p.lineTo(...pts[i].map((x,k)=>x+(pts[i+1][k]-x)*(m-i)));
   c.globalAlpha=.59+.18*d;line(p,'#184565',1.22);
   c.save();c.translate(-.48,-.6);c.globalAlpha=.58;line(p,'#dcffff',.79);c.restore()
  }
  if(h<1)arc(r,-.56,.56,'#ffffff',3,1-h);
  c.restore();
  if(t<1)arc(r,0,tau,'#d3ffff',4,glow);
 }
 function shards(t,reverse){
  for(let i=0;i<14;i++){
   let a=i*tau/14+.14,b=49+(15+i%4*4)*(1-(1-t)**2),w=(3+i%3)*(1-.4*t);
   c.save();c.translate(Math.cos(a)*b,Math.sin(a)*b+(reverse?0:17*t*t));c.rotate(a+t*(i%2?3:-3));
   for(const [pts,col,k] of [[[[-w,0],[w,-w*1.7],[w*.42,w*1.35]],'#218cec',.9*(1-t)],[[[-w,0],[w,-w*1.7],[0,1]],'#ecffff',1-t*t],[[[0,1],[w,-w*1.7],[w*.42,w*1.35]],'#79faff',.94*(1-t)]]){
    c.fillStyle=col;c.globalAlpha=k;c.fill(path(pts))
   }
   c.restore()
  }
 }
 function draw(){
   if(!current && broken===undefined) return;
   const time=now(), age=time-start, h=time-hit;
   if(s.playerData.hp<=0 || !s.player.active){
     v.setVisible(false);
     return;
   }
   if(!current && time-broken>=440){
     broken=undefined;
     v.setVisible(false);
     return;
   }
   const z=s.player.scaleX;
   v.setVisible(true).setPosition(s.player.x,s.player.y-5*z).setDisplaySize(160*z,160*z);
   if(s.isGameplayPaused()) return;
   if(current && settled && damage===cl(1-current.remainingValue/current.initialValue)) return;
   c.setTransform(2,0,0,2,160,160);
   c.clearRect(-80,-80,160,160);
   c.globalAlpha=1;
   if(current){
     damage=cl(1-current.remainingValue/current.initialValue);
     surface(old+(damage-old)*cl(h/140),h/315,age);
     if(current.guardianShieldKind==='regen' && age<335) shards(1-age/335,true);
     // Keep the finished texture while the shield moves with its owner.
     settled=age>=335 && h>=315;
   }else{
     const b=(time-broken)/440;
     if(b<.24) arc(50+b*21,0,tau,'#ecffff',2.5,1-b/.24);
     shards(b,false);
   }
   tex.refresh();
 }
 s.events.on('postupdate',draw);
 return {show,destroy(){
   offHit();
   offRemoved();
   s.events.off('postupdate',draw);
   v.destroy();
   s.textures.remove(tex.key);
 }};
}
