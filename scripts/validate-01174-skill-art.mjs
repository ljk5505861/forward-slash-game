import { formatSkillSelectionOption } from '../src/ui/selectionFormatters.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import '../src/skills/handlers/index.js';
import { SHOP_ITEMS, LEGACY_SHOP_ITEMS } from '../src/config/shopItems.js';
import { SKILLS } from '../src/config/skills.js';
import { getRarity } from '../src/config/rarities.js';
import { createPlayerRuntime } from '../src/config/balance.js';
import UpgradeSystem from '../src/systems/UpgradeSystem.js';

globalThis.window??={};
const ctx={fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray([0,0,0,255])};},putImageData(){},createImageData(){return {data:new Uint8ClampedArray(4)};},clearRect(){}};
globalThis.document??={documentElement:{style:{}},createElement:()=>({getContext:()=>ctx,style:{}})};
globalThis.HTMLCanvasElement??=class {};
globalThis.Image??=class {set src(_){setTimeout(()=>this.onload?.(),0);}};
await import('../src/config/gameConfig.js');
const {default:GameScene}=await import('../src/scenes/GameScene.js');
const {default:UpgradePanel}=await import('../src/ui/UpgradePanel.js');
const {default:SkillBar}=await import('../src/ui/SkillBar.js');
const {default:ShopPanel}=await import('../src/ui/ShopPanel.js');
const {default:TextureManager}=await import('../node_modules/phaser/src/textures/TextureManager.js');

const png=readFileSync(new URL('../src/assets/skill-icons.png',import.meta.url));
const atlas=JSON.parse(readFileSync(new URL('../src/assets/skill-icons.json',import.meta.url)));
const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
assert.deepEqual([width,height,png[24],png[25]],[atlas.meta.size.w,atlas.meta.size.h,8,6]);
assert.deepEqual(Object.keys(atlas.frames).sort(),[...Object.keys(SKILLS),'normal_attack'].sort(),'cover the final registered catalog, plus the real normal attack choice');
function decodeRGBA(png,width,height){
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[24],png[25]],[width,height,8,6]);
  const compressed=[];
  for(let offset=8;offset<png.length;){
    const size=png.readUInt32BE(offset);
    if(png.toString('ascii',offset+4,offset+8)==='IDAT')compressed.push(png.subarray(offset+8,offset+8+size));
    offset+=size+12;
  }
  const scan=inflateSync(Buffer.concat(compressed)), stride=width*4,pixels=Buffer.alloc(stride*height);
  const paeth=(a,b,c)=>{const p=a+b-c,ds=[Math.abs(p-a),Math.abs(p-b),Math.abs(p-c)];return ds[0]<=ds[1]&&ds[0]<=ds[2]?a:ds[1]<=ds[2]?b:c;};
  for(let y=0;y<height;y++){
    const filter=scan[y*(stride+1)];
    for(let x=0;x<stride;x++){
      const pos=y*stride+x,a=x>=4?pixels[pos-4]:0,b=y?pixels[pos-stride]:0,c=y&&x>=4?pixels[pos-stride-4]:0;
      pixels[pos]=(scan[y*(stride+1)+x+1]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter])&255;
    }
  }
  return pixels;
}
const pixels=decodeRGBA(png,width,height);
const frames=decodeRGBA(readFileSync(new URL('../src/assets/skill-frames.png',import.meta.url)),144,972);
const rows=['COMMON','FINE','RARE','EPIC','LEGENDARY','MYTHIC'];
const colors=new Set();
for(let row=0;row<rows.length;row++){
  const offset=(x,y)=>((row*162+y)*144+x)*4;
  const solid=(x,y)=>frames[offset(x,y)+3]>128;
  const axis=Array.from({length:32},(_,i)=>i);
  for(const edge of [i=>solid(i,81),i=>solid(143-i,81),i=>solid(72,i),i=>solid(72,161-i)]){
    assert.ok(axis.filter(edge).length>=8,'solid rails on all four sides');
  }
  for(let y=33;y<129;y++)for(let x=24;x<120;x++)assert.equal(frames[offset(x,y)+3],0,'clear 96px icon area');
  assert.ok(axis.some(x=>axis.some(y=>y<10&&solid(x,y)&&solid(143-x,161-y))),'leaves on opposite corners');
  assert.ok(!axis.some(x=>axis.some(y=>y<10&&solid(143-x,y))),'clean upper right');
  const base=frames.subarray(offset(72,18),offset(72,18)+3);
  for(let p=offset(0,0);p<offset(0,162);p+=4){
    if(frames[p+3]) assert.ok(base.every((c,k)=>frames[p+k]<=c),rows[row]+" frame and vines cannot exceed the flat base color");
  }
  if(row>0){
    for(let p=offset(0,0);p<offset(0,162);p+=4){
      if(frames[p+3]<128) continue;
      const rgb=frames.subarray(p,p+3);
      if(Math.max(...rgb)>220) assert.ok(Math.min(...rgb)<180,rows[row]+" highlights must retain the rarity hue");
    }
  }
  colors.add(frames.readUInt32BE(offset(72,18)));
}
assert.equal(colors.size,6);
const manager=new TextureManager({events:new EventEmitter(),renderer:null,config:{antialias:false}});
const texture=manager.addAtlas('skill-icons',{width,height},atlas);
const hashes=new Set();
for(const [id,{frame:{x,y,w,h}}] of Object.entries(atlas.frames)){
  assert.ok(texture.has(id));
  assert.deepEqual([texture.get(id).width,texture.get(id).height],[96,96]);
  assert.ok(x>=0&&y>=0&&x+w<=width&&y+h<=height);
  const bytes=Buffer.concat(Array.from({length:h},(_,i)=>pixels.subarray(((y+i)*width+x)*4,((y+i)*width+x+w)*4)));
  const opaque=Array.from(bytes).filter((_,i)=>i%4===3).filter(a=>a===255).length;
  assert.ok(opaque>55&&opaque<w*h-20,`${id}: visible art and transparent surroundings`);
  assert.equal(bytes[3],0,`${id}: no opaque backdrop`);
  hashes.add(createHash('sha256').update(bytes).digest('hex'));
}
assert.equal(hashes.size,Object.keys(atlas.frames).length,'no reused placeholder icons');

