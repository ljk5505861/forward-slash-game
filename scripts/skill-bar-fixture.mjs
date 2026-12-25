globalThis.window??={};
const canvasContext={fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray([0,0,0,255])};},putImageData(){},createImageData(){return {data:new Uint8ClampedArray(4)};},clearRect(){}};
globalThis.document??={documentElement:{style:{}},createElement:()=>({getContext:()=>canvasContext,style:{}})};
globalThis.navigator??={userAgent:'iPhone Safari',appVersion:'OS 18_0'};
globalThis.HTMLCanvasElement??=class {};
globalThis.Image??=class { set src(_value){ setTimeout(()=>this.onload?.(),0); } };

await import('../src/skills/handlers/index.js');
const { default: SkillBar } = await import('../src/ui/SkillBar.js');

function node(type,x=0,y=0,text=''){
  return {type,x,y,text,width:120,height:40,children:[],handlers:{},depth:0,destroyed:false,interactive:false,originX:0.5,originY:0.5,
    texture:{key:type},frame:{name:null},setFrame(name){this.frame.name=name;return this;},setTexture(key){this.texture.key=key;return this;},setAlpha(v){this.alpha=v;return this;},setDisplaySize(w,h){this.width=w;this.height=h;return this;},setOrigin(x=0.5,y=x){this.originX=x; this.originY=y; return this;},setScrollFactor(){return this;},setDepth(v){this.depth=v;return this;},setStrokeStyle(w,color){this.strokeWidth=w;this.strokeColor=color;return this;},setFillStyle(color,alpha){this.fillColor=color;this.fillAlpha=alpha;return this;},setVisible(v){this.visible=v;return this;},setMask(v){this.mask=v;return this;},setText(v){this.text=v;return this;},
    setInteractive(shape,contains){this.interactive=true; if(shape?.useHandCursor){ this.hitArea={x:0,y:0,width:this.width,height:this.height}; this.hitAreaCallback=(area,localX,localY)=>localX>=area.x&&localY>=area.y&&localX<=area.x+area.width&&localY<=area.y+area.height; } else { this.hitArea=shape; this.hitAreaCallback=contains; } return this;},disableInteractive(){this.interactive=false;return this;},
    on(event,fn){this.handlers[event]=fn;return this;},removeAllListeners(){this.handlers={};return this;},destroy(){this.destroyed=true;return this;},
    createGeometryMask(){return {destroy(){this.destroyed=true;}};},add(items){(Array.isArray(items)?items:[items]).forEach(item=>this.children.push(item));return this;},
    getBounds(){return {x:this.x-this.width/2,y:this.y-this.height/2,width:this.width,height:this.height};}
  };
}
function textNode(x,y,text,style){ const n=node('text',x,y,text); n.height=String(text).split('\n').length*((parseInt(style?.fontSize)||20)+(style?.lineSpacing||0)); n.width=style?.wordWrap?.width||120; return n; }
function makeScene({changeCount=1,getData=true}={}){
  const calls={show:0,pause:0,resume:0};
  const cache=new Map();
  const textures={
    cache,
    exists:key=>cache.has(key),
    get:()=>({getSourceImage:()=>({width:3,height:1})}),
    createCanvas(key){
      const ctx={
        drawImage(){},
        getImageData:()=>({data:new Uint8ClampedArray([200,145,90,255,100,70,45,220,51,48,65,255])}),
        putImageData(pixels){cache.set(key,Array.from(pixels.data));}
      };
      return {getContext:()=>ctx,refresh(){}};
    }
  };
  const scene={textures,playerData:{skills:[{id:'myriad_afterimage',level:1},{id:'fireball',level:1}],hp:100,myriadAfterimageSkillId:'normal_attack',myriadAfterimageChangeCount:changeCount},
    getGameplayTime:()=>1000, player:{x:10,y:20}, time:{delayedCall(){return {remove(){}};}}, upgradeSystem:null,
    beginGameplayPause(){calls.pause+=1;}, resumeModalFlow(){calls.resume+=1; this.runState='RUNNING';}, floatText(){},
    add:{image:(x,y,key,frame)=>node(key,x,y).setFrame(frame),rectangle:(x,y,w,h)=>{const n=node('rect',x,y); n.width=w; n.height=h; return n;}, text:textNode, container:(x,y)=>node('container',x,y)},
    upgradePanel:{last:null,show(config){calls.show+=1; this.last=config;},hide(){this.last=null;}}
  };
  scene.skillSystem={cooldowns:new Map(),passiveState:{},getData(id){return getData&&scene.playerData.skills.some(skill=>skill.id===id)?{}:null;},getLevel(id){return scene.playerData.skills.find(skill=>skill.id===id)?.level||0;},scene};
  return {scene,calls};
}
export { SkillBar, makeScene };
