import { DESIGN_WIDTH, DESIGN_HEIGHT } from '../config/gameConfig.js';
import { SKILLS } from '../config/skills.js';
import { formatSkillSelectionOption } from './selectionFormatters.js';
import { drawShopIcon } from './shopIcons.js';
import { addSkillIcon } from './skillIcons.js';
import { makeInteractive } from './interactive.js';

const DEPTH=4400;
const WHITE='#f9fbff',MUTED='#dae6f4';
export default class ShopPanel {
  constructor(scene) { this.scene=scene; this.nodes=[]; this.isOpen=false; this.reason=null; }
  show({items=[],reason=null}={}) {
    if(this.isOpen) return;
    this.isOpen=true; this.items=items; this.reason=reason; this.mode='buy';
    this.selectedId=null; this.page=0; this.detailPage=0; this.expanded=false; this.notice='';
    this.scene.beginGameplayPause?.(); this.render();
  }
  add(node,depth=DEPTH+2) { node.setScrollFactor(0).setDepth(depth); this.nodes.push(node); return node; }
  text(x,y,value,style={},origin=[0,0]) {
    return this.add(this.scene.add.text(x,y,value,{
      fontSize:'24px',color:WHITE,stroke:'#25486a',strokeThickness:0,
      wordWrap:{width:620,useAdvancedWrap:true},...style
    }).setOrigin(...origin));
  }
  button(x,y,width,label,callback,{disabled=false,fee=null}={}) {
    // The visible plate is narrower than the original touch target.
    const w=width===206 ? 146 : width===172 ? 136 : width;
    const h=width===200?62:52;
    const plate=this.add(this.scene.add.graphics());
    plate.fillStyle(disabled?0x536e88:0x455e82,disabled ? .55 : .82);
    plate.fillRoundedRect(x-w/2,y-h/2,w,h,7);
    plate.lineStyle(2,0x172e48,disabled ? .45 : .8);
    plate.strokeRoundedRect(x-w/2,y-h/2,w,h,7);
    plate.lineStyle(2,0xc3ddf4,disabled ? .12 : .32);
    plate.lineBetween(x-w/2+7,y-h/2+3,x+w/2-7,y-h/2+3);
    const box=this.add(this.scene.add.rectangle(x,y,width,64,0,0));
    const size=label.startsWith('出售一件 · ')?17:label.length===2?26:22;
    const caption=this.text(fee===null?x:x-29,y,label,{fontSize:size+'px',fontStyle:'600',color:disabled?'#d1dce6':WHITE,
      strokeThickness:0,align:'center'},[.5,.5]);
    if(caption.width>w-10) caption.setScale((w-10)/caption.width);
    if(fee!==null) {
      this.add(drawShopIcon(this.scene,x+15,y,'fortune_coin',24));
      const amount=this.text(x+30,y,String(fee),{fontSize:'21px',color:disabled?MUTED:'#ffe382'},[0,.5]);
      if(amount.width>38) amount.setScale(38/amount.width);
    }
    if(!disabled) makeInteractive(box).on('pointerdown',()=>{ if(this.isOpen) callback(); });
    return box;
  }
  clearNodes() {
    this.nodes.forEach(node=>{node.removeAllListeners?.();node.destroy();}); this.nodes=[];
  }
  render() {
    if(!this.isOpen) return;
    this.clearNodes();
    const system=this.scene.shopSystem;
    // Keep the existing live HUD and tray visible, but block input underneath.
    makeInteractive(this.add(this.scene.add.rectangle(360,640,DESIGN_WIDTH,DESIGN_HEIGHT,0,0),DEPTH));
    // Behind props, player and HUD. Removed with the rest of the shop.
    this.add(this.scene.add.rectangle(360,455,720,910,0x3879b5,.56),.5);
    this.add(this.scene.add.image(602,920,'vendor-cart').setOrigin(.5,1).setDisplaySize(140,100));
    if(this.mode!=='buy') this.text(360,252,this.mode==='sell'?'出售道具':'选择替换的技能',{fontSize:'22px',fontStyle:'bold'},[.5,0]);
    if(this.mode==='replace') { this.renderReplacement(); return; }
    this.items=system.currentItems;
    const selling=this.mode==='sell', all=selling?system.ownedItems():this.items;
    this.page=Math.min(this.page,Math.max(0,Math.ceil(all.length/4)-1));
    const items=selling?all.slice(this.page*4,this.page*4+4):all;
    items.forEach((item,index)=>this.card(item,index,selling));
    if(selling && !all.length) this.text(360,364,'还没有可出售的道具',{color:MUTED},[0.5,0]);
    if(selling && all.length>4) {
      this.button(230,465,124,'上一页',()=>{this.page--;this.selectedId=null;this.render();},{disabled:this.page===0});
      this.text(360,465,(this.page+1)+' / '+Math.ceil(all.length/4),{fontSize:'20px'},[0.5,0.5]);
      this.button(490,465,124,'下一页',()=>{this.page++;this.selectedId=null;this.render();},{disabled:(this.page+1)*4>=all.length});
    }
    const selected=items.find(item=>item.id===this.selectedId);
    if(selected) this.details(selected,selling);
    else {
      this.text(62,513,selling?'点击道具查看返还金额':'点击商品查看效果',{color:MUTED});
      this.button(615,546,206,selling?'出售一件':'购买',null,{disabled:true});
    }
    this.message=this.text(216,772,this.notice,{fontSize:'19px',color:'#fff2c2',wordWrap:{width:300}});
    if(system.normal) {
      this.button(96,selected?.kind==='skill'?766:722,172,selling?'返回购买':'切换出售',()=>{
        this.mode=selling?'buy':'sell';this.selectedId=null;this.page=0;this.notice='';this.render();
      });
      if(!selling) this.button(615,620,206,'刷新',()=>{
        const result=system.refresh();this.notice=result.message||result.reason;
        if(result.ok) {this.selectedId=null;this.expanded=false;} this.render();
      },{fee:system.refreshPrice,disabled:(this.scene.playerData.gold||0)<system.refreshPrice});
      else this.text(62,654,'按购入价的50%返还，每次出售一件',{fontSize:'20px',color:MUTED});
    }
    this.button(615,694,206,'离开',()=>this.hide({resume:true}));
  }
  card(item,index,selling) {
    const system=this.scene.shopSystem, x=138+index*150, bought=!selling&&system.purchased.has(item.id);
    const hit=this.add(this.scene.add.rectangle(x,selling?375:380,148,selling?116:126,0,0));
    makeInteractive(hit).on('pointerdown',()=>{this.selectedId=item.id;this.expanded=false;this.detailPage=0;this.notice='';this.render();});
    if(item.id===this.selectedId) {
      for(const dx of [-1,1]) for(const dy of [-1,1]){
        this.add(this.scene.add.rectangle(x+dx*40,350+dy*46,15,4,0xffe595));
        this.add(this.scene.add.rectangle(x+dx*46,350+dy*40,4,15,0xffe595));
      }
    }
    const icon=item.kind==='skill'?addSkillIcon(this.scene,x,350,item.skillId,76):drawShopIcon(this.scene,x,350,item.itemId||item.id);
    this.add(icon).setAlpha(bought ? .35 : 1);
    if(bought) {
      this.text(x,418,'已售出',{fontSize:'22px',color:MUTED},[.5,.5]);
      return;
    }
    const price=this.text(x+17,418,String(item.price)+(selling?' ×'+item.units:''),{
      fontSize:selling?'20px':'28px',color:'#ffe382',fontStyle:'bold',strokeThickness:0,
    },[.5,.5]);
    this.add(drawShopIcon(this.scene,x-price.width/2-3,418,'fortune_coin',30));
    if(!selling&&system.normal) {
      this.add(drawShopIcon(this.scene,x+57,285,item.locked?'locked':'open',32));
      // The lock ends at y=317, exactly where the item's touch area begins.
      const lockHit=this.add(this.scene.add.rectangle(x+25,284,100,66,0,0),DEPTH+3);
      makeInteractive(lockHit).on('pointerdown',()=>{system.toggleLock(item.id);this.render();});
    }
  }
  details(item,selling) {
    const system=this.scene.shopSystem;
    if(item.kind==='skill') system.syncSkillOffer(item);
    const formatted=item.kind==='skill'?formatSkillSelectionOption(item,this.scene.playerData,this.scene.runMode):null;
    const heading=item.name+(formatted?'  '+formatted.levelText:'');
    this.text(62,496,heading,{fontSize:'27px',fontStyle:'bold',wordWrap:{width:442}});
    const main=formatted?(formatted.purposeLines||[]).join('；'):item.description;
    if(this.expanded && formatted) {
      const rows=[main,...(formatted.effectLines||[]),...(formatted.milestoneRows||[]).map(row=>'Lv.'+row.level+'：'+row.text)];
      // Short pages keep every line within the viewport; no cropping or browser-specific mask.
      const lines=rows.flatMap(row=>this.wrap(row,18)), pages=Math.max(1,Math.ceil(lines.length/3));
      this.detailPage=Math.min(this.detailPage,pages-1);
      this.text(62,543,lines.slice(this.detailPage*3,this.detailPage*3+3).join('\n'),{fontSize:'21px',lineSpacing:1,color:WHITE});
      this.button(348,688,188,(this.detailPage+1)+'/'+pages+' 下一页',()=>{this.detailPage=(this.detailPage+1)%pages;this.render();},{disabled:pages===1});
    } else this.text(62,543,this.wrap(main,18).slice(0,3).join('\n'),{fontSize:main.length<=14?'24px':'21px',lineSpacing:1});
    if(formatted) this.button(122,688,172,this.expanded?'收起详情':'完整详情',()=>{this.expanded=!this.expanded;this.detailPage=0;this.render();});
    const bought=!selling&&system.purchased.has(item.id);
    const label=selling?'出售一件 · '+item.price+' 金币':bought?'已售出':this.scene.playerData.gold<item.price?'金币不足':'购买';
    this.button(615,546,206,label,()=>{
      const result=selling?system.sell(item.unitId):system.buy(item.id);
      if(result.needsReplacement) {this.mode='replace';this.pendingOfferId=item.id;this.replacementIndex=null;this.render();return;}
      this.notice=result.message||result.reason;
      if(selling&&result.ok)this.selectedId=null;
      this.render();
    },{disabled:bought||(!selling&&!system.canBuy(item))});
  }
  wrap(value,width) {
    const out=[];
    for(const paragraph of String(value||'').split('\n')) {
      let row='',units=0;
      for(const char of paragraph) {
        const size=/[\x00-\xff]/.test(char)?0.55:1;
        if(units+size>width) {out.push(row);row='';units=0;}
        row+=char;units+=size;
      }
      if(row)out.push(row);
    }
    return out;
  }
  renderReplacement() {
    this.text(42,318,'选中要换掉的技能，再确认购买；取消不扣金币。',{fontSize:'23px'});
    this.scene.playerData.skills.forEach((skill,index)=>{
      const x=140+(index%3)*220,y=458+Math.floor(index/3)*132;
      this.button(x,y,200,(SKILLS[skill.id]?.name||skill.id)+'\nLv.'+skill.level,()=>{
        this.replacementIndex=index;this.render();
      });
      if(this.replacementIndex===index) this.text(x,y+38,'已选中',{fontSize:'20px',color:'#ffda80'},[0.5,0]);
    });
    this.text(42,669,this.notice||'',{fontSize:'20px',color:'#fff2c2'});
    this.button(190,741,280,'取消 / 返回商店',()=>{this.mode='buy';this.pendingOfferId=null;this.notice='';this.render();});
    this.button(530,741,280,'确认替换并购买',()=>{
      const result=this.scene.shopSystem.buy(this.pendingOfferId,{replaceIndex:this.replacementIndex});
      this.notice=result.message||result.reason;
      if(result.ok) {this.mode='buy';this.pendingOfferId=null;}
      this.render();
    },{disabled:this.replacementIndex===null});
  }
  buy(itemId) {
    const result=this.scene.shopSystem.buy(itemId);this.notice=result.message||result.reason;this.render();
  }
  hide({resume=true}={}) {
    if(!this.isOpen) return;
    this.isOpen=false;this.clearNodes();this.pendingOfferId=null;this.items=[];this.selectedId=null;
    this.message=null;
    const reason=this.reason;this.reason=null;
    if(resume) this.scene.shopSystem?.closeCurrent({resume:true});
    else if(this.scene.shopSystem?.currentShopReason===reason) this.scene.shopSystem.currentShopReason=null;
  }
  destroy({resume=false}={}) { this.hide({resume}); }
}