function node(kind,x=0,y=0,w=0,h=0,text='',style={}){
  const n=new EventEmitter();
  Object.assign(n,{kind,x,y,width:w,height:h,text,style,texture:{key:kind},frame:{name:''},visible:true,alpha:1,rects:[],
    setTexture(k){this.texture.key=k;return this;},setFrame(id){this.frame.name=id;return this;},
    setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h;return this;},setOrigin(){return this;},
    setDepth(v){this.depth=v;return this;},setScrollFactor(v){this.scroll=v;return this;},setAlpha(v){this.alpha=v;return this;},
    setVisible(v){this.visible=v;return this;},setScale(){return this;},setText(v){this.text=v;return this;},setMask(){return this;},setInteractive(){this.interactive=true;return this;},disableInteractive(){this.interactive=false;return this;},
    setFillStyle(c,a){this.fillColor=c;this.fillAlpha=a;return this;},setStrokeStyle(w,c){this.strokeWidth=w;this.strokeColor=c;return this;},
    fillStyle(c,a){this.color=c;this.fillAlpha=a;return this;},clear(){this.rects=[];return this;},
    fillTriangle(x,y,l,b,r,h){this.rects.push({x,y,l,b,r,h,color:this.color});return this;},
    fillRect(x,y,w,h){this.rects.push({x,y,w,h,color:this.color});return this;},
    createGeometryMask(){return {destroy(){}};},destroy(){this.destroyed=true;this.removeAllListeners();}});
  return n;
}
function fixture(mode){
  const fakeTextures=new Map();
  const scene={runMode:mode,playerData:createPlayerRuntime(),input:new EventEmitter(),events:new EventEmitter(),tweens:{add(config){return {...config,remove(){this.removed=true;}};}},
    textures:{exists:key=>fakeTextures.has(key),get:()=>({getSourceImage:()=>({width:1,height:1})}),
      createCanvas(key){return {getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8ClampedArray([200,145,90,255])}),putImageData(){fakeTextures.set(key,true);}}),refresh(){}};}},
    add:{rectangle:(x,y,w,h,color,alpha)=>node('rect',x,y,w,h).setFillStyle(color,alpha),
      text:(x,y,t,style)=>node('text',x,y,style?.wordWrap?.width||100,30,t,style),
      graphics:()=>node('graphics'),image:(x,y,key,id)=>node(key,x,y,32,32).setFrame(id)},
    make:{graphics:()=>node('graphics')},getGameplayTime:()=>0,shopSystem:{purchased:new Set(),normal:false}};
  scene.playerData.skills=[];
  scene.skillSystem={cooldowns:new Map(),passiveState:{},getData(){return null;},getLevel(){return 0;}};
  return scene;
}
// Verify the production preload and named-frame atlas entry.
{
  const loads=[],sheets=[];
  const scene={textures:{exists:()=>false},load:{atlas:(...args)=>loads.push(args),image(){},spritesheet(...args){sheets.push(args);}}};
  GameScene.prototype.preload.call(scene);
  const goods=sheets.find(([key])=>key==='shop-goods');
  assert.match(goods[1],/shop-goods\.png$/);
  assert.deepEqual(goods[2],{frameWidth:96,frameHeight:96});
  const sheet=sheets.find(([key])=>key==='skill-frames');
  assert.match(sheet[1],/skill-frames\.png$/);
  assert.deepEqual(sheet[2],{frameWidth:144,frameHeight:162});
  assert.equal(loads.length,2);const skillLoad=loads.find(load=>load[0]==='skill-icons');assert.ok(skillLoad);
  assert.match(skillLoad[1],/skill-icons\.png$/);assert.match(skillLoad[2],/skill-icons\.json$/);
}
for(const mode of ['normal','test']){
  const scene=fixture(mode), upgrade=new UpgradeSystem(scene),panel=new UpgradePanel(scene);
  const options=mode==='normal'?upgrade.rollOptions({random:()=>0.4}):upgrade.rollStartingOptions({random:()=>0.4});
  assert.equal(options.length,3);
  let confirmed;
  panel.show({title:'技能三选一',hideTitle:mode==='test',options,onConfirm:o=>{confirmed=o;}});
  function checkCards(options){
    for(const [i,card] of panel.cards.entries()){
      const [frame,icon,quality]=card.nodes;
      const id=options[i].skillId, rarity=getRarity(SKILLS[id]?.rarity);
      assert.equal(icon.kind,'skill-icons');assert.equal(icon.frame.name,id);
      assert.equal(quality.text,rarity.name);assert.equal(quality.style.color,rarity.uiColor);
      assert.ok(quality.y-quality.height/2>=panel.layout.hudBottom,'quality label outside HUD');
      // Measure the top rail, excluding the transparent PNG margin.
      const railTop=card.y-card.height/2+14*card.height/162;
      assert.ok(quality.y+quality.height/2<railTop);
      assert.ok(card.y+card.height/2<panel.detailTop);
      const border=card.nodes[3];
      assert.equal(border.kind,'skill-frames');
      assert.equal(border.frame.name,rows.indexOf(rarity.id));
      assert.deepEqual([border.x,border.y,border.displayWidth,border.displayHeight],[card.x,card.y,card.width,card.height]);
      assert.ok(frame.interactive&&icon.interactive&&quality.interactive);
    }
  }
  checkCards(options);
  assert.equal(panel.nodes[0].fillAlpha,0);
  assert(panel.nodes[0].interactive);
  assert(!panel.nodes.some(n=>n.text==='技能三选一'));
  assert.deepEqual(panel.cards.map(c=>c.x),[140,360,580]);
  assert.equal(panel.cards[0].nodes[2].style.fontSize,'18px');
  assert(panel.formatted.every(o=>o.choiceSummary));
  for(const [i,card] of panel.cards.entries()){
    const [,icon,quality,border]=card.nodes;
    assert.equal(panel.detailNodes.length,0);
    assert.equal(quality.visible,false);
    assert.deepEqual([border.displayWidth,border.displayHeight,icon.displayWidth],[134,170,90]);
    assert.ok([quality,icon,border].every(n=>n.x===card.x));
  }
  const picked=options[0],root=panel.cards[0].root;
  root.emit('pointerdown');
  assert.equal(panel.state.selectedIndex,0);
  assert.equal(panel.cards[0].nodes[1].displayWidth,90,'selection retains pixel-art display size');
  assert.equal(root.rects.length,2);
  for(const t of root.rects)assert.ok(t.color===0xffffff&&t.x===140&&t.y<t.b&&t.b===t.h&&t.x===(t.l+t.r)/2);
  const gap=root.rects[0].y-(panel.cards[0].y+panel.cards[0].height/2-10);
  assert.ok(gap>=5&&gap<=9);
  assert.deepEqual(panel.cards.map(c=>c.nodes[2].visible),[true,false,false]);
  for(const k of [1,3])assert.deepEqual(panel.cards.map(c=>c.nodes[k].alpha),[1,.45,.45]);
  const tween=panel.qualityTween;
  assert.ok(tween.targets===panel.cards[0].nodes[2]&&tween.yoyo&&tween.repeat===-1);
  panel.select(1);
  assert.ok(tween.removed);
  assert.equal(root.rects.length,0);
  assert.deepEqual(panel.cards.map(c=>c.nodes[2].visible),[false,true,false]);
  panel.select(0);
  assert.ok(panel.detailNodes.some(n=>n.text===SKILLS[picked.skillId].name));
  root.emit('pointerdown');
  assert.equal(confirmed,picked);assert.equal(panel.isOpen,false);
  for(const level of [1,2,3,5,8]){
    scene.playerData.skills=[{id:'shadow_fist',level}];
    panel.show({options:['shadow_fist','spirit_wolves','sword_wave'].map((skillId,i)=>({skillId,type:i?'newSkill':'skillLevel'}))});
    panel.select(0);
    const bang=panel.detailNodes.find(n=>n.text==='!');
    assert.equal(bang.x,647);
    assert.ok(!panel.detailNodes.some(n=>/→|本次激活/.test(n.text)));
    let previous=panel.detailNodes.find(n=>n.text===panel.formatted[0].choiceEffect);
    assert.equal(previous.style.strokeThickness,0);
    assert.equal(previous.style.color,'#ffffff');
    for(const threshold of [3,6,9]){
      const line=panel.detailNodes.find(n=>n.text?.startsWith('Lv.'+threshold+'  '));
      assert.equal(line.x,73);
      assert.ok(line.y-previous.y-previous.height>=(threshold===3?20:13));
      previous=line;
      assert.equal(line.style.color,level+1===threshold?'#ffffff':'#143452');
    }
    panel.hide();
  }
  scene.playerData.skills=[];
  // Force each registered skill through the actual choice UI and the six-slot
  // display, regardless of whether it is eligible for a specific Normal roll.
  const ids=Object.keys(SKILLS);
  for(const skillId of ids){
    for(let level=0;level<SKILLS[skillId].maxLevel;level++){
      const {choiceEffect}=formatSkillSelectionOption({skillId,type:level?'skillLevel':'newSkill'},{skills:[{id:skillId,level}]},mode);
      assert.match(choiceEffect,/\d/,skillId);
      assert.doesNotMatch(choiceEffect,/undefined|NaN|→/,skillId);
      if(skillId==='healing')assert.ok(choiceEffect.includes(SKILLS.healing.levels[level].defense+'点防御'));
      if(skillId==='giant_force')assert.ok(choiceEffect.includes(SKILLS.giant_force.levels[level].strength+'点'));
    }
  }
  const bar=new SkillBar(scene);
  for(let i=0;i<ids.length;i+=3){
    const opts=ids.slice(i,i+3).map(skillId=>({type:'newSkill',skillId}));
    panel.show({hideTitle:true,options:opts,onConfirm(){}});
    checkCards(opts);
    for(const [j,option] of panel.formatted.entries()){
      assert.ok(option.choiceSummary?.length<=22,option.skillId);
      if(panel.skillTrio){
        panel.select(j);
        assert.ok(panel.detailNodes.some(n=>n.text===option.title));
        assert.ok(panel.detailNodes.some(n=>n.text===option.choiceEffect));
        assert.ok(!panel.detailMove&&!panel.detailMask);
      }else assert.equal(panel.detailNodes[j*2+1].text,option.choiceSummary);
    }
    scene.playerData.skills=opts.map(o=>({id:o.skillId,level:1}));bar.update();
    for(let j=0;j<opts.length;j++){
      const cardIcon=panel.cards[j].nodes[1],slot=bar.slotNodes[j];
      assert.equal(slot.icon.frame.name,cardIcon.frame.name);
      assert.equal(slot.icon.visible,true);
      assert.equal(slot.frame.visible,true);
      assert.match(slot.text.text,/Lv\.1/);
    }
    scene.playerData.skills=[];bar.update();
    assert.ok(bar.slotNodes.every(s=>!s.icon.visible&&!s.frame.visible));
    panel.hide();
  }
  const copyOptions=['normal_attack',...ids.slice(0,5)].map(skillId=>({type:'myriadCopySkill',skillId,title:skillId==='normal_attack'?'普通攻击':SKILLS[skillId].name}));
  panel.show({title:'万象残身：更换复制技能',options:copyOptions,onCancel(){},onConfirm(){}});
  checkCards(copyOptions);
  assert.ok(panel.cards[3].y-panel.cards[3].height/2>panel.cards[0].y+panel.cards[0].height/2);
  panel.select(0);
  const markerBottom=Math.max(...panel.cards[0].root.rects.map(r=>r.y+r.h));
  assert.ok(panel.cards[3].nodes[2].y-panel.cards[3].nodes[2].height/2>markerBottom,'second-row quality cannot cover first-row selection marker');
  panel.hide();
  const shop=new ShopPanel(scene);
  shop.card({id:'offer_1',skillId:'fire_seed',kind:'skill',name:'火种',rarity:'RARE',price:8},0,false);
  const displayed=shop.nodes.find(n=>n.kind==='skill-icons');
  assert.equal(displayed.frame.name,'fire_seed');
  const frame=shop.nodes.find(n=>n.kind==='skill-frames');
  assert.equal(frame.displayWidth,82);assert.equal(displayed.alpha,.8);
  shop.selectedId='offer_1';shop.clearNodes();
  shop.card({id:'offer_1',skillId:'fire_seed',kind:'skill',name:'火种',rarity:'RARE',price:8},0,false);
  assert.equal(shop.nodes.find(n=>n.kind==='skill-icons').alpha,1);
  const selected=shop.nodes.find(n=>n.kind==='skill-frames');
  assert.deepEqual([selected.alpha,selected.frame.name],[frame.alpha,frame.frame.name]);
  shop.clearNodes();
  bar.destroy();
}
console.log(`PASS 01174: ${hashes.size} unique transparent named icons, actual Phaser atlas, all skills in both mode card/slot surfaces, selection details, copy and shop`);

