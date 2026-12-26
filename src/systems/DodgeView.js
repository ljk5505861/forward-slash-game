import { CombatEvents } from '../core/CombatEvents.js';

const streaks = [[-25,18,12],[-10,23,-4],[7,24,9],[17,14,-5]];
const offsets = [-6,6,-11];
const opacity = [.44,.25,.16];

export function bindDodgeView(system) {
  const s = system.scene, v = s.player?.visual;
  if (!v || !s.textures?.createCanvas) return;
  const n = v.frame.cutWidth;
  const texture = s.textures.createCanvas('body-dodge', n, n);
  const ctx = texture.context;
  const ghosts = offsets.map((_,i) => s.add.image(0,0,texture.key).setVisible(false).setDepth(20.3+i*.1));
  const wind = s.add.graphics().setDepth(20.85);
  let start = null, high, removed = false;

  function dodge(event) {
    if (event.forced) return;
    start = s.getGameplayTime();
    high = system.getLevel('shadow_fist') === 9;
    const f = v.frame;
    const copy = () => ctx.drawImage(f.source.image,f.cutX,f.cutY,n,n,0,0,n,n);
    ctx.clearRect(0,0,n,n);
    ctx.save();
    copy();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(129,73,239,.74)';
    ctx.fillRect(0,0,n,n);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.shadowColor = '#cdafff';
    ctx.shadowBlur = 4;
    copy();
    ctx.restore();
    texture.refresh();
  }

  function render() {
    if (start === null) return;
    const age = s.getGameplayTime()-start;
    wind.clear();
    if (age >= 180) {
      start = null;
      ghosts.forEach(g => g.setVisible(false));
      v.setAlpha(s.player.alpha);
      return;
    }
    // Start slightly into the fade so the triggering frame is visible.
    const u = (age+10)/190;
    const k = Math.min(1,u*5,(1-u)/.67);
    const t = u<.3 ? 1-(1-u/.3)**3 : .5+.5*Math.cos(Math.PI*(u-.3)/.7);
    const {x,y,alpha} = s.player;
    v.setAlpha(alpha*(1-.66*k));
    ghosts.forEach((g,i) => {
      g.setVisible(high || i===0).setOrigin(v.originX,v.originY).setPosition(x+offsets[i]*t,y)
        .setScale(v.scaleX,v.scaleY).setAlpha((high ? opacity[i] : .46)*k);
    });
    for (const [dy,w,offset] of streaks) {
      const a=x+offset+13-24*u, b=a-w*t;
      wind.fillStyle(0x8456e8,.68*k).fillTriangle(a,y+dy,b,y+dy+1,b,y+dy-1.4);
      wind.fillStyle(0xf4eaff,.9*k).fillTriangle(a-1,y+dy,b+2,y+dy+.52,b+2,y+dy-.55);
    }
  }

  const off = s.eventBus.on(CombatEvents.PLAYER_DODGED,dodge);
  s.events.on('postupdate',render);
  s.events.once('shutdown',remove);
  function remove() {
    if (removed) return;
    removed = true;
    off();
    s.events.off('postupdate',render);
    s.events.off('shutdown',remove);
    if (start !== null && v.active) v.setAlpha(s.player.alpha);
    ghosts.forEach(g => g.destroy());
    wind.destroy();
    s.textures.remove(texture.key);
  }
  return remove;
}
