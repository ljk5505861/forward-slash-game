import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import createPlayer from '../src/entities/createPlayer.js';
import createEnemy from '../src/entities/createEnemy.js';
import { BALANCE } from '../src/config/balance.js';
import { ENEMIES } from '../src/config/enemies.js';

function fixture(hasArt = true) {
  class Node extends EventEmitter {
    constructor(x,y,width,height,fillColor,fillAlpha = 1){
      super();
      Object.assign(this,{x,y,width,height,fillColor,fillAlpha,scaleX:1,scaleY:1,
        active:true,visible:true,rotation:0,alpha:1,isFilled:true});
    }
    setDepth(v){ this.depth=v; return this; }
    setDisplaySize(w,h){ return this.setScale(w/this.width,h/this.height); }
    setScale(x,y=x){ this.scaleX=x; this.scaleY=y; return this; }
    setOrigin(x,y){ this.originX=x; this.originY=y; return this; }
    setPosition(x,y){ this.x=x; this.y=y; return this; }
    setAlpha(v){ this.alpha=v; return this; }
    setVisible(v){ this.visible=v; return this; }
    setRotation(v){ this.rotation=v; return this; }
    setFlipX(v){ this.flipX=v; return this; }
    setFillStyle(c,a=1){ this.fillColor=c; this.fillAlpha=a; this.isFilled=true; return this; }
    setStrokeStyle(w){ this.isStroked=w>0; return this; }
    setStroke(){ return this; }
    setText(){ return this; }
    add(){ return this; }
    destroy(){ this.active=false; this.emit('destroy'); }
  }
  const scene={
    events:new EventEmitter(), textures:{exists:()=>hasArt},
    add:{
      rectangle:(...args)=>new Node(...args),
      circle:(x,y,r)=>new Node(x,y,r*2,r*2),
      container:(x,y)=>new Node(x,y,0,0),
      text:(x,y)=>new Node(x,y,10,10),
      image:(x,y,key,frame)=>Object.assign(new Node(x,y,48,48),{key,frame}),
    },
    physics:{add:{existing(node){
      node.body={
        setCollideWorldBounds(){},setAllowGravity(){},setImmovable(){},setMaxVelocity(){},
        setSize(w,h){ this.width=w; this.height=h; },
        setOffset(x,y){ this.offset={x,y}; },
      };
    }}},
  };
  return scene;
}

for (const [name,w,h,kind] of [['cozy-combat',192,192,6],['blue-sky-dirt-road',360,640,2],['roadside-props',480,320,6]]) {
  const bytes=readFileSync(new URL(`../src/assets/${name}.png`,import.meta.url));
  assert.equal(bytes.toString('ascii',12,16),'IHDR');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[25]],[w,h,kind]);
}

for (const mode of ['normal','test']) {
  const scene=fixture();
  scene.runMode=mode;
  const y=BALANCE.groundTopY;
  const player=scene.player=createPlayer(scene,BALANCE.player,y);
  assert.equal(player.y+player.height/2,y);
  assert.equal(player.visual.frame,0);
  assert.equal(player.fillAlpha,0);
  player.x+=24;
  player.alpha=0.5;
  scene.events.emit('postupdate');
  assert.deepEqual([player.visual.x,player.visual.alpha],[player.x,0.5]);
  for (const cfg of Object.values(ENEMIES)) {
    const enemy=createEnemy(scene,cfg,player.x+100,y);
    const visual=enemy.visual;
    assert.ok(visual && visual.frame>=1 && visual.frame<=15,cfg.id);
    assert.equal(enemy.y+enemy.height/2,y);
    assert.equal(enemy.body.width,cfg.bodyWidth);
    assert.equal(enemy.isFilled,false);
    assert.equal(visual.flipX,false);
    enemy.setFillStyle(0xff3b1f);
    enemy.x=player.x-20;
    enemy.y-=10;
    enemy.alpha=0.4;
    scene.events.emit('postupdate');
    assert.deepEqual([visual.x,visual.y,visual.alpha,visual.flipX],[enemy.x,enemy.y,0.4,true]);
    assert.equal(enemy.isFilled,true);
    enemy.setFillStyle(enemy.baseColor);
    scene.events.emit('postupdate');
    assert.equal(enemy.isFilled,false);
    enemy.destroy();
    assert.equal(visual.active,false);
    assert.equal(scene.events.listenerCount('postupdate'),1);
  }
  scene.events.emit('shutdown');
  assert.equal(player.visual.active,false);
  assert.equal(scene.events.listenerCount('postupdate'),0);
}