// Check the frame selected by the live buy/sell paths, including test-only goods.
{
  const rgba=decodeRGBA(readFileSync(new URL('../src/assets/shop-goods.png',import.meta.url)),768,672);
  const distinct=new Set(), entries=[...SHOP_ITEMS,...LEGACY_SHOP_ITEMS];
  for(const item of entries){
    const normal=SHOP_ITEMS.includes(item);
    const scene=fixture(normal?'normal':'test');
    scene.shopSystem.normal=normal;
    const show=(selling)=>{
      const panel=new ShopPanel(scene);
      panel.card(normal?{...item,id:selling?item.id:'offer_1',itemId:item.id,units:1}:item,0,selling);
      const frame=panel.nodes.find(n=>n.kind==='shop-goods'&&n.y===368)?.frame.name;
      assert.ok(Number.isInteger(frame)&&frame>=0&&frame<55,item.id);
      assert.ok(panel.nodes.some(n=>n.kind==='shop-goods'&&n.y===448&&n.frame.name===40),'coin and real price');
      assert.equal(panel.nodes.some(n=>n.kind==='shop-goods'&&n.y===285),false);
      return frame;
    };
    const id=show(false);
    if(normal) assert.equal(show(true),id,item.id+' resale');
    const tile=[];
    for(let row=0;row<96;row++){
      const offset=((Math.floor(id/8)*96+row)*768+id%8*96)*4;
      tile.push(rgba.subarray(offset,offset+384));
    }
    const pixels=Buffer.concat(tile);
    const alpha=pixels.filter((_,i)=>i%4===3);
    assert.ok(alpha.includes(0)&&alpha.filter(a=>a===255).length>65,item.id+' transparent illustration');
    distinct.add(createHash('sha256').update(pixels).digest('hex'));
  }
  assert.equal(entries.length,55);assert.equal(distinct.size,entries.length);
  console.log('PASS 55 distinct shop icons, 47 matching resale frames and 8 test-mode goods');
}
