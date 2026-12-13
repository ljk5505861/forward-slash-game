// All skill surfaces use the named frames from the same transparent pixel atlas.
export const SKILL_ICON_TEXTURE = 'skill-icons';

export function addSkillIcon(scene, x, y, skillId, size) {
  return scene.add.image(x, y, SKILL_ICON_TEXTURE, skillId)
    .setOrigin(0.5).setDisplaySize(size, size);
}
