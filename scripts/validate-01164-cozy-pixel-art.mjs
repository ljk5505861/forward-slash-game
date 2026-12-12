import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import createPlayer from '../src/entities/createPlayer.js';
import createEnemy, { syncEnemyUi } from '../src/entities/createEnemy.js';
import { BALANCE } from '../src/config/balance.js';
import { ENEMIES } from '../src/config/enemies.js';
import GameSpeedSystem from '../src/systems/GameSpeedSystem.js';
import { applyEnemyCold } from '../src/systems/EnemyColdControl.js';
import World from '../node_modules/phaser/src/physics/arcade/World.js';
import Body from '../node_modules/phaser/src/physics/arcade/Body.js';
import StaticBody from '../node_modules/phaser/src/physics/arcade/StaticBody.js';

// Phaser's depth component imports device detection; only the DOM is stubbed.
globalThis.window??={};
const canvasContext={fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray([0,0,0,255])};},putImageData(){},createImageData(){return {data:new Uint8ClampedArray(4)};},clearRect(){}};
globalThis.document??={documentElement:{style:{}},createElement:()=>({getContext:()=>canvasContext,style:{}})};
globalThis.HTMLCanvasElement??=class {};
globalThis.Image??=class { set src(_value){ setTimeout(()=>this.onload?.(),0); } };
const {default:Depth}=await import('../node_modules/phaser/src/gameobjects/components/Depth.js');
const {default:DisplayList}=await import('../node_modules/phaser/src/gameobjects/DisplayList.js');
const {default:EnemyBehaviorManager}=await import('../src/enemies/behaviors/EnemyBehaviorManager.js');
const {default:StageSystem}=await import('../src/systems/StageSystem.js');

await import('../src/config/gameConfig.js');
const {default:GameScene}=await import('../src/scenes/GameScene.js');
const {default:MovementSystem}=await import('../src/systems/MovementSystem.js');
const {default:TargetingSystem}=await import('../src/systems/TargetingSystem.js');
const {default:PlayerHealthBar}=await import('../src/ui/PlayerHealthBar.js');
const {default:Camera}=await import('../node_modules/phaser/src/cameras/2d/Camera.js');
const {default:CameraManager}=await import('../node_modules/phaser/src/cameras/2d/CameraManager.js');
const {default:CanvasRenderer}=await import('../node_modules/phaser/src/renderer/canvas/CanvasRenderer.js');
const {default:ImageCanvasRenderer}=await import('../node_modules/phaser/src/gameobjects/image/ImageCanvasRenderer.js');
const {default:TransformMatrix}=await import('../node_modules/phaser/src/gameobjects/components/TransformMatrix.js');

