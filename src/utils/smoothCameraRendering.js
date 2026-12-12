import Phaser from 'phaser';

// Keep the real following camera (including worldView and getWorldPoint)
// authoritative for gameplay. Only the Canvas draw uses the presentation view.
export default function installSmoothCameraRendering(scene) {
  const manager = scene.cameras;
  const camera = manager.main;
  const player = scene.player;
  const originalRender = manager.render;
  const Matrix = Phaser.GameObjects.Components.TransformMatrix;
  const presentation = Object.create(camera);
  presentation.matrix = new Matrix();
  presentation.matrixCombined = new Matrix();
  presentation.emit = camera.emit.bind(camera);
  const savedBarXs = [];
  let lastX = player.x, lastY = player.y, lastVelocity = 0;
  let lastSpeed = 1, lastRemainder = 0, displayX = player.x;

  const sample = (_time, delta) => {
    const world = scene.physics.world;
    const body = player.body;
    const speed = scene.getGameSpeed();
    const velocity = body?.velocity.x ?? 0;
    const walking = world.fixedStep && !world.isPaused && !scene.isGameplayPaused()
      && player.active && player.visible && body?.enable && body.moves
      && velocity > 0 && body.velocity.y === 0 && !body.blocked.right && Number.isFinite(delta);
    const previousDisplayX = displayX;
    displayX = player.x;
    if (walking && lastVelocity === velocity && lastSpeed === speed && player.y === lastY) {
      // Phaser 4.1 retains the real time left over from its fixed steps.
      // Stay at most one physics step behind, without extrapolating beyond the body.
      const stepMs = 1000 / world.fps * world.timeScale;
      const stepDistance = velocity / world.fps;
      const steps = Math.round((lastRemainder + delta - world._elapsed) / stepMs);
      const expected = steps * stepDistance;
      if (steps >= 0 && Math.abs(player.x - lastX - expected) < 1e-6
        && Math.abs(body.position.x - body.prevFrame.x - expected) < 1e-6) {
        const fraction = Math.max(0, Math.min(1, world._elapsed / stepMs));
        displayX = Math.max(previousDisplayX, player.x - stepDistance * (1 - fraction));
      }
    }
    lastX = player.x; lastY = player.y; lastVelocity = walking ? velocity : 0;
    lastSpeed = speed; lastRemainder = world._elapsed;
  };

  let activeRenderer;
  // Phaser's CameraManager renders synchronously after preRender has updated
  // the real camera. Forward its draw to the same renderer with a private view.
  const bridge = {
    render(renderScene, children, actualCamera) {
      const renderer = activeRenderer;
      const visual = player.visual;
      const offset = displayX - player.x;
      if (actualCamera !== camera || !visual?.active || offset === 0
        || player.x !== lastX || player.y !== lastY || scene.isGameplayPaused()
        || camera._follow !== player || camera.panEffect.isRunning) {
        return renderer.render(renderScene, children, actualCamera);
      }
      const followX = displayX - camera.followOffset.x - camera.width * camera.originX;
      const scrollX = camera.useBounds ? camera.clampX(followX) : followX;
      const shift = scrollX - camera.scrollX;
      presentation.scrollX = scrollX;
      presentation.matrix.copyFrom(camera.matrix).translate(-shift, 0);
      presentation.matrixCombined.copyFrom(camera.matrixCombined).translate(-shift, 0);
      const visualX = visual.x;
      const bars = scene.playerHealthBar?.nodes ?? [];
      // The sprite and its health bar follow the same display sample as the road.
      visual.x += offset;
      for (let i = 0; i < bars.length; i++) {
        savedBarXs[i] = bars[i].x;
        bars[i].x += offset;
      }
      try {
        renderer.render(renderScene, children, presentation);
        camera.dirty = presentation.dirty;
      } finally {
        visual.x = visualX;
        for (let i = 0; i < bars.length; i++) bars[i].x = savedBarXs[i];
      }
    }
  };
  manager.render = function(renderer, displayList) {
    activeRenderer = renderer;
    try {
      return originalRender.call(this, bridge, displayList);
    } finally {
      activeRenderer = null;
    }
  };
  scene.events.on('postupdate', sample);
  scene.events.once('shutdown', () => {
    scene.events.off('postupdate', sample);
    manager.render = originalRender;
    presentation.matrix.destroy();
    presentation.matrixCombined.destroy();
  });
}
