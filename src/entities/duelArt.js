// Independent pixel layers, facing right. The floor is y=0 and the weapon
// rotates at the mitten. No artwork is sampled from the old combat sheet.
const colors={
  '#':'#45456a', v:'#555cb0', d:'#40478d', h:'#747bca', b:'#302d48',
  y:'#ffcf36', o:'#ff8425', r:'#d84619', p:'#ffe1b7', w:'#fff3dc',
  s:'#d9b89b', g:'#505069', t:'#965336', l:'#ffffff', a:'#b8caeb', m:'#687fa5',
};
const hood=[
  '       ####     ',
  '      #hhvv#    ',
  '     #hvvvvv#   ',
  '    #hvvvvvvv#  ',
  '   #vvvvvvddvv# ',
  '  #vvvvvddbbdv# ',
  ' #vvvddbbbbbbd# ',
  '#vvddbbbbybbyb# ',
  ' #vddbbbbybbyb# ',
  '  #vddbbbbbbbb# ',
  '   #vvddbbbbb#  ',
  '    #########   ',
];
const skull=[
  '    #######   ',
  '   #wwwwwww#  ',
  '  #wwwwwwwww# ',
  ' #wwwwwwwwwww#',
  ' #wwwwwwwwwww#',
  ' #www###ww###s#',
  ' #sww###ww###s#',
  ' #sww###ww###s#',
  '  #swwwww#www#',
  '   ###wwwwww# ',
  '     #w#w#w#  ',
  '      #####   ',
];
const coat=['  #######  ',' #hvvvvvv# ','#hvvdvvvvv#','#vvddvvvvv#',' ##dvvvvvd#','  #dddddd# ','  ######## '];
const ribs=['  #######  ',' #swwwwww# ','#w###w###w#','#sw#wwwww##',' ##tttytt# ','  #wwwwww# ','  ######## '];
const scarf=['        #######   ','  ######ooooooo## ',' #ooooo#rroooooo# ','#oorrrr#########  ',' ##oo##           ','   ##             '];
const boot=[' ### ','#gg# ','#ggg#','#####'];
const foot=[' ##  ','#sw# ','#sww#','#####'];
const sleeve=[' ### ','#vvv#','#### '];
const bone=[' ### ','#wws#','#### '];
const glove=[' ## ','#pp#','#pp#',' ## '];
const fist=[' ## ','#ww#','#sw#',' ## '];
const sword=['  #  ',' #l# ',' #la#',' #la#',' #la#',' #la#',' #la#',' #la#',' #la#','#####','#yyy#',' ### ','  t  ','  #  '];
const cleaver=['   ## ','  #la#',' #laa#',' #ama#','#laaa#','#laaa#','#laaa#','#laaa#','######','#tttt#',' #### ','  t   ','  #   '];

// Rotate a complete pixel layer with nearest sampling. Rotating individual
// squares would leave fine seams across the hood and blade.
const layers=new Map();
function layer(rows){
  if(layers.has(rows)) return layers.get(rows);
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(...rows.map(row=>row.length));
  canvas.height=rows.length;
  const ink=canvas.getContext('2d');
  rows.forEach((row,y)=>[...row].forEach((c,x)=>{
    if(c===' ') return;
    ink.fillStyle=colors[c];
    ink.fillRect(x,y,1,1);
  }));
  layers.set(rows,canvas);
  return canvas;
}

// One boot cycle in atlas pixels: contact, push-off, heel lift, recovery,
// knee drive and reach. The opposite boot is exactly half a cycle ahead.
const jog=[
  [6,0,0],[3,0,0],[1,0,0],[-2,0,0],[-5,0,0],[-7,1,0.18],
  [-7,3,0.48],[-5,5,0.72],[-1,5,0.48],[3,4,0.05],[6,3,-0.26],[7,1,-0.12],
];
const sprint=[
  [8,0,0],[4,0,0],[0,0,0],[-4,0,0],[-8,0,0],[-11,3,0.42],
  [-10,6,0.85],[-7,7,1.02],[-2,6,0.65],[5,5,0.08],[10,4,-0.38],[11,2,-0.24],
];
const farBoot=[' ### ','#dd# ','#ddd#','#####'];
const runCoat=[' ####### ','#hvvvvvv#','#hvvvvvv#','#ddddddd#','#vvvvvvv#','#########'];
const shin=['###','###','###'];

export function drawFighter(ctx,hero,pose){
  const {step=0,lift=0,bob=0,lean=0,blade=0,reach=0,raise=0,turn=0,fall=0}=pose;
  function part(x,y,angle,draw){
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    draw();
    ctx.restore();
  }
  function pixels(rows,x,y){
    ctx.drawImage(layer(rows),x,y);
  }
  function run(index,fast){
    const stride=fast?sprint:jog;
    for(const far of [true,false]){
      const [x,up,angle]=stride[(index+(far?6:0))%12];
      const ankleY=-2-up/2;
      // Short legs stay behind the tunic. Rotate each intact boot around its ankle.
      part(x/4,ankleY-0.5,Math.atan2(x,8),()=>pixels(shin,-1.5,-1.5));
      part(x/2,ankleY,angle,()=>pixels(far?farBoot:boot,-2,-2));
    }
    const phase=index*Math.PI/6;
    const swing=Math.cos(phase+0.48);
    const forward=fast?1.5:0.5;
    part(0,-3,0,()=>{
      pixels(sleeve,4+forward,-4);
      part(forward/2,-6,fast?0.16:0,()=>pixels(runCoat,-4,0));
      pixels(hood,-8+forward,-16);
      part(forward,-5,Math.sin(phase)*0.09+(fast?0.12:0),()=>pixels(scarf,-11,-1));
      const hand=-5-Math.round((fast?3:2)*swing);
      pixels(sleeve,Math.round((hand-5)/2),-4);
      pixels(glove,hand,-3.5+Math.round(swing));
      // The sword and hood stay level, independently of the stride.
      pixels(sword,7+forward,-16);
      pixels(glove,7+forward,-5);
    });
  }
  ctx.translate(0,24);
  ctx.scale(hero?2:-2,2);
  if(hero && pose.strideFrame!==undefined) return run(pose.strideFrame,pose.fast);
  part(0,-Math.round(5*Math.sin(fall)),-fall,()=>{
    // Both feet keep their shape and remain on the floor during a hit.
    for(const side of [1,-1]){
      const x=pose.running?Math.round(4*side*step):side*3;
      const up=Math.round(1.5*Math.max(0,lift*side));
      pixels(hero?boot:foot,x-2,-4-up);
    }
    part(pose.shift??0,-3-Math.round(bob),lean,()=>{
      part(4,-3,Math.atan2(-raise,4+reach),()=>{
        pixels(hero?sleeve:bone,0,-1);
      });
      pixels(hero?coat:ribs,-5,-6);
      part(0,-5,turn,()=>pixels(hero?hood:skull,hero?-8:-7,-11));
      if(hero) pixels(scarf,-11,-6);
      pixels(hero?glove:fist,-6,-3+Math.round(step));
      // Keep sword and hand in the same local coordinate system.
      part(9+reach,-4-raise,blade-lean,()=>{
        pixels(hero?sword:cleaver,-2,hero?-12:-11);
        pixels(hero?glove:fist,-2,-1);
      });
    });
  });
}
