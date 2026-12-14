import { UI_FONT, installUiText } from '../src/ui/typography.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import Hud from '../src/ui/Hud.js';
import GameSpeedSystem from '../src/systems/GameSpeedSystem.js';
import { GAME_VERSION_LABEL } from '../src/config/version.js';

globalThis.window??={};
const ctx={fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray([0,0,0,255])};},putImageData(){},createImageData(){return {data:new Uint8ClampedArray(4)};},clearRect(){}};
globalThis.document??={documentElement:{style:{}},createElement:()=>({getContext:()=>ctx,style:{}})};
globalThis.HTMLCanvasElement??=class {};
globalThis.Image??=class {set src(_){setTimeout(()=>this.onload?.(),0);}};
await import('../src/config/gameConfig.js');
const {default:GameScene}=await import('../src/scenes/GameScene.js');

function node(x,y,width,height,style=null,value=''){
  return {x,y,width,height,displayWidth:width,displayHeight:height,style,text:value,visible:true,originX:0,originY:0,handlers:{},
    setOrigin(ox,oy=ox){this.originX=ox;this.originY=oy;return this;},
    setScrollFactor(v){this.scrollFactor=v;return this;},
    setDepth(v){this.depth=v;return this;},
    setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h;return this;},
    setScale(v){this.displayWidth=this.width*v;this.displayHeight=this.height*v;return this;},
    setVisible(v){this.visible=v;return this;},
    setText(v){
      this.text=v;
      // A deterministic measurement stub for Chinese and Latin text. The
      // production Hud uses the measured width from Phaser's Text object.
      if(this.style){
        const size=parseInt(this.style.fontSize)||20;
        this.width=this.style.fixedWidth||Array.from(v).reduce((n,c)=>n+(/[^\x00-\x7F]/.test(c)?size:size*0.62),0)+4;
        this.height=this.style.fixedHeight||size+4;
        this.displayWidth=this.width;this.displayHeight=this.height;
      }
      return this;
    },
    setInteractive(){this.interactive=true;return this;},
    on(event,fn){this.handlers[event]=fn;return this;},
    destroy(){this.destroyed=true;this.handlers={};},
    bounds(){return {left:this.x-this.displayWidth*this.originX,right:this.x+this.displayWidth*(1-this.originX),
      top:this.y-this.displayHeight*this.originY,bottom:this.y+this.displayHeight*(1-this.originY)};}
  };
}

