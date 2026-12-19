// Three aligned 240×200 tiles per enemy, with the ground at (120,186).
// Height, rig units, tile group, weapon pivot x/y, angle, reach, then two leg pivots.
export const roster={
  grunt:[89,21,0,-34,-61,47,86,-30,-30,37,-29],
  archer:[84,21,1,0,0,0,0,-29,-29,36,-30],
  healer:[77,24,2,-37,-58,6,0,-26,-15,31,-21],
  charger:[90,24,3,-48,-63,54,110,-28,-28,39,-29],
  elite:[98,24,4,-19,-63,3,96,-27,-28,33,-33],
  armored_guard:[81,21,5,-76,-71,64,112,-42,-37,47,-33],
  bomber:[81,21,6,-42,-51,0,0,-46,-36,41,-40],
  hell_small:[27,23,7,0,0,0,0,-46,-48,37,-46],
  elite_sharpshooter:[90,22,8,0,0,0,0,-31,-35,26,-34],
  elite_war_drum_priest:[83,24,9,-57,-101,42,0,-38,-15,37,-23],
  elite_berserker:[72,22,10,-24,-63,22,110,-35,-33,34,-35],
  elite_thunder_mage:[88,21,11,-59,-90,15,0,-33,-24,32,-22],
  elite_hell_envoy:[92,21,12,-12,-59,5,0,-29,-21,30,-21],
  elite_gambler:[88,21,13,-43,-75,16,0,-29,-21,29,-23],
  elite_golden_guard:[100,24,14,-48,-65,76,165,-29,-30,32,-30],
  hell_head:[48,20,15,0,0,0,0],
  mountain_general:[93,24,16,-40,-61,7,155,-43,-31,42,-31],
  thornless_rose:[94,22,17,-41,-65,52,150,-36,-23,32,-22],
  uncrowned_king:[106,23,18,-43,-78,46,175,-40,-20,37,-22],
  foreseer:[108,21,19,-65,-103,15,0],
  emperor:[107,24,20,-35,-67,52,165,-46,-21,41,-17],
  abyss_apostle:[104,22,21,-46,-82,9,170],
  foreseer_orb:[27,16,22,0,0,0,0],
};

export function paint(ctx,id,pose,i,sheet){
  const [,units,group,gx,gy,angle,reach,fx,fy,bx,by]=roster[id];
  const close=pose.startsWith('close');
  const clip=close?pose.slice(5):pose;
  const phase=i*Math.PI/4;
  const walking=clip==='walk';
  const wind=clip==='ready'||clip==='charged'?(i+1)/4:0;
  const striking=['attack','thrust','fire','throw','kick','cast'].includes(clip);
  const hit=striking?[1,1,.84,.58,.31,.11][i]:0;
  const floating=id==='hell_head'||id==='foreseer_orb';
  const lift=floating?6*Math.sin(phase):walking?2*Math.abs(Math.sin(phase)):0;
  ctx.scale(units/160,units/160);
  if(clip==='fall'){
    const turn=(i+1)*.245;
    ctx.translate(-55*turn,-38*Math.sin(turn));
    ctx.rotate(turn);
  }
  function layer(part,x=0,w=240){
    const index=group*3+part;
    ctx.drawImage(sheet,index%8*240+x,Math.floor(index/8)*200,w,200,x-120,-186,w,200);
  }
  function leg(x,y,side){
    // Bring the wide idle stance under the body and alternate the leading foot.
    const step=side*Math.sin(phase);
    const stride=walking?step*.28:0;
    const kick=clip==='kick'&&side<0?hit*1.3:0;
    const rise=walking?Math.max(0,side*Math.cos(phase))*7:0;
    ctx.save();
    const hip=walking?x*.18+step*Math.min(16,-y*.55):x;
    ctx.translate(hip,y-rise);
    ctx.rotate(stride+kick);
    ctx.translate(-x,-y);
    layer(2,side<0?0:120,120);
    ctx.restore();
  }
  if(fx!==undefined){
    leg(fx,fy,-1);
    leg(bx,by,1);
  }
  // Lean from the hips. Only the drawn weapon moves about the grip.
  const idle=clip==='idle'?Math.sin(phase)*.009:0;
  ctx.translate(0,-lift-28);
  ctx.rotate(idle+(walking?-.045:0)+wind*.075-hit*(close ? .045 : reach ? .17 : .095));
  ctx.translate(0,28);
  layer(0);
  if(floating||!gx||(clip==='throw'&&hit)||(id==='bomber'&&hit))return;
  const thrust=clip==='thrust';
  const slash=reach&&clip!=='kick'&&angle>20;
  const follow=slash&&!thrust&&striking?[0,12,16,9,4,0][i]:0;
  const swing=clip==='kick'?0:angle*hit+follow;
  ctx.translate(gx,gy);
  const windup=angle>70?6:slash?27:9;
  ctx.rotate((wind*windup-swing)*Math.PI/180);
  ctx.translate(-gx,-gy);
  layer(1);
}
