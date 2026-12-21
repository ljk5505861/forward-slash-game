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

export function prepareEnemySheets(textures){
  for(const key of ['woodland','actor-grunt']){
    if(!textures.exists(key))continue;
    const image=textures.get(key).getSourceImage();
    if(image instanceof HTMLCanvasElement)continue; // Reused across scene restarts.
    const canvas=document.createElement('canvas');
    canvas.width=image.width;
    canvas.height=image.height;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,image.width,image.height);
    gradeEnemyPixels(pixels.data,image.width,key==='actor-grunt');
    ctx.putImageData(pixels,0,0);
    textures.remove(key);
    textures.addImage(key,canvas);
  }
}
