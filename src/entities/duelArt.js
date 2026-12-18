// Pixel coordinates relative to the character centre. Every limb and weapon
// is a rigid drawing. Only the joint angles and attachment points change.
const ink='#201d32', shadow='#38324a', gold='#ffbe55', white='#fff5d5';
const hair=[
 '       ####       ',
 '    ####ww###  ## ',
 '   ##wwwwwww####b#',
 ' ###wwwwwwwwwwbb# ',
 '  #wwwwwwwwwwwb## ',
 ' ##wwbbbwwwbwwww# ',
 '#wwbbwwbwwbsbwwb# ',
 ' ###bwb#wbssbb#b# ',
 '  #bbwssbs##ss#s# ',
 ' ##bb#pssss#ss#s# ',
 '  ##b#pssss#ss#s# ',
 '   ###ppsssssss#  ',
 '     ###pppppp#   ',
];
const helm=[
 '  ##             ## ',
 ' #w#             #w#',
 ' #wb#  ######## #bw#',
 ' #bw###rrryyrr###wb#',
 '  #bw#rrryyyrdd#wb# ',
 '   ##rrrddyydddd##  ',
 '    #rdddayyaadd#   ',
 '   #yyyyyyyyyyyyy#  ',
 '   #dd#########dd#  ',
 ' ##rd#gg####gg##d###',
 '#ggdd#ggyy##gyy#dgg#',
 ' #gdd#ggggggggg#dg# ',
 '  ###avvvgggggg###  ',
 '    #avw######w#    ',
 '    ##vwwvvvvww#    ',
 '      #########     ',
];
const colors={'#':ink,w:white,b:'#e8af68',s:'#ffce98',p:'#cb7253',g:'#9fc962',v:'#619155',
  y:gold,r:'#c45539',d:'#75373b',a:shadow};

export function rightArm(upper,lower){
  const elbow=[7*Math.cos(upper),7*Math.sin(upper)];
  const wrist=[elbow[0]+7*Math.cos(lower),elbow[1]+7*Math.sin(lower)];
  return {elbow,wrist};
}

// Solve the knee from a fixed length thigh and shin, never rescale a boot.
export function legPose(side,step,lift,bob,running=false){
  const x=side*2, y=14-bob;
  const dx=side*(running?5*step-2:2+step*3), dy=7+bob-Math.max(0,side*lift)*3;
  const bend=Math.sqrt(5.5**2/(dx*dx+dy*dy)-0.25);
  return {hip:[x,y],knee:[x+dx/2+dy*bend,y+dy/2-dx*bend],ankle:[x+dx,y+dy]};
}

export function drawFighter(ctx,hero,pose){
  const {step=0,lift=0,bob=0,lean=0,upper=1.36,lower=-0.23,blade=0.48,fall=0}=pose;
  const coat=hero?'#285a98':'#9b4231', trim=hero?'#62c2ec':'#ee8050';
  function box(x,y,w,h,color){
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function joint(x,y,angle,draw){
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.rotate(angle);
    draw();
    ctx.restore();
  }
  function limb(start,end,length,color){
    joint(...start,Math.atan2(end[1]-start[1],end[0]-start[0]),()=>{
      box(-2,-2,length+4,5,ink);
      box(-1,-1,length+2,3,color);
      box(0,-1,length,1,shadow);
    });
  }
  function leg(side){
    const {hip,knee,ankle}=legPose(side,step,lift,bob,pose.running);
    limb(hip,knee,6,shadow);
    limb(knee,ankle,6,side<0?'#744342':shadow);
    joint(...ankle,0,()=>{
      box(-2,-2,5,5,ink); box(2,0,3,3,ink);
      box(-1,-1,3,3,'#905047'); box(1,1,3,1,'#c07750');
      box(-1,-1,3,1,side<0?gold:'#c07750');
    });
  }
  function weapon(){
    box(-5,-1,10,3,ink); box(-5,0,9,1,'#bf7140');
    box(3,-4,3,9,ink); box(4,-3,1,7,gold);
    if(hero){
      box(6,-2,18,5,ink); box(24,-1,2,3,ink); box(26,0,1,1,ink);
      box(6,-1,17,3,'#67a6cc'); box(6,-1,17,1,'#d9f8ff');
      box(6,0,19,1,'#ffffff'); box(7,1,4,1,'#416cad');
    }else{
      box(6,-2,17,6,ink); box(15,-4,10,7,ink); box(22,-6,4,7,ink);
      box(6,-1,16,4,'#8995ae'); box(16,-3,8,5,'#8995ae');
      box(23,-5,2,5,'#d2e4e8'); box(6,2,16,1,white); box(22,0,2,2,white);
    }
  }
  if(!hero) ctx.scale(-1,1);
  ctx.translate(0,24-Math.round(8*Math.sin(fall)));
  ctx.rotate(-fall);
  ctx.translate(0,-24);
  leg(1);
  leg(-1);
  const torso=14-bob;
  joint(0,torso,lean,()=>{
    // Far arm, trailing scarf, cuirass, belt and collar.
    joint(3,-7,0.65+step*0.45,()=>{
      box(-2,-1,5,10,ink); box(-1,0,3,6,coat); box(-1,6,3,2,'#bf7140');
    });
    if(hero) joint(-3,-9,0.1+lift*0.15,()=>{
      box(-10,-2,10,5,ink); box(-15,0,7,5,ink); box(-17,2,5,4,ink);
      box(-10,-1,10,3,'#fe4836'); box(-14,1,6,3,'#dd2632'); box(-16,3,4,2,'#a32739');
    });
    box(-6,-10,12,12,ink); box(-5,-9,10,8,coat);
    box(2,-8,2,6,trim); box(-5,-2,10,2,shadow); box(0,-2,3,2,gold);
    box(-6,0,6,3,ink); box(-5,0,4,2,coat);
    const pixels=hero?hair:helm;
    joint(1,-9,-lean,()=>{
      // Snap the face to the atlas grid after cancelling the torso rotation.
      if(!fall){
        const m=ctx.getTransform();
        ctx.setTransform(m.a,0,0,m.d,Math.round(m.e),Math.round(m.f));
      }
      pixels.forEach((row,y)=>[...row].forEach((p,x)=>{
        if(p!==' ') box(x-Math.floor(row.length/2),y-pixels.length+(hero?2:1),1,1,colors[p]);
      }));
    });
    box(-6,-10,12,3,ink); box(-5,-10,10,2,hero?'#e33334':'#713438');
    box(-2,-10,6,1,hero?'#ff7544':gold);
    joint(-2,-7,0,()=>{
      const {elbow,wrist}=rightArm(upper,lower);
      limb([0,0],elbow,7,coat);
      limb(elbow,wrist,7,'#aa6350');
      box(-3,-2,6,5,ink); box(-2,-1,4,3,coat); box(-2,-1,4,1,trim);
      joint(...wrist,blade-lean,()=>{
        weapon();
        box(-2,-2,5,5,ink); box(-1,-1,3,3,hero?'#d88150':'#82af50'); box(-1,-1,3,1,gold);
      });
    });
  });
}
