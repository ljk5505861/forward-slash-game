# 最近变更

## 分支验证 · v0.11.108 · feat/sword-rows-011108

御剑术待机中心 x=48，纵向间距 30，神话改为金剑、流光和金色命中。战斗倍率和剑匣继承不变。构建、6 项范围规则及 16 项专项通过。Chromium 竖屏核对普通和神话单剑、四剑，补测 2、3 柄排布和清理。未合并。

## 已合入 #299 · v0.11.107 · fix/jade-pair-011107

固定角色横坐标为 180，移除出发镜头偏移，等级标记随角色对齐。构建、6 项范围规则、19 项专项通过。Chromium 竖屏实跑 8 秒，480 个采样点横坐标为 180（浮点误差内）。剑匣和御剑术未改。

## 已合入 #298 · v0.11.106 · feat/jade-sheath-011104

燃烧弹弹体、地火宽度、满层爆圈缩至原来的 70%，保留伤害和落点。构建、范围测试与 16 项专项通过。Chromium 对照 9 级火系与六技能同屏，卸载后特效清空。

## 分支验证 · v0.11.105 · feat/jade-sheath-011104

在 #298 补齐火球、原色火种、燃爆地火与爆圈、双日细光束。双日可见像素沿用原图。御剑待机浮动减半，保留攻击轨迹和命中特效。构建、范围规则、16 项专项及 Chromium 竖屏火系与六技能同屏运行检查通过。未合并。

## 分支验证 · v0.11.104 · feat/jade-sheath-011104

正式模式青玉剑匣增加剑纹聚光、每发闪光、渐细拖尾、定向碎光与终点消散。保留 760 毫秒飞行时间和原判定。构建、范围测试及 15 项专项通过。Chromium 竖屏运行 9 级双发和遗物三发，核对中途移除。未合并。

## 已合入 · v0.11.103 · feat/jade-sheath-011103

正式模式接入青玉剑匣、双飘带、渐亮剑纹和虚幻剑。实跑核对 9 级双发、遗物三发、命中跟随和卸载。御剑术仅导出原命中绘制函数，镜头与轨迹保持不变。#297 已合入。

## 已合入 · v0.11.102 · feat/build-rewards-011102

正式三选一按持有数量抽类型、按流派补齐和升级，关卡奖励加入品质概率补偿。记录 2D 开发参考。三选一模拟与竖屏实跑覆盖开窗、刷新、确认、恢复战斗。[#296](https://github.com/ljk5505861/forward-slash-game/pull/296)

## 已合入 · v0.11.101 · art/jade-flight-011101

[#295](https://github.com/ljk5505861/forward-slash-game/pull/295) 补修让贯穿起点按受击对象的本帧显示位置更新。命中首帧展开至 58 像素，120 毫秒内消散，替代原 183 毫秒渐展。实跑前进、普攻击退时检查胸口相对偏移。补测目标销毁、特效到期和清理。
正式模式御剑术接入青玉剑图集与动态剑穗。原战斗判定不变，剑匣、剑冢未改。构建、15 项专项、6 项范围规则通过。Phaser 实跑核对了单剑、四剑、近远出击及神话追击，四次重绑与场景重启无残留。手机验收见 TODO。

## 已合并记录

首次整理以 main 的 4298c26 为准。下表按 PR 倒序列出最近 20 条合并记录，含一次合到其他分支的记录。查看具体测试、限制和手机待验项请打开相应 PR。合并状态不等于手机验收通过。

| PR | 变更 | 后续状态 |
| --- | --- | --- |
| [#293](https://github.com/ljk5505861/forward-slash-game/pull/293) | v0.11.100 保留远山背景，恢复原版土路 | 原 PR 报告构建和 13 项专项通过，全套有 82 项历史失败，无新增。手机拼接待复核 |
| [#292](https://github.com/ljk5505861/forward-slash-game/pull/292) | v0.11.99 更新蓝天远山、草皮和岩土地面 | 地面部分被 #293 撤回 |
| [#291](https://github.com/ljk5505861/forward-slash-game/pull/291) | v0.11.98 正式模式组内下一波提前 1 秒生成 | 详见原 PR |
| [#290](https://github.com/ljk5505861/forward-slash-game/pull/290) | v0.11.97 主角配色与怪物 B 版统一，减弱紫调 | 详见原 PR |
| [#289](https://github.com/ljk5505861/forward-slash-game/pull/289) | v0.11.96 正式模式全部 23 种怪物按 B 版加深配色、减弱紫调 | 详见原 PR |
| [#288](https://github.com/ljk5505861/forward-slash-game/pull/288) | v0.11.95 修复普通怪物行走顿挫和战士换步跳动 | 详见原 PR |
| [#287](https://github.com/ljk5505861/forward-slash-game/pull/287) | v0.11.94 将临时技能刷新按钮补入主分支 | 临时测试，见待办 |
| [#286](https://github.com/ljk5505861/forward-slash-game/pull/286) | v0.11.94 临时测试用技能三选一刷新 | 仅合入火系分支，主线见 #287 |
| [#285](https://github.com/ljk5505861/forward-slash-game/pull/285) | v0.11.93 火球、火种、燃爆、太阳与统一灼烧特效 | 详见原 PR |
| [#284](https://github.com/ljk5505861/forward-slash-game/pull/284) | v0.11.92 修复角色面板误开战、收剑缺损，区分放松与战斗站姿 | 原 PR 报告触屏模拟及挥剑六帧检查通过 |
| [#283](https://github.com/ljk5505861/forward-slash-game/pull/283) | 开发流程：按改动范围实测、复查动作和交互、修复后复测 | 仅流程更新 |
| [#282](https://github.com/ljk5505861/forward-slash-game/pull/282) | v0.11.90 主界面出发、追击步态、挥剑和全体角色比例 | 详见原 PR |
| [#281](https://github.com/ljk5505861/forward-slash-game/pull/281) | v0.11.89 采用原图怪物、恢复蓝天土路和原场景一键开战 | 背景后续见 #292、#293 |
| [#280](https://github.com/ljk5505861/forward-slash-game/pull/280) | v0.11.88 蓝雾森林、兜帽剑士和 23 种敌方造型 | 场景和造型后续见 #281 |
| [#279](https://github.com/ljk5505861/forward-slash-game/pull/279) | v0.11.87：撤销 #278，恢复上一版主角 | 详见原 PR |
| [#278](https://github.com/ljk5505861/forward-slash-game/pull/278) | v0.11.86：接入 B 款主角原版站立与走路帧 | 已由 #279 撤回 |
| [#277](https://github.com/ljk5505861/forward-slash-game/pull/277) | v0.11.85 主角与普通战士试用 B 风格逐帧动画 | 详见原 PR |
| [#276](https://github.com/ljk5505861/forward-slash-game/pull/276) | v0.11.84 保留新版造型和动作，恢复旧版怪物比例与像素画风 | 详见原 PR |
| [#275](https://github.com/ljk5505861/forward-slash-game/pull/275) | v0.11.83 普通模式全 23 种怪物外观、体型、攻击与技能动作 | 详见原 PR |
| [#274](https://github.com/ljk5505861/forward-slash-game/pull/274) | v0.11.82 怪物出手与攻击判定同步，护盾吸收也显示攻击 | 详见原 PR |

后续按 [交接规则](AGENTS.md) 维护。记录版本或分支、变更、验证结果、未验项和 PR 或提交。更早历史可查 [合并记录](https://github.com/ljk5505861/forward-slash-game/pulls?q=is%3Apr+is%3Amerged)。
