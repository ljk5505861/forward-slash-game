import { DESIGN_WIDTH, DESIGN_HEIGHT } from '../config/gameConfig.js';
import { SKILLS } from '../config/skills.js';
import { formatSkillSelectionOption } from './selectionFormatters.js';
import { drawShopIcon } from './shopIcons.js';
import { addSkillIcon } from './skillIcons.js';
import { makeInteractive } from './interactive.js';

const DEPTH=4400;
const WHITE='#edf4ff',MUTED='#dae6f4';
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
      fontSize:'24px',color:WHITE,stroke:'#25486a',strokeThickness:2,
      wordWrap:{width:620,useAdvancedWrap:true},...style
    }).setOrigin(...origin));
  }
  button(x,y,width,label,callback,{disabled=false}={}) {
    const box=this.add(this.scene.add.rectangle(x,y,width,64,disabled?0x516b83:0x28486a,0.92).setStrokeStyle(2,0x193149,1));
    this.text(x,y,label,{fontSize:'21px',fontStyle:'500',color:disabled?'#c3d2dd':WHITE,wordWrap:{width:width-10},align:'center'},[0.5,0.5]);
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
    this.add(this.scene.add.image(602,920,'vendor-cart').setOrigin(.5,1).setDisplaySize(144,117));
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
      this.text(36,535,selling?'点击道具查看返还金额':'点击商品查看效果',{color:MUTED});
      this.button(595,548,206,selling?'出售一件':'购买',null,{disabled:true});
    }
    this.message=this.text(225,808,this.notice,{fontSize:'19px',color:'#fff2c2',wordWrap:{width:300}});
    if(system.normal) {
      this.button(122,764,172,selling?'返回购买':'切换出售',()=>{
        this.mode=selling?'buy':'sell';this.selectedId=null;this.page=0;this.notice='';this.render();
      });
      if(!selling) this.button(595,630,206,'刷新 · '+system.refreshPrice+' 金币',()=>{
        const result=system.refresh();this.notice=result.message||result.reason;
        if(result.ok) {this.selectedId=null;this.expanded=false;} this.render();
      },{disabled:(this.scene.playerData.gold||0)<system.refreshPrice});
      else this.text(36,672,'按购入价的50%返还，每次出售一件',{fontSize:'20px',color:MUTED});
    }
    this.button(595,712,206,'离开',()=>this.hide({resume:true}));
  }
  card(item,index,selling) {
    const system=this.scene.shopSystem, x=111+index*166, bought=!selling&&system.purchased.has(item.id);
    const hit=this.add(this.scene.add.rectangle(x,350,152,156,0,0));
    makeInteractive(hit).on('pointerdown',()=>{this.selectedId=item.id;this.expanded=false;this.detailPage=0;this.notice='';this.render();});
    if(item.id===this.selectedId) {
      for(const dx of [-1,1]) for(const dy of [-1,1]){
        this.add(this.scene.add.rectangle(x+dx*43,330+dy*50,18,4,0xffe595));
        this.add(this.scene.add.rectangle(x+dx*50,330+dy*43,4,18,0xffe595));
      }
    }
    const icon=item.kind==='skill'?addSkillIcon(this.scene,x,330,item.skillId,76):drawShopIcon(this.scene,x,330,item.icon,item.color,84);
    this.add(icon).setAlpha(bought ? .35 : 1);
    this.text(x,404,bought?'已售出':item.price+' 金币'+(selling?' ×'+item.units:''),{
      fontSize:selling?'20px':'24px',color:bought?MUTED:'#ffdf87',fontStyle:'bold',
    },[.5,.5]);
    if(!selling&&system.normal&&!bought) {
      const lock=this.add(this.scene.add.graphics());
      lock.lineStyle(3,item.locked?0xffda80:0x25486a,1);
      lock.strokeRoundedRect(x-10,461,20,17,3);
      lock.beginPath();lock.arc(x+(item.locked?0:7),461,7,Math.PI,Math.PI*2,false);lock.strokePath();
      const lockHit=this.add(this.scene.add.rectangle(x,465,100,66,0,0),DEPTH+3);
      makeInteractive(lockHit).on('pointerdown',()=>{system.toggleLock(item.id);this.render();});
    }
  }
  details(item,selling) {
    const system=this.scene.shopSystem;
    if(item.kind==='skill') system.syncSkillOffer(item);
    const formatted=item.kind==='skill'?formatSkillSelectionOption(item,this.scene.playerData,this.scene.runMode):null;
    const heading=item.name+(formatted?'  '+formatted.levelText:'');
    this.text(36,509,heading,{fontSize:'27px',fontStyle:'bold',wordWrap:{width:442}});
    const main=formatted?(formatted.purposeLines||[]).join('；'):item.description;
    if(this.expanded && formatted) {
      const rows=[main,...(formatted.effectLines||[]),...(formatted.milestoneRows||[]).map(row=>'Lv.'+row.level+'：'+row.text)];
      // Short pages keep every line within the viewport; no cropping or browser-specific mask.
      const lines=rows.flatMap(row=>this.wrap(row,18)), pages=Math.max(1,Math.ceil(lines.length/3));
      this.detailPage=Math.min(this.detailPage,pages-1);
      this.text(36,554,lines.slice(this.detailPage*3,this.detailPage*3+3).join('\n'),{fontSize:'21px',lineSpacing:1,color:WHITE});
      this.button(348,688,188,(this.detailPage+1)+'/'+pages+' 下一页',()=>{this.detailPage=(this.detailPage+1)%pages;this.render();},{disabled:pages===1});
    } else this.text(36,554,this.wrap(main,18).slice(0,3).join('\n'),{fontSize:'21px',lineSpacing:1});
    if(formatted) this.button(122,688,172,this.expanded?'收起详情':'完整详情',()=>{this.expanded=!this.expanded;this.detailPage=0;this.render();});
    const bought=!selling&&system.purchased.has(item.id);
    const label=selling?'出售一件 · '+item.price+' 金币':bought?'已售出':'购买 · '+item.price+' 金币';
    this.button(595,548,206,label,()=>{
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
