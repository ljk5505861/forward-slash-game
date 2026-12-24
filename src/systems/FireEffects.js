// Each strip starts at y. Frames are packed left to right on a 1920px sheet.
const clips = {
  zone: [0, 240, 96, 90, 25],
  sun: [1152, 160, 160, 30, 20],
  twin: [1632, 128, 128, 30, 20],
  ring: [1888, 160, 208, 12, 40],
  ball: [2096, 120, 80, 18, 30],
  impact: [2256, 160, 176, 14, 32],
  bomb: [2608, 120, 80, 12, 30],
  seed: [2688, 112, 64, 12, 30],
  spark: [2752, 64, 64, 7, 33],
  seedSpark: [2816, 64, 64, 7, 33],
};

export function loadFireArt(scene) {
  if (!scene.textures.exists('fire-fx')) {
    scene.load.image('fire-fx', new URL('../assets/fire-fx.webp', import.meta.url).href);
  }
}

function pose(image, name, ms) {
  const [, , , count, fps] = clips[name];
  const frame = name + (Math.floor((ms * fps) / 1000) % count);
  if (image.frame.name !== frame) image.setFrame(frame);
}

export function chest(enemy) {
  return enemy.y + (enemy.height || 0) / 2 - (enemy.artHeight || enemy.height || 80) * 0.51;
}

export class FireEffects {
  constructor(scene) {
    this.scene = scene;
    this.running = new Set();
    const sheet = scene.textures.get('fire-fx');
    if (!sheet.has('zone0')) {
      for (const [key, [y, w, h, n]] of Object.entries(clips)) {
        const cols = Math.floor(1920 / w);
        for (let i = 0; i < n; i++) sheet.add(key + i, 0, (i % cols) * w, y + Math.floor(i / cols) * h, w, h);
      }
    }
    scene.events.once('shutdown', () => this.clear());
  }

  image(name, x, y) {
    return this.scene.add.image(x, y, 'fire-fx', name + '0').setDepth(145);
  }

  // Gameplay time stops for menus and scales with the combat speed.
  play(owner, image, duration, draw, finish) {
    const start = this.scene.getGameplayTime();
    this.running.add({ owner, image, start, duration, draw, finish });
    draw(0, 0);
  }

  update(time) {
    this.running.forEach((job) => {
      const age = time - job.start;
      if (age < job.duration) return job.draw(age / job.duration, age);
      this.running.delete(job);
      job.image.destroy();
      job.finish?.();
    });
  }

  clear(owner) {
    this.running.forEach((job) => {
      if (owner && owner !== job.owner) return;
      this.running.delete(job);
      job.image.destroy();
    });
  }

  burst(owner, name, x, y, scale = 1) {
    const image = this.image(name, x, y).setScale(name === 'ring' ? scale * 0.7 : scale);
    const [, , , count, fps] = clips[name];
    this.play(owner, image, (1000 * count) / fps, (_, ms) => pose(image, name, ms));
  }

  fireball(target) {
    const { player } = this.scene;
    const dir = target.x >= player.x ? 1 : -1;
    const x = player.x + dir * 34,
      y = player.y + player.height / 2 - 52;
    const image = this.image('ball', x, y).setOrigin(80 / 120, 0.5);
    let tx = target.x,
      ty = chest(target);
    this.play(
      'fireball',
      image,
      Math.min(435, 130 + Math.abs(tx - x) * 0.64),
      (p, ms) => {
        if (this.scene.targeting.valid(target)) {
          tx = target.x;
          ty = chest(target);
        }
        pose(image, 'ball', ms);
        image
          .setPosition(x + (tx - x) * p, y + (ty - y) * p - Math.sin(p * Math.PI) * 12)
          .setRotation(Math.atan2(ty - y, tx - x))
          .setScale(Math.min(1, 0.45 + ms / 100));
      },
      () => this.burst('fireball', 'impact', tx, ty),
    );
  }

  seed(from, target, duration, generation, arc, onHit) {
    const image = this.image('seed', from.x, from.y).setOrigin(88 / 112, 0.5);
    const size = generation === 0 ? 1 : generation === 1 ? 0.68 : 0.52;
    let tx = target.x,
      ty = chest(target);
    this.play(
      'fire_seed',
      image,
      duration,
      (p, ms) => {
        pose(image, 'seed', ms);
        if (this.scene.targeting.valid(target)) {
          tx = target.x;
          ty = chest(target);
        }
        const dx = tx - from.x,
          dy = ty - from.y;
        image
          .setPosition(from.x + dx * p, from.y + dy * p - arc * Math.sin(Math.PI * p))
          .setRotation(Math.atan2(dy - arc * Math.PI * Math.cos(Math.PI * p), dx))
          .setScale(size * (generation ? 0.57 : 1), size);
      },
      () => {
        if (!this.scene.targeting.valid(target)) return;
        this.burst('fire_seed', 'seedSpark', target.x, chest(target), size);
        onHit();
      },
    );
  }

