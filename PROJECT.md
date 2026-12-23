# 项目地图

以 main 的 4298c26（v0.11.100）为首次核对基线。版本查 package.json 与 src/config/version.js。下表源码路径相对 src/，测试名相对 scripts/。测试是定位入口，选择前先核对断言与当前玩法。

## 从启动到一局结束

main.js 载入 config/gameConfig.js，使用 Phaser Canvas、Arcade 物理和 FIT 缩放。scenes/GameScene.js 负责装配系统、更新和弹窗衔接。跨系统事件从 core/CombatEvents.js 和 core/EventBus.js 追踪。

正式模式每组三波。StageSystem.wavesPerGroup() 区分模式。finishGroup() 在普通组触发三选一，关闭后推进流程。首领准备组由 isBossPrepGroup() 判断，组末进入商店。其他模式另有第二波奖励分支。首领击杀后查 onBossKilled() 的遗物、最终胜利和后续节点条件。

| 要改什么 | 先查哪里 | 相关检查入口 |
| --- | --- | --- |
| 出发、角色面板、恢复 | ui/Departure.js、ui/PlayerInfoPanel.js、scenes/GameScene.js | validate-01121-start-menu.mjs、validate-player-info-flow.mjs |
| 波次、经济、商店关闭 | systems/StageSystem.js、ShopSystem.js、ShopFlow.js，ui/ShopPanel.js | validate-01128-three-wave-growth.mjs、validate-01162-economy-shop.mjs |
| 选敌、移动、命中 | systems/ 下的 TargetingSystem.js、MovementSystem.js、CombatSystem.js、StatusEffectSystem.js | validate-01159-same-frame-melee.mjs |
| 角色、敌人动作 | entities/ 下的 createPlayer.js、createEnemy.js、duelMotion.js、enemyMotion.js、enemyPalette.js。特殊行为查 enemies/behaviors/ | validate-hero-grip.mjs，另看实速和逐帧回放 |
| 技能、三选一、遗物 | systems/ 下的 SkillSystem.js、UpgradeSystem.js、ArtifactSystem.js，ui/ 下的 UpgradePanel.js、ArtifactRewardPanel.js | validate-selection-ui.mjs、validate-01175-relics.mjs |
| 御剑 | skills/handlers/EntryArchetypeSkills.js 搜 sword_wave，跟到 systems/FlyingSwordSystem.js 和 CombatSystem.js，正式模式表现见 systems/JadeSwordView.js | validate-01045-sword-rework.mjs、validate-011101-jade-sword.mjs，另核对命中帧 |

## 排查例子

御剑提前闪光时，分别检查目标选择、剑身移动、攻击事件和实际伤害。markAttack 会发出 SWORD_ATTACKED，单凭这个事件无法证明剑尖已经接触敌人。录制近远两种距离，逐帧对照剑尖、敌人迎击侧、特效首帧和扣血时刻。再看目标中途死亡、场景退出时是否残留。

验证选取规则见 [任务检查说明](docs/task-scoped-validation.md)，具体命令以 package.json 和 scripts/ 为准。