function fixture(hasArt = true) {
  const displayList=new DisplayList({sys:{events:new EventEmitter()}});
  let sortRequests=0;
  const queueDepthSort=displayList.queueDepthSort.bind(displayList);
  displayList.queueDepthSort=()=>{ sortRequests++; queueDepthSort(); };
  class Node extends EventEmitter {
    constructor(x,y,width,height,fillColor,fillAlpha = 1){
      super();
      Object.assign(this,{x,y,width,height,fillColor,fillAlpha,scaleX:1,scaleY:1,
        active:true,visible:true,rotation:0,alpha:1,isFilled:true,
        angle:0,displayOriginX:width/2,displayOriginY:height/2});
      this.displayList=displayList;
      displayList.list.push(this);
    }
    setDepth(v){ return Depth.setDepth.call(this,v); }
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
  Node.prototype._depth=Depth._depth;
  Object.defineProperty(Node.prototype,'depth',Depth.depth);
  const scene={
    displayList, get sortRequests(){ return sortRequests; },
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

// Run the normal scene ordering with real Phaser physics and the real depth
// setter/DisplayList. Render between frames just as Systems.render does.
for (const [speed,renderFps] of [[1,60],[2,60],[1,120],[2,120]]) {
  const scene=fixture();
  scene.runMode='normal';
  scene.events.setMaxListeners(0);
  const world=new World({sys:{scale:{width:10000,height:1280}}},{fps:60,width:10000,height:1280,useTree:false});
  scene.physics.world=world;
  scene.physics.add.existing=node=>{ node.body=new Body(world,node); world.add(node.body); };
  scene.events.on('postupdate',()=>world.postUpdate());
  const clock=new GameSpeedSystem(scene);
  clock.setSpeed(speed);
  const player=scene.player=createPlayer(scene,BALANCE.player,BALANCE.groundTopY);
  player.body.setVelocityX(80);
  player.body.setAllowGravity(false);
  const enemies=Array.from({length:10},(_,i)=>createEnemy(scene,ENEMIES.grunt,600+i*200,BALANCE.groundTopY));
  for(const enemy of enemies) enemy.body.setVelocityX(-97);
  const actors=[player,...enemies];
  const startXs=actors.map(actor=>actor.x);
  const requests=scene.sortRequests;
  scene.displayList.depthSort();
  const delta=1000/renderFps;
  let sortFrames=0, movingFrames=0;
  for(let frame=0;frame<renderFps;frame++){
    const previousX=enemies[0].x;
    clock.advance(delta);
    world.update(frame*delta,delta);
    scene.events.emit('postupdate');
    for(const actor of actors){
      assert.equal(actor.visual.x,actor.x,'sprite must follow the committed physics position');
      assert.equal(actor.visual.y,actor.y);
    }
    if(scene.displayList.sortChildrenFlag) sortFrames++;
    if(enemies[0].x!==previousX) movingFrames++;
    scene.displayList.depthSort();
  }
  assert.equal(scene.sortRequests-requests,0,`stable sprites at ${speed}× / ${renderFps} Hz must not queue depth sorts`);
  assert.equal(sortFrames,0);
  assert.equal(movingFrames,Math.min(renderFps,60*speed));
  assert.ok(Math.abs(player.x-startXs[0]-80*speed)<1e-6);
  assert.ok(Math.abs(enemies[0].x-startXs[1]+97*speed)<1e-6);

  const enemy=enemies[0];
  enemy.setDepth(25);
  player.setDepth(26);
  scene.displayList.depthSort();
  const beforeChange=scene.sortRequests;
  scene.events.emit('postupdate');
  assert.equal(scene.sortRequests,beforeChange+2,'changed depths still queue a sort');
  assert.equal(enemy.visual.depth,25.5);
  assert.equal(player.visual.depth,27);
  assert.ok(scene.displayList.sortChildrenFlag);
  scene.displayList.depthSort();
  assert.ok(scene.displayList.list.indexOf(enemy.visual)<scene.displayList.list.indexOf(player.visual));
  enemy.isDefeated=true;
  enemy.alpha=0.25;
  enemy.rotation=0.4;
  enemy.scaleX=0.8;
  enemy.setFillStyle(0xff3b1f);
  scene.events.emit('postupdate');
  assert.equal(enemy.visual.visible,true); // death fade remains visible while active
  assert.equal(enemy.visual.alpha,0.25);
  assert.equal(enemy.visual.rotation,0.4);
  assert.equal(enemy.isFilled,true);
  enemy.visible=false;
  scene.events.emit('postupdate');
  assert.equal(enemy.visual.visible,false);
  enemy.visible=true;
  enemy.setFillStyle(enemy.baseColor);
  enemy.x=player.x-10;
  scene.events.emit('postupdate');
  assert.equal(enemy.visual.visible,true);
  assert.equal(enemy.visual.flipX,true);
  assert.equal(enemy.isFilled,false);
  assert.equal(scene.sortRequests,beforeChange+2);
  for(const enemy of enemies) enemy.destroy();
  scene.events.emit('shutdown');
  assert.equal(scene.events.listenerCount('postupdate'),1); // only the physics listener
  assert.ok(actors.every(actor=>!actor.visual.active));
  world.destroy();
  console.log(`PASS moving actors at ${speed}× / ${renderFps} Hz: ${movingFrames} moving frames, ${sortFrames} redundant full-list sorts`);
}

// Ordinary-mode spawn and approach, with Phaser's actual fixed-step world.
function walkingScene(speed,mode='normal') {
  const scene=fixture();
  scene.runMode=mode;
  scene.balance=BALANCE;
  scene.enemies=[];
  scene.events.setMaxListeners(0);
  const world=new World({sys:{scale:{width:10000,height:1280}}},{fps:60,width:10000,height:1280,useTree:false});
  scene.physics.world=world;
  scene.physics.add.existing=node=>{ node.body=new Body(world,node); world.add(node.body); };
  scene.events.on('postupdate',()=>world.postUpdate());
  const clock=new GameSpeedSystem(scene);
  scene.getGameSpeed=()=>clock.speed;
  scene.getGameplayTime=()=>clock.gameplayTimeMs;
  scene.isGameplayPaused=()=>!!scene.paused;
  clock.setSpeed(speed);
  scene.player={x:60,y:BALANCE.groundTopY-40};
  scene.targeting={isEnemyFullyInsideViewport:()=>true,shouldRecycleEnemyLeft:()=>false};
  scene.combatSystem={getPlayerAttackTarget:()=>scene.player};
  scene.enemyBehaviors=new EnemyBehaviorManager(scene);
  const stage=new StageSystem(scene);
  for(let i=0;i<10;i++) stage.spawn('grunt',700+i*60);
  scene.enemyBehaviors.update(0);
  let elapsed=0;
  function tick(delta,afterApproach){
    elapsed+=delta;
    world.update(elapsed,delta);
    const steps=world.stepsLastFrame;
    const time=clock.advance(delta,scene.paused);
    if(!scene.paused) scene.enemyBehaviors.update(time);
    afterApproach?.();
    scene.enemies.forEach(syncEnemyUi);
    scene.events.emit('postupdate',elapsed,delta);
    scene.displayList.depthSort();
    return steps;
  }
  return {scene,world,clock,tick};
}

const motionSamples=[];
for(const speed of [1,1.5,2]){
  for(const fps of [60,120]){
    for(const jitter of [false,true]){
      const {scene,world,tick}=walkingScene(speed);
      const deltaFor=i=>1000/fps*(jitter?[0.82,1.18,0.94,1.06][i%4]:1);
      for(let i=0;i<8;i++) tick(deltaFor(i));
      const enemy=scene.enemies[0], startX=enemy.x, startVisualX=enemy.visual.x;
      let maxBodyError=0,maxVisualError=0,maxOffset=0,maxUiError=0;
      const stepCounts={};
      for(let i=0;i<fps;i++){
        const delta=deltaFor(i), beforeX=enemy.x,beforeVisualX=enemy.visual.x;
        const steps=tick(delta);
        stepCounts[steps]=(stepCounts[steps]||0)+1;
        const expected=-enemy.speed*speed*delta/1000;
        maxBodyError=Math.max(maxBodyError,Math.abs(enemy.x-beforeX-expected));
        maxVisualError=Math.max(maxVisualError,Math.abs(enemy.visual.x-beforeVisualX-expected));
        for(const actor of scene.enemies){
          maxOffset=Math.max(maxOffset,Math.abs(actor.visual.x-actor.x));
          maxUiError=Math.max(maxUiError,Math.abs(actor.nameText.x-actor.visual.x),Math.abs(actor.levelText.x-actor.visual.x),
            Math.abs(actor.hpBarBg.x-actor.visual.x),Math.abs(actor.hpBar.x+actor.width/2-actor.visual.x),
            Math.abs(actor.statusIndicatorContainer.x+actor.width/2-actor.visual.x));
        }
      }
      assert.ok(Math.abs(enemy.x-startX+enemy.speed*speed)<1e-6,'gameplay distance must remain exact');
      assert.ok(Math.abs(enemy.visual.x-startVisualX+enemy.speed*speed)<1e-6,'display distance over a complete cycle must remain exact');
      motionSamples.push({speed,fps,jitter,stepCounts,maxBodyError,maxVisualError,maxOffset,maxUiError});
      scene.enemies.forEach(actor=>actor.destroy());
      assert.equal(scene.events.listenerCount('postupdate'),1);
      world.destroy();
    }
  }
}
for(const sample of motionSamples){
  console.log('WALK',JSON.stringify(sample));
  if(sample.speed>1){
    assert.ok(sample.maxOffset<=120/60+1e-6,'interpolation stays within one physics step');
  }
}
for(const sample of motionSamples){
  if(sample.speed>1){
    assert.ok(sample.maxVisualError<1e-6,'accelerated walking must move uniformly for each render delta');
    assert.ok(sample.maxUiError<1e-6,'attached UI must stay with the walking sprite');
  }
}

// Interrupt continuous walks at their real post-update boundary.
{
  const {scene,world,clock,tick}=walkingScene(1.5,'test');
  const enemy=scene.enemies[0];
  const delta=1000/120;
  function warmWalk(){
    let maxOffset=0;
    for(let i=0;i<8;i++){
      tick(delta);
      maxOffset=Math.max(maxOffset,Math.abs(enemy.visual.x-enemy.x));
    }
    assert.ok(maxOffset>0 && maxOffset<=enemy.speed/60+1e-6);
  }
  function atBody(){
    assert.equal(enemy.visual.x,enemy.x);
    assert.equal(enemy.visual.y,enemy.y);
    if(!enemy.isDefeated) assert.equal(enemy.nameText.x,enemy.x);
  }
  warmWalk();
  // A real body reset with its old velocity restored is still a teleport.
  tick(delta,()=>{ enemy.body.reset(enemy.x+100,enemy.y); enemy.body.setVelocityX(-enemy.speed); });
  atBody();
  warmWalk();
  tick(delta,()=>{ enemy.isKnockbackActive=true; enemy.body.reset(enemy.x+20,enemy.y-8); });
  atBody();
  tick(delta,()=>{ enemy.isKnockbackActive=false; enemy.body.reset(enemy.x,BALANCE.groundTopY-enemy.height/2); });
  warmWalk();
  tick(delta,()=>{ enemy.isCharging=true; enemy.body.setVelocityX(-enemy.speed*2); });
  atBody();
  enemy.isCharging=false;
  warmWalk();
  tick(delta,()=>enemy.body.setVelocityX(0));
  atBody();
  warmWalk();
  // The production freezing path cancels velocity and cannot leave a trailing sprite.
  tick(delta,()=>applyEnemyCold(enemy,{now:scene.getGameplayTime(),data:{normalFreezeStacks:1,normalFreezeMs:120,coldDurationMs:120}}));
  assert.equal(enemy.body.velocity.x,0);
  atBody();
  tick(delta);
  atBody();
  enemy.coldSources.clear();
  warmWalk();
  tick(delta,()=>{ enemy.gravityReversalState={}; enemy.body.enable=false; enemy.y-=15; });
  atBody();
  delete enemy.gravityReversalState;
  enemy.body.enable=true;
  enemy.body.reset(enemy.x,BALANCE.groundTopY-enemy.height/2);
  warmWalk();
  scene.paused=true;
  clock.advance(0,true);
  tick(delta);
  atBody();
  scene.paused=false;
  clock.advance(0,false);
  warmWalk();
  clock.setSpeed(2);
  tick(delta);
  atBody();
  warmWalk();
  clock.setSpeed(1);
  tick(delta);
  atBody();

  // Real Arcade world-bound collision while the approach asks to move left.
  clock.setSpeed(2);
  scene.player.x=-1000;
  enemy.body.setCollideWorldBounds(true);
  enemy.body.reset(22,enemy.y);
  for(let i=0;i<8;i++) tick(delta);
  assert.equal(enemy.body.position.x,world.bounds.left);
  assert.equal(enemy.body.blocked.left,true);
  atBody();

  // Elite and boss movement stay on the committed coordinates at high speed.
  for(const id of ['elite','boss']){
    const actor=createEnemy(scene,ENEMIES[id],1000,BALANCE.groundTopY);
    scene.enemies.push(actor);
    for(let i=0;i<8;i++) {
      tick(delta);
      assert.equal(actor.visual.x,actor.x);
    }
  }
  // Fade stays at the body even when the UI has been removed.
  enemy.isDefeated=true;
  enemy.body.enable=false;
  enemy.alpha=0.4;
  scene.enemies=scene.enemies.filter(actor=>actor!==enemy);
  for(const node of [enemy.hpBarBg,enemy.hpBar,enemy.nameText,enemy.levelText,enemy.statusIndicatorContainer]){
    node.destroy();
    node.setPosition=()=>assert.fail('do not reposition destroyed UI during fade');
  }
  tick(delta);
  atBody();
  assert.equal(enemy.visual.alpha,0.4);
  enemy.destroy();
  scene.enemies.forEach(actor=>actor.destroy());
  assert.equal(scene.events.listenerCount('postupdate'),1);
  world.destroy();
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

// Drive production walking, the actual CameraManager / Camera follow and
// CanvasRenderer.render + batchSprite. The context records image transforms,
// without pretending to measure the phone's Canvas rasterization or FPS.
function cameraWalkingScene(speed,startScroll=1320){
  const scene=fixture();
  scene.runMode='normal';
  scene.balance=BALANCE;
  scene.playerData={weaponId:'training_sword',hp:100,maxHp:100};
  scene.targeting={nearestAhead:()=>null};
  scene.getGameSpeed=()=>clock.speed;
  scene.getGameplayTime=()=>clock.gameplayTimeMs;
  scene.isGameplayPaused=()=>!!scene.paused;
  const worldWidth=BALANCE.stageWorldWidth;
  const world=new World({sys:{scale:{width:worldWidth,height:1280}}},{fps:60,width:worldWidth,height:1280,useTree:false,gravity:{y:1800}});
  scene.physics.world=world;
  scene.physics.add.existing=(node,isStatic)=>{
    if(isStatic){
      Object.assign(node,{displayWidth:node.width,displayHeight:node.height,originX:0.5,originY:0.5});
      node.body=new StaticBody(world,node);
    } else node.body=new Body(world,node);
    world.add(node.body);
  };
  scene.events.on('postupdate',()=>world.postUpdate());
  const clock=new GameSpeedSystem(scene);
  clock.setSpeed(speed);
  const camera=new Camera(0,0,720,1280);
  camera.setBounds(0,0,worldWidth,1280);
  const manager=Object.create(CameraManager.prototype);
  Object.assign(manager,{scene,main:camera,cameras:[camera]});
  scene.cameras=manager;
  scene.textures.get=()=>({setFilter(){}});
  const allImages=[];
  const createImage=scene.add.image;
  scene.add.image=(x,y,key,index)=>{
    const image=createImage(x,y,key,index);
    const [width,height]=key==='cozy-path'?[360,640]:key==='roadside-props'?[160,160]:[48,48];
    Object.assign(image,{width,height,displayOriginX:width/2,displayOriginY:height/2,
      scrollFactorX:1,scrollFactorY:1,flipX:false,flipY:false,blendMode:0,renderCanvas:ImageCanvasRenderer,willRender:()=>image.visible && image.active,
      frame:{index,canvasData:{x:0,y:0},cutWidth:width,cutHeight:height,realWidth:width,realHeight:height,x:0,y:0,
        source:{resolution:1,scaleMode:1,image:{key,image}}}});
    image.setOrigin=(ox,oy=ox)=>{image.displayOriginX=ox*width;image.displayOriginY=oy*height;return image;};
    image.setScrollFactor=(v)=>{image.scrollFactorX=image.scrollFactorY=v;return image;};
    image.setFrame=(v)=>{image.frame.index=v;return image;};
    allImages.push(image);
    return image;
  };
  GameScene.prototype.createScrollingBackdrop.call(scene);
  GameScene.prototype.createGround.call(scene);
  const player=scene.player=createPlayer(scene,{...BALANCE.player,startX:startScroll+720*BALANCE.camera.playerScreenAnchorX},BALANCE.groundTopY);
  world.addCollider(player,scene.physicsGround);
  GameScene.prototype.configurePlayerCamera.call(scene);
  scene.playerHealthBar=new PlayerHealthBar(scene);
  const movement=new MovementSystem(scene);
  movement.update(0);
  const hud=scene.add.image(50,18,'hud').setScrollFactor(0);
  const drawn=new Map();
  const targeting=new TargetingSystem(scene), probe={active:true,hp:1,width:20,x:0};
  let activeMatrix, renderedScroll=0, elapsed=0;
  const context={save(){},restore(){},fillRect(){},transform(){},
    setTransform(...matrix){activeMatrix=matrix;},
    drawImage(source,_sx,_sy,_sw,_sh,x,y,width){
      const [a,, , ,e]=activeMatrix;
      drawn.set(source.image,{anchor:e,left:Math.min(e+a*x,e+a*(x+width))});
      if(source.image===scene.player.visual) {
        const bar=scene.playerHealthBar;
        assert.ok(Math.abs(bar.bg.x-renderedScroll-e-(player.body.center.x-player.x))<0.02);
        probe.x=camera.scrollX+9.75;
        assert.equal(targeting.isEnemyFullyInsideViewport(probe,0),false);
        assert.equal(targeting.getEnemyRightRespawnX(probe,80,0),camera.worldView.right+90);
        assert.ok(Math.abs(camera.getWorldPoint(360,300).x-360-camera.scrollX)<0.02);
      }
      // The public gameplay camera must remain the actual follow result even while painting.
      assert.ok(Math.abs(camera.scrollX-camera.clampX(player.x-720*BALANCE.camera.playerScreenAnchorX))<1e-6);
      assert.equal(camera.worldView.x,camera.scrollX);
    }
  };
  scene.sys={context};
  const renderer={game:{scene:{customViewports:false}},drawCount:0,blendModes:['source-over'],
    _tempMatrix1:new TransformMatrix(),_tempMatrix2:new TransformMatrix(),
    emit(_event,_scene,renderCamera){renderedScroll=renderCamera.scrollX;},
    render:CanvasRenderer.prototype.render,batchSprite:CanvasRenderer.prototype.batchSprite};
  const list={getChildren:()=>allImages};
  function tick(delta){
    elapsed+=delta;
    world.update(elapsed,delta);
    const steps=world.stepsLastFrame;
    if(steps) assert.equal(player.body.velocity.y,0,'the production ground collision must hold the player at walking height');
    const time=clock.advance(delta,scene.paused);
    if(scene.paused) player.body.setVelocityX(0);else {
      movement.update(time);
      scene.enemyBehaviors?.update(time);
    }
    scene.enemies?.forEach(syncEnemyUi);
    scene.playerHealthBar.update();
    scene.events.emit('postupdate',elapsed,delta);
    drawn.clear();
    const barXs=scene.playerHealthBar.nodes.map(node=>node.x);
    const playerX=player.visual.x;
    const sortRequests=scene.sortRequests;
    manager.render(renderer,list);
    assert.equal(player.visual.x,playerX);
    assert.deepEqual(scene.playerHealthBar.nodes.map(node=>node.x),barXs);
    assert.equal(scene.sortRequests,sortRequests,'backdrop draw must not queue any additional depth sorts');
    assert.ok(camera.renderList.includes(hud) && camera.renderList.includes(player.visual));
    assert.ok(Math.abs(camera.scrollX-camera.clampX(player.x-720*BALANCE.camera.playerScreenAnchorX))<1e-6);
    assert.equal(camera.worldView.x,camera.scrollX);
    assert.ok(Math.abs(camera.getWorldPoint(360,300).x-360-camera.scrollX)<0.02);
    assert.ok(Math.abs(drawn.get(hud).anchor-50)<0.02);
    const tile=Math.floor(renderedScroll/720);
    for(let i=0;i<2;i++){
      const strip=allImages[i];
      assert.ok(Math.abs(drawn.get(strip).left-((tile+i)*720-renderedScroll))<0.02);
      assert.equal(strip.flipX,!!((tile+i)&1));
    }
    const prop=allImages[2];
    if(drawn.has(prop)&&prop.visible){
      assert.ok(Math.abs(drawn.get(prop).anchor-(prop.x-renderedScroll))<0.02);
    }
    return {scroll:renderedScroll,steps,playerScreen:drawn.get(player.visual).anchor,signDrawn:prop.visible&&drawn.has(prop)&&prop.x===1500};
  }
  return {scene,world,clock,camera,manager,tick,drawn,allImages};
}
const cameraSamples=[];
for(const speed of [1,1.5,2]){
  for(const fps of [60,120]){
    for(const jitter of [false,true]){
      const {scene,world,camera,manager,tick}=cameraWalkingScene(speed);
      const deltaFor=i=>1000/fps*(jitter?[0.82,1.18,0.94,1.06][i%4]:1);
      let previous;
      for(let i=0;i<8;i++) previous=tick(deltaFor(i));
      const startScroll=previous.scroll,startX=scene.player.x,velocity=scene.player.body.velocity.x;
      let maxLogicError=0,maxRenderError=0,maxPlayerScreenError=0,previousLogic=camera.scrollX;
      const stepCounts={};
      let signBeforeSeam=false,signAfterSeam=false;
      for(let i=0;i<fps;i++){
        const delta=deltaFor(i);
        const sample=tick(delta);
        if(sample.signDrawn) {
          if(sample.scroll<1440) signBeforeSeam=true;
          else signAfterSeam=true;
        }
        const expected=velocity*speed*delta/1000;
        maxLogicError=Math.max(maxLogicError,Math.abs(camera.scrollX-previousLogic-expected));
        maxRenderError=Math.max(maxRenderError,Math.abs(sample.scroll-previous.scroll-expected));
        maxPlayerScreenError=Math.max(maxPlayerScreenError,Math.abs(sample.playerScreen-720*BALANCE.camera.playerScreenAnchorX));
        assert.ok(Math.abs(sample.scroll-camera.scrollX)<=velocity/60+1e-6);
        stepCounts[sample.steps]=(stepCounts[sample.steps]||0)+1;
        previous=sample;previousLogic=camera.scrollX;
      }
      assert.ok(Math.abs(scene.player.x-startX-velocity*speed)<1e-6);
      assert.ok(Math.abs(previous.scroll-startScroll-velocity*speed)<1e-6);
      assert.ok(signBeforeSeam && signAfterSeam,'same sign must be painted on both sides of the tile seam');
      cameraSamples.push({speed,fps,jitter,stepCounts,maxLogicError,maxRenderError,maxPlayerScreenError});
      scene.events.emit('shutdown');
      assert.equal(manager.render,CameraManager.prototype.render);
      assert.equal(scene.events.listenerCount('postupdate'),1);
      assert.equal(camera.listenerCount('cameraprerender'),0);
      world.destroy();
    }
  }
}
for(const sample of cameraSamples) console.log('CAMERA',JSON.stringify(sample));
for(const sample of cameraSamples){
  assert.ok(sample.maxRenderError<1e-6,'rendered scroll must follow elapsed render time during a continuous walk');
  assert.ok(sample.maxPlayerScreenError<1e-3,'walking player must retain the camera screen anchor');
}

// Stopping in attack recovery leaves the camera stationary while a real
// ordinary enemy continues approaching. Pause, resume, reset and boundary
// clamps must also use the authoritative camera position.
{
  const {scene,world,clock,camera,manager,tick,drawn}=cameraWalkingScene(2);
  const delta=1000/120;
  for(let i=0;i<8;i++) tick(delta);
  assert.ok(scene.player.x-camera.scrollX>0);
  scene.enemies=[];
  scene.targeting.isEnemyFullyInsideViewport=()=>true;
  scene.targeting.shouldRecycleEnemyLeft=()=>false;
  scene.enemyBehaviors=new EnemyBehaviorManager(scene);
  scene.combatSystem={getPlayerAttackTarget:()=>scene.player,isPlayerAttackRecovering:()=>true};
  const enemy=new StageSystem(scene).spawn('grunt',scene.player.x+500);
  tick(delta);
  const stopped=tick(delta).scroll;
  const enemyBefore=enemy.x;
  for(let i=0;i<20;i++) {
    assert.equal(tick(delta).scroll,stopped);
    assert.equal(camera.scrollX,stopped);
  }
  assert.ok(enemy.x<enemyBefore);
  assert.ok(Math.abs(drawn.get(enemy.visual).anchor-(enemy.visual.x-stopped))<1e-3);
  scene.combatSystem.isPlayerAttackRecovering=()=>false;
  for(let i=0;i<8;i++) tick(delta);
  scene.paused=true;
  clock.advance(0,true);
  const paused=tick(delta).scroll;
  for(let i=0;i<8;i++) assert.equal(tick(delta).scroll,paused);
  assert.equal(paused,camera.scrollX);
  scene.paused=false;
  clock.advance(0,false);
  for(let i=0;i<8;i++) tick(delta);
  scene.player.body.reset(scene.player.x+250,scene.player.y);
  assert.equal(tick(delta).scroll,camera.scrollX);
  clock.setSpeed(1.5);
  assert.equal(tick(delta).scroll,camera.scrollX);
  enemy.destroy();
  scene.events.emit('shutdown');
  assert.equal(manager.render,CameraManager.prototype.render);
  // The same manager can be configured again without retaining a prior wrapper.
  GameScene.prototype.configurePlayerCamera.call(scene);
  assert.equal(scene.events.listenerCount('postupdate'),2);
  scene.events.emit('shutdown');
  assert.equal(manager.render,CameraManager.prototype.render);
  assert.equal(scene.events.listenerCount('postupdate'),1);
  world.destroy();
}
for(const startScroll of [-70,BALANCE.stageWorldWidth-730]){
  const {scene,world,camera,tick}=cameraWalkingScene(2,startScroll);
  let previous=-Infinity;
  for(let i=0;i<24;i++){
    const sample=tick(1000/60);
    assert.ok(sample.scroll>=previous && sample.scroll>=0 && sample.scroll<=BALANCE.stageWorldWidth-720);
    previous=sample.scroll;
  }
  if(startScroll>0){
    assert.equal(previous,BALANCE.stageWorldWidth-720);
    for(let i=0;i<12;i++) assert.equal(tick(1000/60).scroll,previous);
  }
  scene.events.emit('shutdown');
  world.destroy();
}

const fallback=fixture(false);
assert.equal(createPlayer(fallback,BALANCE.player,BALANCE.groundTopY).fillAlpha,1);
assert.equal(createEnemy(fallback,ENEMIES.grunt,500,BALANCE.groundTopY).isFilled,true);
console.log('PASS 01164: all 26 enemy profiles, both modes, sprite sync/telegraphs/cleanup, smooth scrolling backdrop and fallback');
