// One guardian and one fist. Simultaneous critical hits keep their own damage labels.
export function createJidaoView(s, isMaxLevel) {
  const guardian=s.add.image(0,0,'jidao-guardian').setDepth(21.25).setDisplaySize(142,142).setVisible(false);
  const glow=s.add.graphics().setDepth(21.45);
  const fist=s.add.image(0,0,'jidao-fist').setDepth(22).setOrigin(.94,.5).setVisible(false);
  const pulse=s.add.graphics().setDepth(25);
  const hits=new Set(), poses=new Map();
  let main;

  function hit(enemy,damage,textY) {
    const time=s.getGameplayTime();
    const h={enemy,damage,textY,time,max:isMaxLevel(),from:s.player.x+5,startY:s.player.y+6,
      x:enemy.x+4,y:enemy.y+enemy.height/2-(enemy.artHeight||enemy.height)*.42};
    hits.add(h);
    if(!main || time!==main.time || h.x<main.x)main=h;
  }

  function drawGuardian(h,age) {
    const u=age/350;
    const a=Math.min(1,.46+age/60)*Math.min(1,(1-u)/.6);
    const x=s.player.x-18,y=s.player.y-27-u*9;
    guardian.setVisible(true).setAlpha(a*(h.max ? .61 : .57)).setPosition(x,y);
    for(const [dx,dy,r] of [[.646,.326,2],[.572,.371,3.3],[.663,.395,2.4]]){
      const sx=x+(dx-.5)*142,sy=y+(dy-.5)*142;
      glow.fillStyle(0xff1c33,.34*a).fillCircle(sx,sy,2.4*r);
      glow.fillStyle(0xffefdd,.94*a).fillEllipse(sx,sy,r*1.6,dy<.34?4:2);
    }
    if(h.max)for(let i=0;i<7;i++){
      const b=(u+i*.37)%1;
      const px=x+(i%2?1:-1)*(48+(i*13)%19)+4*Math.sin(i+b*5),py=y+48-90*b;
      glow.fillStyle(0xb62240,.7*a*Math.sin(b*Math.PI)).fillTriangle(px-2,py,px+1,py+2,px+2,py-8);
    }
  }

  function drawFist(h,age) {
    const travel=1-(1-Math.min(1,age/33))**2;
    const x=h.from+(h.x-h.from)*(.38+.62*travel)+Math.max(0,age-100)*.043;
    const y=h.startY+(h.y-h.startY)*travel;
    const span=(h.max?100:88)*(.68+.32*travel);
    fist.setVisible(true).setPosition(x,y).setDisplaySize(span,span*fist.height/fist.width)
      .setAlpha((h.max ? .94 : .86)*(.58+.42*travel)*Math.min(1,(218-age)/104));
  }

  function drawPulse({x,y,max},d) {
    const k=d/145,q=1-(1-k)**2,fade=1-k;
    if(d<60){
      pulse.fillStyle(0xff5137,.45*fade).fillCircle(x,y,16*fade);
      pulse.fillStyle(0xfff6dc,.95*fade).fillEllipse(x,y,14*fade,30*fade);
    }
    const height=(max?42:35)*(.48+.52*q);
    for(const [color,width] of [[0xc71c32,6],[0xfff3d5,3.1]]){
      const a=[],b=[];
      for(let i=-16;i<=16;i++){
        const t=i/16,xx=x+q*20-19*t*t,yy=y+height*t;
        a.push({x:xx,y:yy});
        b.unshift({x:xx-width*(1-t*t)*fade,y:yy});
      }
      pulse.fillStyle(color,fade).fillPoints(a.concat(b),true);
    }
  }

  function contact(h,d) {
    const e=h.enemy;
    const v=e.active && !e.isDefeated && e.visual?.active ? e.visual : null;
    if(!h.label){
      // A lethal hit can remove the target before the fist lands. Keep the hit position.
      if(v){
        h.x=v.x-6;
        h.y=e.y+e.height/2-(e.artHeight||e.height)*.44;
      }
      h.label=s.add.text(h.x-9,h.textY-31,'-'+h.damage+'!',{
        fontFamily:'Arial',fontSize:'30px',fontStyle:'bold italic',color:'#ffdd75',
        stroke:'#601124',strokeThickness:6,padding:{right:5}
      }).setOrigin(.5).setDepth(2501);
    }
    const scale=d<56 ? 1.42-.55*(1-d/56)**2 : 1+.42*(1-Math.sin(Math.min(1,(d-56)/110)*Math.PI/2));
    h.label.setScale(scale).setAlpha(Math.min(1,(560-d)/260)).setY(h.textY-31-46*(1-(1-d/560)**2));
    if(d<145)drawPulse(h,d);
    if(d<190 && v && !poses.has(v)){
      poses.set(v,{x:v.x,rotation:v.rotation});
      const push=Math.min(1,(d+13)/40)*Math.min(1,(190-d)/130)**2;
      v.rotation+=(h.max ? .29 : .23)*push;
      v.x+=5*push;
    }
  }

  function render(){
    if(!hits.size)return;
    const now=s.getGameplayTime();
    pulse.clear();
    glow.clear();
    fist.setVisible(false);
    guardian.setVisible(false);
    for(const h of hits){
      const age=now-h.time;
      if(age>=593){
        h.label?.destroy();
        hits.delete(h);
        if(h===main)main=null;
        continue;
      }
      if(age>=33)contact(h,age-33);
      if(h===main && age<350){
        drawGuardian(h,age);
        if(age<218)drawFist(h,age);
      }
    }
  }

  // Recoil lasts only for the render pass. Physics, enemy UI and attack timing stay unchanged.
  function restore(){
    for(const [v,pose] of poses)if(v.active){
      v.x=pose.x;
      v.rotation=pose.rotation;
    }
    poses.clear();
  }
  s.events.on('prerender',render);
  s.events.on('render',restore);
  return {hit,destroy(){
    s.events.off('prerender',render);
    s.events.off('render',restore);
    restore();
    for(const h of hits)h.label?.destroy();
    hits.clear();
    main=null;
    for(const item of [guardian,glow,fist,pulse])item.destroy();
  }};
}
