import { prepareHeroSheet } from './enemyPalette.js';
import { attachMotion } from './duelMotion.js';
export default function createPlayer(scene, cfg, groundTopY) {
  const player = scene.add
    .rectangle(
      cfg.startX,
      groundTopY - cfg.height / 2,
      cfg.width,
      cfg.height,
      0x1687ff,
      1,
    )
    .setStrokeStyle(8, 0x0b4fb3, 1)
    .setDepth(20);

  scene.physics.add.existing(player);
  player.body.setCollideWorldBounds(true);
  player.body.setAllowGravity(true);
  player.body.setSize(
    cfg.bodyWidth || Math.round(cfg.width * 0.72),
    cfg.bodyHeight || Math.round(cfg.height * 0.9),
  );
  player.body.setOffset(
    (cfg.width - player.body.width) / 2,
    cfg.height - player.body.height,
  );
  player.body.setMaxVelocity(260, 1600);
  player.groundY = groundTopY - cfg.height / 2;

  if (!scene.textures?.exists('cozy-combat') || !scene.add?.image) return player;

  const height = Math.round(cfg.visualHeight || cfg.height * 1.55);
  const visual = scene.add.image(player.x, player.y, 'cozy-combat', 0)
    .setDisplaySize(height, height)
    .setOrigin(0.5, 1 - cfg.height / 2 / height)
    .setDepth(player.depth + 1);
  player.visual = visual;
  prepareHeroSheet(scene.textures);
  const animate = attachMotion(scene,player,'hero');
  const scale = visual.scaleX;
  player.setFillStyle(0xffffff, 0).setStrokeStyle(0, 0x000000, 0);

  const syncVisual = () => {
    if (!visual.active || !player.active) return;
    visual.setPosition(player.x, player.y).setAlpha(player.alpha)
      .setVisible(player.visible).setRotation(player.rotation)
      .setScale(scale * player.scaleX, scale * player.scaleY);
    animate?.();
    if (visual.depth !== player.depth + 1) visual.setDepth(player.depth + 1);
  };
  const cleanup = () => {
    scene.events.off('postupdate', syncVisual);
    scene.events.off('shutdown', cleanup);
    if (visual.active) visual.destroy();
  };
  scene.events.on('postupdate', syncVisual);
  scene.events.once('shutdown', cleanup);
  player.once('destroy', cleanup);
  return player;
}