  bomb(x, y, radius, duration, flight) {
    const { player } = this.scene;
    const sx = player.x + 30,
      sy = player.y + player.height / 2 - 63;
    const bomb = this.image('bomb', sx, sy).setOrigin(80 / 120, 0.5).setScale(0.7);
    this.play(
      'burn_burst',
      bomb,
      flight,
      (p, ms) => {
        pose(bomb, 'bomb', ms);
        bomb.setPosition(sx + (x - sx) * p, sy + (y - sy) * p);
      },
      () => {
        const fire = this.image('zone', x, y - 12);
        this.play('burn_burst', fire, duration, (_, ms) => {
          pose(fire, 'zone', ms);
          fire
            .setScale((radius / 105) * 0.7 * Math.min(1, 0.14 + ms / 150), 1)
            .setAlpha(Math.min(1, (duration - ms) / 180));
        });
      },
    );
  }

  sun(image, second, now, lastPulse) {
    pose(image, second ? 'twin' : 'sun', now);
    image.setScale(1 + 0.065 * Math.exp(-(now - lastPulse) / 90));
  }

  ray(sun, enemy, dual) {
    const light = this.scene.add.graphics().setDepth(19);
    this.play('solar_flame', light, 300, (_, ms) => {
      light.clear();
      if (!this.scene.targeting.valid(enemy)) return;
      const strength = (dual ? 0.64 : 0.82) * 1.35 * Math.exp(-ms / 98);
      for (const [width, color, falloff] of [[6, 0xff821c, 15], [3, 0xffcb42, 6], [1.4, 0xfff5b0, 2]]) {
        light
          .lineStyle(width, color, strength / Math.sqrt(falloff))
          .lineBetween(sun.x, sun.y, enemy.x, chest(enemy));
      }
    });
    if (sun.frame.name.startsWith('sun')) this.burst('solar_flame', 'spark', enemy.x, chest(enemy), 0.72);
  }
}

// The game uses Phaser Canvas. Cache two recolored copies of each visible
// pose, sharing the artwork across enemies and preserving its original alpha.
const poses = new WeakMap();
function scorched(frame, flash) {
  let variants = poses.get(frame);
  if (!variants) {
    variants = [];
    poses.set(frame, variants);
  }
  if (variants[flash]) return variants[flash];
  const canvas = document.createElement('canvas');
  const w = (canvas.width = frame.cutWidth),
    h = (canvas.height = frame.cutHeight);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(frame.source.image, frame.canvasData.x, frame.canvasData.y, w, h, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h),
    d = pixels.data;
  const light = new Uint8Array(w * h);
  for (let k = 0; k < light.length; k++) light[k] = (d[k * 4] + d[k * 4 + 1] + d[k * 4 + 2]) / 3;
  for (let k = 0; k < light.length; k++) {
    const i = k * 4;
    if (!d[i + 3]) continue;
    const x = k % w,
      y = Math.floor(k / w);
    const contrast = Math.max(
      Math.abs(light[k] - (light[k - 2] || 0)),
      Math.abs(light[k] - (light[k - 2 * w] || 0)),
    );
    const edge = Math.max(0, Math.min(1, (contrast - 25) / 62));
    const patch = Math.sin(x * 0.19 + Math.cos(y * 0.13)) * Math.cos(y * 0.17 + x * 0.05);
    const heat = Math.min(1, 0.56 + 0.35 * patch + 0.25 * flash) * Math.min(1, light[k] / 76);
    const rim = (0.7 + 0.48 * flash) * edge;
    const spark = (Math.max(0, patch - 0.55) + flash * 0.4) * edge;
    d[i] = d[i] * (1 - 0.05 * heat) + heat * (65 + 139 * rim + 75 * spark);
    d[i + 1] = d[i + 1] * (1 - 0.54 * heat) + heat * (4 + 57 * rim + 76 * spark);
    d[i + 2] = d[i + 2] * (1 - 0.69 * heat) + heat * (9 * rim + 19 * spark);
  }
  ctx.putImageData(pixels, 0, 0);
  const source = { image: canvas, resolution: frame.source.resolution, scaleMode: frame.source.scaleMode };
  const copy = Object.create(frame);
  copy.source = source;
  Object.defineProperty(copy, 'canvasData', { value: { x: 0, y: 0 } });
  variants[flash] = copy;
  return copy;
}

export function syncScorch(enemy, burning) {
  const image = enemy.visual;
  if (!image?.renderCanvas || !!image.burnRender === burning) return;
  if (!burning) {
    image.renderCanvas = image.burnRender;
    delete image.burnRender;
    return;
  }
  const start = image.scene.getGameplayTime();
  image.burnRender = image.renderCanvas;
  image.renderCanvas = (renderer, src, camera, parent) => {
    const age = (src.scene.getGameplayTime() - start) % 600;
    const flash = Math.exp(-((age / 95) ** 2));
    camera.addToRenderList(src);
    renderer.batchSprite(src, scorched(src.frame, 0), camera, parent);
    if (flash > 0.015) {
      const alpha = src.alpha;
      src.alpha = alpha * flash;
      renderer.batchSprite(src, scorched(src.frame, 1), camera, parent);
      src.alpha = alpha;
    }
  };
}
