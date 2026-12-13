import { DESIGN_WIDTH, DESIGN_HEIGHT } from '../config/gameConfig.js';
import { formatArtifactSelectionOption, SelectionState } from './selectionFormatters.js';
import { makeInteractive } from './interactive.js';

const DEPTH=3700, WHITE='#f2f6ff', MUTED='#cbd6ee';

export default class ArtifactRewardPanel {
  constructor(scene){ this.scene=scene; this.nodes=[]; this.cards=[]; this.detailNodes=[]; this.state=new SelectionState(); this.isOpen=false; }
  show({title='获得一个 Boss 奖励',options=[],onConfirm}={}){
    this.hide(); this.isOpen=true; this.options=options; this.onConfirm=onConfirm; this.formatted=options.map(formatArtifactSelectionOption); this.state.open();
    const add=this.scene.add;
    this.nodes.push(add.rectangle(DESIGN_WIDTH/2,DESIGN_HEIGHT/2,DESIGN_WIDTH,DESIGN_HEIGHT,0x07101f,.18).setScrollFactor(0).setDepth(DEPTH));
    // Stepped inset corners on one shared gray-blue pixel panel.
    const border=add.graphics().setScrollFactor(0).setDepth(DEPTH+1);
    border.fillStyle(0x27374b,1); border.fillRect(28,358,664,260); border.fillRect(40,346,640,284);
    border.fillStyle(0x8498ae,1); border.fillRect(40,350,640,4); border.fillRect(32,358,4,260); border.fillRect(684,358,4,260); border.fillRect(40,622,640,4);
    border.fillStyle(0x43566e,1); border.fillRect(40,358,640,260);
    this.nodes.push(border);
    this.text(DESIGN_WIDTH/2,386,title,{fontSize:'30px',fontStyle:'bold'},[.5,.5]);
    this.createOptions(); this.createDetails(null); this.createDebug();
  }
  text(x,y,s,style={},origin=[0,0]){
    const n=this.scene.add.text(x,y,s,{fontFamily:'Arial',fontSize:'23px',color:WHITE,wordWrap:{width:600,useAdvancedWrap:true},...style}).setOrigin(...origin).setScrollFactor(0).setDepth(DEPTH+3); this.nodes.push(n); return n;
  }
  createOptions(){
    this.formatted.forEach((f,i)=>{
      const x=160+i*200,y=510;
      const hit=this.scene.add.rectangle(x,y,184,184,0x1c2d42,.32).setStrokeStyle(2,0x9fb3ca,.4).setScrollFactor(0).setDepth(DEPTH+2);
      const icon=this.scene.add.image(x,y-21,'relic-icons',f.iconFrame).setDisplaySize(112,112).setScrollFactor(0).setDepth(DEPTH+3);
      const name=this.text(x,y+55,f.title,{fontSize:'24px',align:'center',wordWrap:{width:174}},[.5,.5]);
      const group=[hit,icon,name]; this.nodes.push(hit,icon);
      group.forEach(n=>makeInteractive(n).on('pointerdown',()=>this.select(i)));
      this.cards.push({root:hit,nodes:group,x,y});
    });
  }
  select(i){
    const result=this.state.selectOrConfirm(i,this.options[i],o=>this.onConfirm?.(o));
    if(result==='locked')return;
    if(result==='rejected'){this.updateDebug();return;}
    if(result==='confirmed'){this.hide();return;}
    this.cards.forEach((c,idx)=>{ const on=idx===i; c.root.setStrokeStyle(on?4:2,on?0xe0e9f8:0x9fb3ca,on?1:.4); c.nodes.forEach(n=>n.setAlpha(on?1:.74)); });
    this.createDetails(this.formatted[i]); this.updateDebug();
  }
  createDetails(f){
    const old=new Set(this.detailNodes); this.detailNodes.forEach(n=>n.destroy()); this.nodes=this.nodes.filter(n=>!old.has(n)); this.detailNodes=[];
    const lines=f?.detailLines||[];
    const title=this.text(42,654,lines[0]||'点击遗物查看详情',{fontSize:f?'32px':'24px',color:f?WHITE:MUTED,stroke:'#172333',strokeThickness:4});
    const body=this.text(42,703,lines.slice(1).join('；'),{fontSize:'25px',stroke:'#172333',strokeThickness:4,wordWrap:{width:636,useAdvancedWrap:true}});
    const hint=this.text(42,776,f?'再次点击选中遗物领取':'',{fontSize:'20px',color:MUTED,stroke:'#172333',strokeThickness:3});
    this.detailNodes.push(title,body,hint);
  }
  createDebug(){if(!this.scene.debugMode)return;this.debugText=this.text(28,1220,'',{fontSize:'14px',color:'#ffd166'});this.updateDebug();}
  updateDebug(){this.debugText?.setText(`artifact index=${this.state.selectedIndex} id=${this.state.selectedOption?.artifactId||this.state.selectedOption?.id||'-'} locked=${this.state.confirmed}`);}
  hide(){this.nodes.forEach(n=>{n.removeAllListeners?.();n.destroy();});this.nodes=[];this.cards=[];this.detailNodes=[];this.debugText=null;this.state.close();this.isOpen=false;}
  destroy(){this.hide();}
}
