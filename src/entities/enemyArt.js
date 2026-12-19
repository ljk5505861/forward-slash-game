// Native pixel grid. The origin is between the boots. All poses use the same
// world scale and grip-to-tip distance. Weapons never scale with the target.
const skin='#efbb98', hair='#534158', white='#f5e2ca', steel='#a7acc9', gold='#e9af60',
  red='#b95658', plum='#774364', dark='#493751', teal='#428b84', brown='#846051';

const costumes=[
  'grunt','archer','healer','charger','elite','armored_guard','bomber','hell_small',
  'elite_sharpshooter','elite_war_drum_priest','elite_berserker','elite_thunder_mage',
  'elite_hell_envoy','elite_gambler','elite_golden_guard','hell_head','mountain_general',
  'thornless_rose','uncrowned_king','foreseer','emperor','abyss_apostle','foreseer_orb',
];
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
export function paint(ctx,id,pose,i,sheet){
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
    ctx.fillStyle=c;
    ctx.beginPath();
    ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);
    ctx.fill();
  }
  function line(c,x,y,X,Y,n=1){
    ctx.strokeStyle=c;
    ctx.lineWidth=n;
    ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(X,Y);
    ctx.stroke();
  }
  function costume(bottom,h){
    const index=costumes.indexOf(id);
    const width=h*120/76;
    ctx.drawImage(sheet,index%5*120,Math.floor(index/5)*96+9,120,78,-width/2,bottom-h,width,h*78/76);
  }
  if(clip==='fall'){
    const angle=(i+1)*.245;
    ctx.translate(0,-Math.round(6*Math.sin(angle)));
    ctx.rotate(angle);
  }
  if(gear==='eye'||gear==='bite'){
    ctx.translate(-5*swing,lift);
    costume(-1,units-1);
    return;
  }
  if(gear==='claw')line(red,2,-5,9,-9,2);
  for(const side of [1,-1]){
    const kick=clip==='kick'&&side<0?swing:0;
    const x=side*stride-Math.round(kick*10);
    const y=-Math.round((walk?Math.max(0,side*Math.cos(phase))*3:0)+kick*7);
    line(dark,side*2,-5,x,y-2,3);
    oval(side===1?hair:'#645065',x-2.8,y-3,4.7,3);line(dark,x-2.3,y-.55,x+1.35,y-.55,1);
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
  costume(-3.7+(walk?lift*.35:0),units-3.7);
  const shoulder=gear==='fist'?skin:gear==='great'?gold:gear==='sword'?steel:coat;
  oval(shoulder,1,-11,broad+1,4);
  const casting=clip==='cast',blade=reach&&gear!=='fist'&&gear!=='spear';
  const raised=Math.round(wind*(blade?8:gear==='bow'?1:4)+(casting?4*swing:0));
  // Bend the elbow for short contacts without scaling the weapon.
  const pull=close?Math.round(swing*22*units/height):0;
  const hx=pull-broad-2-Math.round(swing*2)+Math.round(wind*(blade?-2:-1)),hy=-7-raised-lift-(gear==='bow'?3:0);
  const cuff=heavy?brown:gear==='sword'?steel:coat;
  const back=gear==='bow'?-3+Math.round(5*wind-3*swing):broad+1;
  const backY=gear==='bow'?hy:-7;
  line(shoulder,2,-9,back,backY,3.4);
  box(cuff,back-1,backY-2,3,2);
  oval(gear==='fist'?brown:face,back-1,backY,heavy?5:3,heavy?5:3);
  if(shoulder===gold||gear==='shield'||gear==='sword'){
    box(white,2,-11,3,1);box(shoulder===gold?'#ba7836':'#7891b2',2,-8,broad,1);
  }
  line(gear==='fist'?skin:coat,-2,-9,hx,hy,heavy?4:3);
  line('#735266',hx+1,hy-.35,hx,hy,3.2);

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
    line(white,hx+1,hy-12,hx-2,hy-7);
    line(white,hx-2,hy-7,hx+1,hy-7);line(white,hx+1,hy-7,hx-1,hy-2);
  }else if(gear==='drum'){
    oval(red,-6,-9,10,6);box(gold,-6,-9,10,2);box(gold,-6,-5,10,1);
    for(const d of [-1,1]){
      const x=d*(7-Math.round(4*swing)),y=-12-raised+Math.round(3*swing);
      line(brown,d*5,-7,x,y);oval(gold,x-1,y-1,3,3);
    }
  }else if(gear==='orb'){
    oval('#a892cf',hx-5,hy-7+lift,6,6);oval('#e7d4ef',hx-4,hy-6+lift,3,3);
  }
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
        box(brown,-length,-1,length,2);oval(steel,-length-1,-4,5,8);line(white,-length,-3,-length,3);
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

    if(gear==='knife'&&!hit)line(hair,hx+1,hy+1,hx+1,hy+4);
  }
  oval(gear==='fist'?brown:face,hx-1.6,hy-1.3,heavy?5:3,heavy?5:3);
  if(gear==='claw'){
    line(red,hx,hy,-6-swing*8,-8,3);
    for(const y of [-9,-7])box(white,-8-swing*8,y,2,1);
  }
  if(gear==='fist'&&hit){
    line(brown,hx,hy,hx-4*swing,hy,4);
    oval(brown,hx-7*swing,hy-2,5,5);
  }
  if(gear==='shield'){
    const y=clip==='guard'?-16:-12;
    ctx.translate(Math.round(5*swing),0);
    oval(steel,-9,y,8,12);oval(coat,-8,y+1,6,10);
    line(steel,-7,y+5,-5,y+3);line(steel,-5,y+3,-3,y+5);
  }
}