for(const mode of ['normal','test']){
  let restarts=0,opens=0;
  const scene={runMode:mode,enemies:[],playerData:{hp:500,maxHp:500,mana:75.55,maxMana:120,stamina:45,maxStamina:90,level:1,gold:12},
    add:{rectangle:(x,y,w,h,color)=>Object.assign(node(x,y,w,h),{color}),text:(x,y,value,style)=>node(x,y,0,0,style).setText(value)},
    scene:{restart(){restarts++;}},openPlayerInfoPanel(){opens++;},isGameplayPaused:()=>false};
  scene.gameSpeed=new GameSpeedSystem(scene);
  scene.cycleGameSpeed=GameScene.prototype.cycleGameSpeed.bind(scene);
  const hud=scene.hud=new Hud(scene);
  GameScene.prototype.createRestartButton.call(scene);
  GameScene.prototype.createPlayerInfoButton.call(scene);
  hud.setStage('阶段6 第12组 第3/3波');
  hud.setStatus('Boss 前怪潮来袭');
  hud.update();
  assert.equal(hud.hpText.text,'500/500');
  assert.equal(hud.hpFill.displayWidth,hud.hpBg.width);
  assert.ok(hud.hpBg.height>=30);
  assert.equal(hud.mpText.text,'75.6/120');
  assert.equal(hud.stText.text,'45/90');
  assert.equal(hud.stFill.displayWidth,hud.stBg.width/2);
  assert.equal(hud.levelText.text,'Lv.1');
  assert.equal(hud.stage.text,'阶段6 第12组 第3/3波');
  assert.equal(hud.gold.text,'金币 12');
  assert.equal(hud.statusText.text,'Boss 前怪潮来袭');
  assert.equal(hud.version.text,GAME_VERSION_LABEL);
  scene.playerData.hp=39.0000000004;scene.playerData.maxHp=100;
  scene.playerData.mana=93.50833333334;
  scene.playerData.level=42;
  scene.playerData.stamina=0;
  scene.playerData.gold=999999999999;
  scene.playerData.professionId='summoner';scene.playerData.advancedProfessionId='spirit_horde_master';
  const longStage='阶段123 第456组 第78/90波 · 极长的关卡波次信息用于验证边界';
  hud.setStage(longStage);
  hud.setStatus('深渊使徒：双生，全部击败才能通关');
  scene.enemies=[{isBoss:true,name:'深渊使徒',hp:8000,maxHp:10000}];
  scene.skillSystem={getLevel:()=>1,passiveState:{ninefoldDao:{realmIndex:1,progress:200}}};
  hud.update();
  assert.equal(hud.hpText.text,'39/100');
  assert.equal(hud.hpFill.displayWidth,Math.round(hud.hpBg.width*0.39));
  assert.equal(hud.mpText.text,'93.5/120');
  assert.equal(hud.stFill.displayWidth,0);
  assert.equal(hud.levelText.text,'Lv.42');
  assert.equal(hud.professionText.text,'召唤师 / 群灵使');
  assert.equal(hud.boss.text,'深渊使徒 8000/10000');
  assert.ok(hud.cultPanel.visible && hud.cultText.text.includes('筑基'));
  assert.equal(hud.stage.text,longStage,'retain the full wave text');
  assert.ok(hud.stage.displayWidth<=312 && hud.stage.displayWidth<hud.stage.width);
  for(const item of hud.nodes.filter(n=>n.visible)){
    const b=item.bounds();
    assert.ok(b.left>=0&&b.right<=720&&b.top>=0&&b.bottom<=204,`HUD clipped: ${item.text}`);
    assert.equal(item.scrollFactor,0);
  }
  assert.ok(hud.gold.bounds().right<hud.version.bounds().left);
  assert.ok(hud.stage.bounds().right<=692 && hud.stage.bounds().bottom<hud.professionText.bounds().top);
  assert.ok(hud.professionText.bounds().bottom<hud.settingsButton.bounds().top);
  assert.ok(hud.hpText.bounds().top>=hud.hpBg.bounds().top && hud.hpText.bounds().bottom<=hud.hpBg.bounds().bottom);
  assert.equal(hud.speedButton,undefined,'speed moved into settings');
  let openedSettings=0;scene.hudSettings={show(){openedSettings++;}};
  const controls=[scene.playerInfoButton,scene.restartButton,hud.settingsButton];
  for(let i=0;i<controls.length;i++){
    const button=controls[i],b=button.bounds();
    assert.ok(button.interactive && button.handlers.pointerdown);
    assert.ok(button.width>=84 && button.height>=48 && b.right<=704 && b.bottom<=184);
    if(i) assert.ok(controls[i-1].bounds().right<b.left);
  }
  scene.playerInfoButton.handlers.pointerdown();scene.restartButton.handlers.pointerdown();
  assert.equal(opens,1);assert.equal(restarts,1);
  hud.settingsButton.handlers.pointerdown();assert.equal(openedSettings,1);
  for(const speed of [1.5,2,1]){scene.cycleGameSpeed();assert.equal(scene.gameSpeed.speed,speed);}
  hud.setStage('训练场');hud.setStatus('');scene.enemies=[];scene.skillSystem.passiveState={};
  scene.playerData.hp=180;scene.playerData.maxHp=120;
  hud.update();
  assert.equal(hud.stage.displayWidth,hud.stage.width);
  assert.equal(hud.hpFill.displayWidth,hud.hpBg.width);
  assert.equal(hud.cultPanel.visible,false);assert.equal(hud.statusPanel.visible,false);
  scene.playerData.hp=0;hud.update();assert.equal(hud.hpFill.displayWidth,0);
  scene.playerData.maxHp=0;hud.update();assert.equal(hud.hpFill.displayWidth,0);
  const oldNodes=hud.nodes.slice();hud.destroy();assert.ok(oldNodes.every(n=>n.destroyed));
  assert.equal(scene.hud,null);
}

// Exercise the real boot/diagnostic status function without launching a browser.
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const statusCode=main.slice(main.indexOf('const debugStatusRequested'),main.indexOf('const formatErrorLocation'));
const errorCode=main.slice(main.indexOf('const showGlobalError'),main.indexOf("window.addEventListener('error'"));
for(const query of ['', '?debug=1']){
  const elements=new Map();
  const document={getElementById:id=>elements.get(id),createElement:()=>({style:{}}),body:{prepend:el=>elements.set(el.id,el)}};
  const window={location:{search:query}};
  vm.runInNewContext(statusCode+errorCode+'\nwindow.showError=showGlobalError;', {document,window,GAME_VERSION_LABEL,URLSearchParams,UI_FONT});
  const bar=elements.get('debug-status-bar');
  assert.equal(bar.style.fontFamily,UI_FONT);
  assert.equal(bar.hidden,false);assert.match(bar.textContent,/加载中/);
  window.updateGameDebugStatus(GAME_VERSION_LABEL);
  assert.equal(bar.hidden,query==='');
  window.updateGameDebugStatus('初始化诊断');
  assert.equal(bar.hidden,false);
  window.showError({name:'Error',message:'加载失败',location:'test'});
  assert.match(elements.get('global-error-panel').textContent,/加载失败/);
}
assert.ok(!main.includes('const game = new Phaser.Game(gameConfig);\nupdateDebugStatus(GAME_VERSION_LABEL);'),'keep loading visible until scene creation');


const factory={text:(x,y,value,style)=>({value,style})};
installUiText(factory);
for(const style of [{fontFamily:'Arial',strokeThickness:4},{fontFamily:'monospace',fontStyle:'bold'},{backgroundColor:'#123'}]){
  const n=factory.text(0,0,'生命 999 / 聚灵玉 · 升级',style);
  assert.equal(n.style.fontFamily,UI_FONT);
  assert.equal(n.style.fontStyle,style.fontStyle||(style.backgroundColor?'500':'normal'));
  assert.ok(n.style.strokeThickness<=2);
}
console.log('PASS 01173: resource HUD, long labels, bounds, speed/role/restart controls, debug/load/error visibility and cleanup');
