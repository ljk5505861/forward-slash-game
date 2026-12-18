// Independent pixel layers, facing right. The floor is y=0 and the weapon
// rotates at the mitten. No artwork is sampled from the old combat sheet.
const colors={
  '#':'#10132e', v:'#373e85', d:'#262956', h:'#51599a', b:'#0c0c20',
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
  ctx.translate(0,24);
  ctx.scale(hero?2:-2,2);
  part(0,-Math.round(5*Math.sin(fall)),-fall,()=>{
    // Both feet keep their shape and remain on the floor during a hit.
    for(const side of [1,-1]){
      const x=pose.running?Math.round(4*side*step):side*3;
      const up=Math.round(1.5*Math.max(0,lift*side));
      pixels(hero?boot:foot,x-2,-4-up);
    }
    part(0,-3-Math.round(bob),lean,()=>{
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
