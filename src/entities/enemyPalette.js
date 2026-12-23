// The warrior sheet and woodland costumes share the same mauve shadow ramp.
// Regrade once at load time, before animation frames and weapon layers are cut.
export function gradeEnemyPixels(data,width,warrior){
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3]) continue;
    const r=data[i],g=data[i+1],b=data[i+2];
    const pixel=i/4;
    // Woodland uses three consecutive 240x200 tiles per costume, eight across.
    const group=warrior?0:Math.floor((Math.floor(pixel/width/200)*8+Math.floor(pixel%width/240))/3);
    let red=1.32*r-75,green=1.31*g-44,blue=1.27*b-56;
    if(b>=g+5 && r-g<46){
      // Neutral steel and cool cloth. Preserve the luminance of metal highlights.
      const l=1.24*g-49;
      red=l; green=l+2; blue=l+6;
    }else if((group===1 || group===2) && r-g<33 && g>b){
      // Olive fabric and leather satchels.
      red=g*.91-35; green=g-38; blue=b*.72-35;
    }else if(group===14 && r-g>45 && g-b>14){
      red+=21; green+=4; blue-=12;
    }else if(group===3 && g>145 && g-b<19 && r-g<52){
      red=g*1.18; green=g*1.16; blue=g*1.13;
    }else if(group===5 && r-g>50){
      red+=14; green+=2; blue-=22;
    }else if(r-g>52 && r>210){
      red+=17; blue+=8;
    }else if(r-g>62 && b>=g-5){
      green-=18; blue-=6;
    }else if(b>g){
      blue=Math.min(blue,green*.78);
    }
    data[i]=Math.max(28,red);
    data[i+1]=Math.max(20,green);
    data[i+2]=Math.max(17,blue);
  }
}

// Keep the hood blue even in shadow, with separate ramps for steel and leather.
export function gradeHeroPixels(data){
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const r=data[i],g=data[i+1],b=data[i+2];
    if(r>b+25){
      // Vermilion scarf, brass guard and amber eyes.
      data[i]=r*1.22-24;
      data[i+1]=g*1.14-27;
      data[i+2]=b*.91-12;
    }else if(b-g>32 && b-r>26){
      data[i]=Math.max(15,g*.61-19);
      data[i+1]=Math.max(25,g*1.24-34);
      data[i+2]=b*1.15-29;
    }else if(g>=92){
      const steel=g*1.19-23;
      data[i]=steel;
      data[i+1]=steel+6;
      data[i+2]=steel+10;
    }else{
      const shade=Math.max(15,g*.99-8);
      data[i]=shade+(r>g+5?9:0);
      data[i+1]=shade;
      data[i+2]=shade+(b>r+15?10:2);
    }
  }
}

export function prepareHeroSheet(textures){
  prepareSheet(textures,'duel-hero',gradeHeroPixels);
}

export function prepareEnemySheets(textures){
  for(const key of ['woodland','actor-grunt']){
    prepareSheet(textures,key,(pixels,width)=>gradeEnemyPixels(pixels,width,key==='actor-grunt'));
  }
}

function prepareSheet(textures,key,grade){
  if(!textures.exists(key))return;
  const image=textures.get?.(key)?.getSourceImage?.();
  if(!image || image instanceof HTMLCanvasElement)return; // Reused across scene restarts.
  const canvas=document.createElement('canvas');
  canvas.width=image.width;
  canvas.height=image.height;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0);
  const pixels=ctx.getImageData(0,0,image.width,image.height);
  grade(pixels.data,image.width);
  ctx.putImageData(pixels,0,0);
  textures.remove(key);
  textures.addImage(key,canvas);
}
