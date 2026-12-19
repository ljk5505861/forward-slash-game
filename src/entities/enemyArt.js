// Native pixel grid. The origin is between the boots. All poses use the same
// world scale and grip-to-tip distance. Weapons never scale with the target.
const skin='#ffe1b7', hair='#433044', white='#fff4dc', steel='#b8caeb', gold='#ffbf3d',
  red='#da3826', plum='#673355', dark='#1a1732', teal='#318587', brown='#995841';
export const roster={
  // Match the visible height of the v0.11.82 sprites (excluding transparent padding).
  // World height, native height, coat, hair, equipment, reach in pixels.
  grunt:[89,21,white,brown,'sword',86],
  elite:[98,24,'#416ac0',steel,'shield',96],
  armored_guard:[81,21,'#df817b','#eb9287','knife',112],
  charger:[56,24,gold,steel,'saber',110],
  archer:[84,21,'#709549',hair,'bow'],
  healer:[77,24,white,hair,'medicine'],
  bomber:[81,21,gold,'#a4c551','bomb'],
  elite_golden_guard:[100,24,gold,gold,'spear',165],
  elite_gambler:[88,21,'#923356',dark,'cards'],
  elite_hell_envoy:[92,21,plum,dark,'book'],
  elite_thunder_mage:[88,21,'#417ac6',steel,'bolt'],
  elite_berserker:[72,22,brown,red,'axe',110],
  elite_war_drum_priest:[83,24,red,hair,'drum'],
  elite_sharpshooter:[90,22,teal,dark,'bow'],
  hell_head:[48,20,red,red,'bite'],
  hell_small:[27,23,red,red,'claw'],
  foreseer_orb:[27,16,plum,plum,'eye'],
  mountain_general:[93,24,'#487761',hair,'fist',155],
  thornless_rose:[94,22,'#a32f52','#c23b54','saber',150],
  uncrowned_king:[106,23,'#46465d',hair,'spear',175],
  foreseer:[108,21,'#9988ca',steel,'orb'],
  emperor:[107,24,white,hair,'great',165],
  abyss_apostle:[104,22,'#492958','#584172','tentacle',170],
};
export const cell=100, floor=60;
export function paint(ctx,id,pose,i){
  const close=pose.startsWith('close');
  const clip=close?pose.slice(5):pose;
  const [height,units,coat,cap,gear,reach]=roster[id];
  const phase=i*Math.PI/4, walk=clip==='walk', wind=clip==='ready'||clip==='charged'? (i+1)/4:0;
  const hit=['attack','kick','throw','cast','fire','thrust'].includes(clip);
  const swing=hit?[1,1,.83,.56,.28,.1][i]:0;
  const lift=clip==='idle'||walk?Math.round(Math.sin(phase)*.65):0;
  const stride=walk?Math.round(Math.sin(phase)*4):3;
  const heavy=['fist','knife'].includes(gear), broad=heavy?7:4;
  const face=id==='bomber'?'#abcd56':gear==='knife'?cap:gear==='claw'?red:skin;
  const accent=gear==='spear'&&id==='uncrowned_king'?'#364c88':red;
  function box(c,x,y,w,h){
    ctx.fillStyle=c;
    ctx.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function oval(c,x,y,w,h){
    box(c,x+1,y,w-2,h);
    box(c,x,y+1,w,h-2);
  }
  function line(c,x,y,X,Y,n=1){
    const steps=Math.max(1,Math.ceil(Math.hypot(X-x,Y-y)));
    for(let k=0;k<=steps;k++) box(c,x+(X-x)*k/steps-n/2,y+(Y-y)*k/steps-n/2,n,n);
  }
  function eye(x,y){
    oval('#bf5977',x-5,y-5,11,11);
    for(const [a,b] of [[-5,-3],[-3,-6],[1,-5],[2,0],[-3,1]]) oval('#ec909b',x+a,y+b,5,5);
    oval('#54d6c5',x-5,y-3,7,7);box(dark,x-3,y-2,2,5);box(white,x-4,y-2,2,2);
  }
  function horns(r,y){
    for(const s of [-1,1]){
      line(white,s*r,y,s*(r+2),y-2,3);box(white,s*(r+2)-1,y-5,2,3);
    }
  }
  if(clip==='fall'){
    const angle=(i+1)*.245;
    ctx.translate(0,-Math.round(6*Math.sin(angle)));
    ctx.rotate(angle);
  }
  if(gear==='eye'||gear==='bite'){
    ctx.translate(-Math.round(5*swing),lift-10);
    if(gear==='eye'){eye(0,0);if(swing)box(white,-4,-1,3,3);return;}
    oval(plum,-8,-6,17,15);oval(red,-9,-7,17,14);horns(5,-5);
    for(const x of [-7,0]){box(gold,x,-2,3,4);box(plum,x,-3,4,1);box(white,x,5,2,3);}
    box(dark,-7,4,10,1+Math.round(3*swing));return;
  }
  if(gear==='claw')line(red,2,-5,9,-9,2);
  for(const side of [1,-1]){
    const kick=clip==='kick'&&side<0?swing:0;
    const x=side*stride-Math.round(kick*10);
    const y=-Math.round((walk?Math.max(0,side*Math.cos(phase))*3:0)+kick*7);
    line(dark,side*2,-5,x,y-2,3);
    box(side===1?hair:brown,x-2,y-3,4,3);box(dark,x-3,y-1,5,1);
  }
  ctx.translate(Math.round(wind-2*swing),0);
  if(gear==='tentacle'){
    for(const s of [1,-1])for(const h of [0,1]){
      let x=s*3,y=-5;
      for(let j=1;j<=16;j++){
        const a=j/16,extend=s===-1?swing:0;
        const X=s*(4+7*Math.sin(a*2.6)+h*3+extend*(close?13:20)*a);
        const Y=-5-a*(15-h*10)*(1-extend*.7)+2*Math.sin(a*6+lift)-(clip==='cast'?swing*4:0);
        line(j<11?'#663777':'#965599',x,y,X,Y,j>13?2:3);x=X;y=Y;
      }
    }
  }
  if(['spear','great','book','saber','orb','bow'].includes(gear)){
    const cape=gear==='great'?red:gear==='spear'?accent:coat;
    line(cape,3,-10,7+(walk?2:0),-4,5);
  }
  if(gear==='bow')for(let j=0;j<3;j++){
    line(brown,4,-6,7+j,-13+j);box(steel,7+j,-15+j,1,3);
  }
  if(['bomb','medicine'].includes(gear))oval(brown,4,-12,5,8);
  oval(coat,-broad,-12,2*broad+1,9);
  box(hair,-broad,-6,2*broad+1,2);box(gold,-2,-6,3,2);
  if(heavy||gear==='axe')line(brown,-4,-5,4,-11,2);
  if(gear==='sword')line(red,0,-11,10,-12+lift,2);

  const hood=gear==='book'||id==='archer';
  if(id==='elite_sharpshooter'||id==='thornless_rose'||gear==='orb'){
    line(cap,4,-18,9,-15,4);line(cap,9,-15,10,-10+lift,3);
  }
  oval(hood?coat:cap,-5,-21,12,10);
  oval(face,-5,-18,9,7);
  if(gear==='knife'){
    line(brown,0,-20,3,-17);box(brown,0,-19,3,1);
  }else if(!hood){
    box(cap,-4,-19,9,2);box(cap,2,-18,3,4);
  }else{
    box(coat,-6,-18,10,2);box(coat,2,-17,3,6);
  }
  for(const x of [-5,-1])box(gear==='claw'?gold:dark,x,-16,1,2);
  if(gear==='claw')horns(3,-18);
  if(gear==='bomb'){
    line(face,3,-15,9,-17,2);
    for(const x of [-5,0]){oval(brown,x,-21,5,5);box(steel,x+1,-20,3,3);}
  }
  if(gear==='shield'||id==='elite_golden_guard'){
    line(accent,-1,-21,4,-23,3);line(accent,4,-23,8,-21,2);
    oval(cap,-6,-21,13,6);box(coat,-6,-17,13,1);box(cap,2,-16,4,4);
    for(const x of [-4,-1,2])box(hair,x,-19,1,2);
  }
  if(['medicine','drum','fist'].includes(gear)||id==='charger'){
    oval(cap,0,-24,5,4);
    if(gear==='medicine'||gear==='drum'){
      box(white,-5,-20,11,4);box(gear==='medicine'?teal:white,-6,-17,13,1);
      line(gear==='medicine'?teal:white,5,-17,9,-14+lift,2);
    }
  }
  if(id==='charger'||gear==='axe'||gear==='fist'){
    box(cap,-5,-13,7,3);box(cap,-4,-10,4,2);
    if(gear==='axe')for(const x of [-4,0,4])line(red,x,-19,x+3,-22,2);
  }
  if(id==='thornless_rose'){oval(red,0,-22,6,5);box('#ff9a97',2,-21,2,2);}
  if(gear==='great'||id==='uncrowned_king'){
    box(gold,-5,-21,10,2);for(const x of [-5,-1,3])box(gold,x,-23,2,3);box(red,-1,-21,2,2);
    if(gear==='great')box(gold,-7,-23,14,1);
  }
  // Large color clusters and a single lit edge keep small silhouettes legible.
  if(gear==='knife'){
    box('#9a4b51',-5,-13,5,1);box(white,-4,-13,1,1);
    box('#efafa1',-4,-20,4,1);
  }else if(gear==='fist'||gear==='axe'){
    box(cap,-5,-17,2,1);box(cap,-2,-17,3,1);
    box(gold,-4,-6,2,2);
    if(gear==='fist'){box('#785446',-4,-11,6,1);box(gold,0,-23,3,1);}
  }else if(gear==='sword'||gear==='cards'||gear==='saber'||gear==='great'){
    box(cap,-6,-19,3,2);box(cap,0,-18,2,2);
    box(gear==='sword'?'#c67854':white,-4,-20,3,1);
    if(id==='charger')box(white,-5,-12,4,2);
  }else if(hood){
    box(gear==='book'?red:'#9eb767',-4,-20,5,1);
    box(coat,-7,-17,3,1);
  }
  if(gear==='great'){
    box(gold,-6,-22,1,4);box(gold,5,-22,1,4);box(red,-2,-11,5,2);
  }
  if(gear==='tentacle'){
    line('#a53b62',-4,-11,0,-8,2);line('#a53b62',0,-8,3,-11,2);
    box(steel,-4,-19,4,1);box(red,-5,-16,1,1);
  }
  if(id==='thornless_rose'){box(gold,2,-14,1,2);box(plum,-4,-10,6,2);}
  if(gear==='spear'){
    box(id==='uncrowned_king'?steel:white,-4,-10,5,1);
    box(gold,-2,-11,2,3);box(accent,-2,-6,2,2);
  }
  if(gear==='sword')box(red,-5,-12,9,2);
  const shoulder=gear==='fist'||gear==='great'?gold:gear==='sword'?steel:coat;
  oval(shoulder,1,-11,broad+1,4);
  const casting=clip==='cast',blade=reach&&gear!=='fist'&&gear!=='spear';
  const raised=Math.round(wind*(blade?8:gear==='bow'?1:4)+(casting?4*swing:0));
  // Bend the elbow for short contacts without scaling the weapon.
  const pull=close?Math.round(swing*22*units/height):0;
  const hx=pull-broad-2-Math.round(swing*2)+Math.round(wind*(blade?-2:-1)),hy=-7-raised-lift-(gear==='bow'?3:0);
  const cuff=heavy?brown:gear==='sword'?steel:coat;
  const back=gear==='bow'?-3+Math.round(5*wind-3*swing):broad+1;
  const backY=gear==='bow'?hy:-7;
  line(shoulder,3,-9,back,backY,3);
  box(cuff,back-1,backY-2,3,2);
  oval(face,back-1,backY,heavy?5:3,heavy?5:3);
  if(shoulder===gold||gear==='shield'||gear==='sword'){
    box(white,2,-11,3,1);box(shoulder===gold?'#ba7836':'#7891b2',2,-8,broad,1);
  }
  line(coat,-3,-9,hx,hy,3);
  box(cuff,hx,hy-1,2,3);
  if(gear==='bow'){
    const c=id==='archer'?brown:gold;
    for(const d of [-1,1]){
      line(c,hx,hy,hx+1,hy+d*5,2);line(c,hx+1,hy+d*5,hx+4,hy+d*8);
      line(steel,hx+4,hy+d*8,back,hy);
    }
    if(!hit)line(brown,back,hy,hx-4,hy);
  }else if(gear==='medicine'){
    oval('#65af65',hx-3,hy-5,5,5);box(brown,hx-2,hy-6,3,1);
    box(teal,4,-9,4,1);box(teal,5,-10,1,3);
  }else if(gear==='bomb'&&!hit){
    box(brown,hx-1,hy-7,2,3);oval(dark,hx-4,hy-6,7,6);box(steel,hx-3,hy-5,2,2);
  }else if(gear==='cards'){
    for(const j of [-1,0,1]){oval(clip==='charged'?'#ff9a85':white,hx+j*3-2,hy-6+Math.abs(j),4,5);box(red,hx+j*3-1,hy-4+Math.abs(j),1,2);}
  }else if(gear==='book'){
    box(gold,hx-4,hy-5,8,5);box(dark,hx-4,hy-4,8,4);box(red,hx-1,hy-4,2,3);
  }else if(gear==='bolt'){
    line(brown,hx,hy+5,hx,hy-8,2);line(gold,hx+2,hy-14,hx-2,hy-9,2);
    line(gold,hx-2,hy-9,hx+2,hy-9,2);line(gold,hx+2,hy-9,hx-1,hy-6,2);
  }else if(gear==='drum'){
    oval(red,-6,-9,10,6);box(gold,-6,-9,10,2);box(gold,-6,-5,10,1);
    for(const d of [-1,1]){
      const x=d*(7-Math.round(4*swing)),y=-12-raised+Math.round(3*swing);
      line(brown,d*5,-7,x,y);oval(gold,x-1,y-1,3,3);
    }
  }else if(gear==='orb')eye(hx-4,hy-8+lift);
  if(reach&&gear!=='fist'&&gear!=='tentacle'&&clip!=='throw'){
    const spear=gear==='spear',axe=gear==='axe';
    const length=Math.max(gear==='knife'?7:axe?8:gear==='shield'?7:8,Math.round((reach-12)*units/height)-broad-6);
    const arc=clip==='thrust' ? -0.75*(1-swing) :
      hit ? [0,.24,.65,.4,-.1,-.58][i] :
      spear ? -1.28+wind*.95 : -.78-wind*1.18;
    // Smaller figures still carry full-reach weapons. Stop the downswing above the floor.
    const angle=Math.min(arc,Math.asin(Math.min(1,(-hy-2)/length)));
    function weapon(x,y,a){
      ctx.save();ctx.translate(x,y);ctx.rotate(-a);
      line(brown,2,0,-2,0,2);
      if(spear){
        box(brown,-length+2,-1,length+6,2);box(accent,-length+3,-1,2,4);
        oval(clip==='charged'?gold:steel,-length,-2,4,4);box(white,-length-1,-1,4,1);
      }else if(axe){
        box(brown,-length,-1,length,2);oval(steel,-length,-3,5,6);box(white,-length,-3,4,1);
      }else{
        const w=['knife','great'].includes(gear)?4:2;
        box(gear==='great'?dark:'#8397b4',-length,-w/2,length-2,w);
        if(w===4)box(gear==='great'?'#625062':steel,-length,-1,length-2,2);
        box(clip==='fire'?'#ff8423':white,-length,-w/2,length-2,1);
        box(gold,-3,-w/2-1,1,w+2);
      }
      ctx.restore();
    }
    weapon(hx,hy,angle);
    if(axe)weapon(back,-6,Math.PI+.24+.8*swing);
    if(gear==='knife'&&!hit)line(hair,hx+1,hy+1,hx+1,hy+4);
  }
  oval(face,hx-2,hy-1,heavy?5:3,heavy?5:3);
  if(gear==='claw'){
    line(red,hx,hy,-6-swing*8,-8,3);
    for(const y of [-9,-7])box(white,-8-swing*8,y,2,1);
  }
  if(gear==='fist'&&hit){
    line(brown,hx,hy,hx-4*swing,hy,4);
    oval(skin,hx-7*swing,hy-2,5,5);
  }
  if(gear==='shield'){
    const y=clip==='guard'?-16:-12;
    ctx.translate(Math.round(5*swing),0);
    oval(steel,-9,y,8,12);oval(coat,-8,y+1,6,10);
    box(white,-6,y+2,2,7);box(white,-8,y+4,6,2);
  }
}
