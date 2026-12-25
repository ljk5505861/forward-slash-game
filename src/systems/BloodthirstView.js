// Draw only the current animation cell. The Canvas renderer ignores sprite tints.
export function createBloodthirstView(scene) {
  const player = scene.player;
  const maskKey = 'bloodthirst-hero-mask';
  const streams = [];
  let mask, frame, layers, trail;

  function syncGlow(hero, fill, edge) {
    const cell = hero.frame;
    if (!mask) {
      mask = scene.textures.createCanvas(maskKey, cell.cutWidth, cell.cutHeight);
      layers = [[-2,0],[2,0],[0,-2],[0,2],[0,0]].map(([dx,dy]) => ({
        dx, dy, image: scene.add.image(hero.x,hero.y,maskKey)
      }));
    }
    if (frame !== cell) {
      const ctx = mask.getContext();
      ctx.clearRect(0,0,mask.width,mask.height);
      ctx.drawImage(cell.source.image,cell.cutX,cell.cutY,cell.cutWidth,cell.cutHeight,0,0,mask.width,mask.height);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#ff1638';
      ctx.fillRect(0,0,mask.width,mask.height);
      ctx.globalCompositeOperation = 'source-over';
      mask.refresh();
      frame = cell;
    }
    for (const {image,dx,dy} of layers) {
      const rim = dx || dy;
      image.setPosition(hero.x+dx,hero.y+dy).setDepth(hero.depth+(rim ? -.1 : .2))
        .setOrigin(hero.originX,hero.originY).setScale(hero.scaleX,hero.scaleY)
        .setRotation(hero.rotation).setFlip(hero.flipX,hero.flipY)
        .setVisible(hero.visible).setAlpha(hero.alpha*(rim ? edge : fill));
    }
  }

  function drawStream(a,u) {
    const dx = player.x-a.x, dy = player.y+9*player.scaleY-a.y;
    const size = Math.min(1,(1-u)*8+.1);
    let x=a.x+dx*Math.max(0,u-.37), y=a.y+dy*Math.max(0,u-.37);
    for (let i=1;i<=12;i++) {
      const f=i/12, t=Math.max(0,u-.37*(1-f));
      const nx=a.x+dx*t, ny=a.y+dy*t;
      trail.lineStyle(5*f*size,0x560c21,.70*f).lineBetween(x,y,nx,ny);
      trail.lineStyle(3.2*f*size,0xa0102a,.9*f).lineBetween(x,y,nx,ny);
      x=nx;
      y=ny;
    }
    trail.fillStyle(0x640a24,.88).fillCircle(x,y,4*size);
    trail.fillStyle(0xaa1229,1).fillCircle(x,y,3*size);
    trail.fillStyle(0xce3440,.9).fillCircle(x,y,1.3*size);
  }

  function render(now,boost,low,age) {
    trail?.clear();
    let flash=0;
    while (streams.length && now-streams[0].time>530) streams.shift();
    for (const a of streams) {
      const u=(now-a.time)/383;
      if (u<=1) drawStream(a,u);
      else flash=Math.max(flash,1-(u-1)*3);
    }
    if (!boost && !flash) {
      layers?.forEach(({image})=>image.setVisible(false));
      return;
    }
    const beat=low ? (.5+.5*Math.cos(age*.009))**3 : .22+.13*Math.cos(age*.006);
    const fill=(boost ? (low ? .144+.18*beat : .052+.06*beat) : 0)+flash*(low ? .084 : .05);
    const edge=boost ? (low ? .252+.288*beat : .085+.09*beat) : flash*.08;
    syncGlow(player.visual,fill,edge);
  }

  return {
    render,
    returnBlood(x,y,time) {
      trail ??= scene.add.graphics().setDepth(21.8);
      streams.push({x,y,time});
    },
    destroy() {
      streams.length=0;
      trail?.destroy();
      layers?.forEach(({image})=>image.destroy());
      if (mask) scene.textures.remove(maskKey);
    }
  };
}
