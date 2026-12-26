import assert from 'node:assert/strict';
import PlayerHealthBar from '../src/ui/PlayerHealthBar.js';

const nodes=[];
function rectangle(){
  const node={
    setDepth(){return this;}, setOrigin(){return this;},
    setPosition(x,y){this.x=x;this.y=y;return this;},
    setDisplaySize(w,h){this.w=w;this.h=h;return this;},
    setVisible(value){this.visible=value;},
    destroy(){this.destroyed=true;}
  };
  nodes.push(node);
  return node;
}
const player={x:180,y:880,width:32,height:78,artHeight:84};
const playerData={hp:50,maxHp:100};
const bar=new PlayerHealthBar({player,playerData,add:{rectangle}});
assert.deepEqual(nodes,[bar.bg,bar.fill]);
assert.deepEqual([bar.bg.x,bar.bg.y,bar.bg.w,bar.bg.h],[180,823,40,5]);
assert.deepEqual([bar.fill.x,bar.fill.y,bar.fill.w,bar.fill.h],[160,823,20,5]);
player.x+=8;
player.scaleY=1.25;
playerData.hp=100;
bar.update();
assert.deepEqual([bar.fill.x,bar.fill.y,bar.fill.w,bar.fill.h],[168,802,40,5]);
playerData.hp=0;
bar.update();
assert.ok(nodes.every(n=>!n.visible));
bar.destroy();
assert.ok(nodes.every(n=>n.destroyed));
