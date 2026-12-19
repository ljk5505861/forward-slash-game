import { SKILLS } from '../config/skills.js';
import { ARTIFACTS } from '../config/artifacts.js';
import { SHOP_ITEMS } from '../config/shopItems.js';

export function createDeparture(scene){
  const {add,playerData,player}=scene;
  const hud=scene.children.list.filter(n=>n.scrollFactorX===0&&n.depth>0);
  const camera=scene.cameras.main;
  camera.ignore(hud);
  const panel=add.container(0,0).setScrollFactor(0).setDepth(4270);
  let group=panel;
  function put(node){node.setScrollFactor(0);group.add(node);return node;}
  function box(x,y,w,h,fill=0x39516d,rim=0x7189a2){
    const g=put(add.graphics());
    g.fillStyle(0x142338).fillRoundedRect(x,y+5,w,h,13);
    g.fillStyle(0x182b44).fillRoundedRect(x,y,w,h,13);
    g.fillStyle(rim).fillRoundedRect(x+4,y+4,w-8,h-8,10);
    g.fillStyle(fill).fillRoundedRect(x+5,y+8,w-10,h-16,8);
  }
  const text=(x,y,label,size,color='#ffffff')=>put(add.text(x,y,label,{fontSize:size+'px',fontStyle:'bold',color})).setOrigin(.5);
  const icon=(frame,x,y,size)=>put(add.image(x,y,'shop-goods',frame)).setDisplaySize(size,size);
  const hit=(x,y,w,h,fn)=>put(add.rectangle(x,y,w,h,0,0)).setInteractive({useHandCursor:true}).on('pointerup',fn);
  put(add.rectangle(360,640,720,1280,0,0)).setInteractive();
  box(24,35,245,86);icon(43,66,78,62);text(169,76,'冒险者',29);
  box(466,39,144,65);icon(40,499,72,40);text(555,70,String(playerData.gold),26);
  box(622,39,72,65);icon(49,658,71,48);
  hit(658,71,72,65,()=>scene.hudSettings.show());
  text(108,790,'Lv. '+playerData.level,21);
  text(573,792,'第 1 关',25);
  box(469,831,209,84,0x75546e,0xaa7c92);
  text(552,871,'出 发',35);text(635,869,'❯',29,'#ffe29e');
  put(add.rectangle(360,1133,720,294,0x193344));
  put(add.rectangle(360,988,720,4,0x30516a));

  function catalogue(title,entries){
    const overlay=put(add.container(0,0));
    group=overlay;
    put(add.rectangle(360,640,720,1280,0x061321,.6)).setInteractive();
    box(45,238,630,804,0x20334a);
    text(360,300,title,34);
    const rows=Array.from({length:4},(_,i)=>[
      text(84,360+i*143,'',26,'#ffe1a3').setOrigin(0),
      text(84,399+i*143,'',22).setOrigin(0).setWordWrapWidth(550,true)
    ]);
    const count=Math.ceil(entries.length/rows.length);
    let index=0;
    const counter=text(360,972,'',23);
    function turn(d){
      index=(index+d+count)%count;
      counter.setText((index+1)+' / '+count);
      rows.forEach(([name,desc],i)=>{
        const item=entries[index*rows.length+i];
        name.setText(item?.name||'');
        desc.setText(item?.description||'');
        desc.setScale(Math.min(1,92/Math.max(1,desc.height)));
      });
    }
    turn(0);
    for(const [x,label,fn] of [[164,'上一页',()=>turn(-1)],[556,'下一页',()=>turn(1)]]){
      box(x-84,940,168,62);text(x,970,label,24);hit(x,970,170,68,fn);
    }
    text(604,297,'关闭',23);hit(604,297,104,72,()=>overlay.destroy(true));
    group=panel;
  }
  let left=13;
  for(const [label,frame,entries] of [['角色',26],['技能',35,SKILLS],['战斗',0],['遗物',34,ARTIFACTS],['物品',48,SHOP_ITEMS]]){
    const active=frame===0,w=active?166:124,x=left+w/2;
    if(active){
      box(left,1114,w,139,0x435c79,0xf4c77d);
      icon(20,x,1116,92).setFlipX(true);
    }else box(left,1137,w,116,0x31485f,0x657e98);
    icon(frame,x,active?1116:1140,active?92:70);
    text(x,1210,label,active?34:26,active?'#ffe1a3':'#f4f7ff');
    if(!active)hit(x,1179,w,160,()=>entries?catalogue(label,Object.values(entries)):scene.playerInfoPanel.show());
    left+=w+8;
  }
  // Keep the same world and feet on screen. Only the camera's follow offset changes.
  panel.depart=()=>{
    panel.each(n=>n.disableInteractive());
    const fade=hud.filter(node=>node.alpha===1);
    for(const node of hud)node.cameraFilter &= ~camera.id;
    let elapsed=0;
    const transition=(_,delta)=>{
      elapsed+=delta;
      const progress=Math.min(1,elapsed/260);
      panel.alpha=1-progress;
      panel.y=24*progress;
      for(const node of fade)node.setAlpha(progress);
      if(progress===1){
        scene.events.off('postupdate',transition);
        panel.destroy(true);
      }
    };
    transition(0,0);
    scene.events.on('postupdate',transition);
    scene.events.once('shutdown',()=>scene.events.off('postupdate',transition));
    const start=player.x,offset=camera.followOffset.x;
    const track=()=>{
      const travel=Math.max(0,player.x-start);
      camera.followOffset.x=offset+(travel<80?travel:travel<128?104-(128-travel)**2/96:104)*Math.max(0,1-Math.max(0,travel-128)/420);
      if(travel>=548)scene.events.off('postupdate',track);
    };
    scene.events.on('postupdate',track);
    scene.events.once('shutdown',()=>scene.events.off('postupdate',track));
  };
  return panel;
}
