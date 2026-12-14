// Canvas and DOM share the platform's offline Simplified Chinese sans family.
export const UI_FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", "Source Han Sans SC", sans-serif';

export function installUiText(factory) {
  const text = factory.text.bind(factory);
  factory.text = (x, y, value, style = {}) => text(x, y, value, {
    ...style,
    fontFamily: UI_FONT,
    fontStyle: style.fontStyle || (style.backgroundColor ? '500' : 'normal'),
    strokeThickness: Math.min(style.strokeThickness ?? 0, 2),
  });
}
