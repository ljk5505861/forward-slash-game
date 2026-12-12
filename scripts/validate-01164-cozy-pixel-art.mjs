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

for (const [name,w,h,kind] of [['combat',192,192,6],['meadow',180,320,2]]) {
  const bytes=readFileSync(new URL(`../src/assets/cozy-${name}.png`,import.meta.url));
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

// Walk the gameplay update path while the camera moves at normal speed.
// The scene must no longer quantize the camera position to animate the meadow.
const sceneSource=readFileSync(new URL('../src/scenes/GameScene.js',import.meta.url),'utf8');
const updateStart=sceneSource.indexOf('  update(_time,delta){');
const updateEnd=sceneSource.indexOf('  syncAttachedVisuals(){',updateStart);
const CameraHarness=vm.runInNewContext(`(class {${sceneSource.slice(updateStart,updateEnd)}})`);
const scene=new CameraHarness();
const noop=()=>{};
Object.assign(scene,{
  isGameplayPaused:()=>false, gameSpeed:{advance:()=>0}, movementSystem:{update:noop},
  combatSystem:{update:noop},skillSystem:{update:noop},artifactSystem:{update:noop},
  statusEffects:{update:noop},flyingSwords:{update:noop},afterimages:{update:noop},
  stageSystem:{update:noop},syncAttachedVisuals:noop,updateDebugOverlay:noop,
});
scene.updateMeadow=()=>assert.fail('mobile movement must not reposition or redraw the backdrop');
let scrollX=0;
scene.cameras={main:{get scrollX(){return scrollX;}}};
for(let frame=0;frame<60;frame++){
  scrollX+=BALANCE.player.speedX*0.7/60;
  scene.update(frame*1000/60,1000/60);
}
const config=readFileSync(new URL('../src/config/gameConfig.js',import.meta.url),'utf8');
const styles=readFileSync(new URL('../src/styles.css',import.meta.url),'utf8');
assert.match(config,/transparent:\s*true/,'the game canvas must show its CSS background');
assert.match(styles,/#game-container canvas\s*\{[^}]+background-image:\s*url\(['"]?\.\/assets\/cozy-meadow\.png/s);
assert.match(sceneSource,/physics\.add\.existing\(this\.physicsGround,true\)/,'visual background change must retain the static floor collider');

const fallback=fixture(false);
assert.equal(createPlayer(fallback,BALANCE.player,BALANCE.groundTopY).fillAlpha,1);
assert.equal(createEnemy(fallback,ENEMIES.grunt,500,BALANCE.groundTopY).isFilled,true);
console.log('PASS 01164: all 26 enemy profiles, both modes, sprite sync/telegraphs/cleanup, fixed backdrop and fallback');