// Drive the scene’s actual camera-render listener at normal walking speed, not a copy of its arithmetic.
const sceneSource=readFileSync(new URL('../src/scenes/GameScene.js',import.meta.url),'utf8');
const begin=sceneSource.indexOf('  createScrollingBackdrop(){');
const end=sceneSource.indexOf('  createGround(){',begin);
assert.ok(begin>=0 && end>begin,'battle must create a moving background');
const BackdropHarness=vm.runInNewContext(`${sceneSource.slice(sceneSource.indexOf('const PATH_STRIP_WIDTH'),sceneSource.indexOf('const updateDebugStatus'))}(class {${sceneSource.slice(begin,end)}})`,{
  Phaser:{Textures:{FilterMode:{NEAREST:1}},Cameras:{Scene2D:{Events:{PRE_RENDER:'cameraprerender'}}},Scenes:{Events:{SHUTDOWN:'shutdown'}}},
  DESIGN_HEIGHT:1280, BALANCE,
});
const camera=new EventEmitter();
camera.scrollX=0;
camera.setBackgroundColor=()=>{};
let filter;
const sprites=[];
const scene=new BackdropHarness();
const events=new EventEmitter();
const add={image(x,y,key){
  const sprite={x,y,key,scrollFactor:1,flipX:false,setFrame(f){this.frame=f;return this;},setVisible(v){this.visible=v;return this;},setOrigin(){return this;},setDepth(){return this;},setScrollFactor(v){this.scrollFactor=v;return this;},
    setDisplaySize(w,h){this.width=w;this.height=h;return this;},setFlipX(f){this.flipX=f;return this;}};
  sprites.push(sprite);
  return sprite;
}};
Object.assign(scene,{events,cameras:{main:camera},add,textures:{exists:()=>true,get:()=>({setFilter(v){filter=v;}})}});
scene.createScrollingBackdrop();
assert.equal(sprites.length,3);
assert.equal(filter,1,'background sampling must preserve pixel edges');
assert.deepEqual(sprites.slice(0,2).map(s=>[s.key,s.scrollFactor,s.width,s.height,s.flipX]),
  [['cozy-path',0,720,1280,false],['cozy-path',0,720,1280,true]]);
for(let frame=0;frame<60;frame++){
  const x=sprites[0].x;
  camera.scrollX+=BALANCE.player.speedX*0.7/60;
  camera.emit('cameraprerender',camera);
  assert.ok(Math.abs((x-sprites[0].x)-BALANCE.player.speedX*0.7/60)<1e-8,'movement must not skip frames then jump four pixels');
}
for (const x of [719.5,720,1439.5,1440]) {
  camera.scrollX=x;
  camera.emit('cameraprerender',camera);
  assert.equal(sprites[1].x-sprites[0].x,720);
  assert.ok(sprites[0].x<=0 && sprites[1].x+720>=720,'two strips must cover the viewport across seams');
  assert.equal(sprites[0].flipX,x>=720&&x<1440,'mirrored edges must meet at tile transitions');
  assert.notEqual(sprites[0].flipX,sprites[1].flipX);
}
const prop=sprites[2];
const screenX=sprite=>sprite.x-camera.scrollX*sprite.scrollFactor;
for(const speed of [1,2]){
  // Track the same strip edge as it switches from the second sprite to the first.
  let previous;
  for(let frame=-3;frame<=3;frame++){
    camera.scrollX=1440+frame*speed*BALANCE.player.speedX*0.7/60;
    camera.emit('cameraprerender',camera);
    assert.ok(prop.visible && prop.x===1500);
    const road=screenX(sprites[frame<0?1:0]);
    const sign=screenX(prop);
    if(previous) assert.ok(Math.abs((road-previous.road)-(sign-previous.sign))<1e-8);
    previous={road,sign};
  }
}
for(const [scroll,frame,worldX] of [[0,0,490],[700,null],[1100,2,1500],[2150,null],[2600,1,3020],[4200,3,4520],[5110,4,5550],[6340,5,6720],[7200,null],[7600,0,8090]]){
  camera.scrollX=scroll;
  camera.emit('cameraprerender',camera);
  assert.equal(prop.visible,frame!==null);
  if(frame!==null) assert.deepEqual([prop.frame,prop.x],[frame,worldX]);
}
assert.equal(sprites.length,3);
events.emit('shutdown');
assert.equal(camera.listenerCount('cameraprerender'),0);
camera.scrollX=0;
scene.createScrollingBackdrop();
assert.deepEqual([sprites[5].frame,sprites[5].x],[0,490]);
assert.equal(camera.listenerCount('cameraprerender'),1);
events.emit('shutdown');
assert.equal(camera.listenerCount('cameraprerender'),0);
assert.match(sceneSource,/physics\.add\.existing\(this\.physicsGround,true\)/);
assert.match(sceneSource,/this\.createScrollingBackdrop\(\)/,'the actual game must attach the backdrop');
assert.doesNotMatch(readFileSync(new URL('../src/styles.css',import.meta.url),'utf8'),/cozy-meadow\.png/);

const fallback=fixture(false);
assert.equal(createPlayer(fallback,BALANCE.player,BALANCE.groundTopY).fillAlpha,1);
assert.equal(createEnemy(fallback,ENEMIES.grunt,500,BALANCE.groundTopY).isFilled,true);
console.log('PASS 01164: all 26 enemy profiles, both modes, sprite sync/telegraphs/cleanup, smooth scrolling backdrop and fallback');
