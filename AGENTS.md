# Project Instructions

## Workflow

- Always inspect the latest `main` branch before editing.
- Do not rely only on chat memory or old pull-request branches.
- Create one new branch and one pull request for each functional change.
- Never merge a pull request automatically.
- The user tests and merges pull requests manually.
- Do not begin implementation until the requested gameplay rules are clear.
- Treat the user's stated design as authoritative. Do not infer intended design from existing code.
- For subsequent programming tasks, use the `stop-that-shit` skill by default. Avoid excessive defensive programming, unnecessary abstractions, and redundant verification; retain necessary validation and required checks, and reuse still-valid verification results.

## 项目交接
涉及 2D 奖励、战斗反馈、角色动画或光照时，先查 [2D 游戏开发资料库](docs/2d-game-reference.md) 对应小节。按采用状态区分现行规则和备选实验。

1. 开始时核对最新 main、当前分支差异、package.json 和 src/config/version.js。读 [方向](GOAL.md)、[待办](TODO.md) 和 [代码地图](PROJECT.md) 的相关部分，按任务查 [决定](DECISIONS.md)、[最近变更](DONE.md) 与相关目录规则。开发流程见 [.agents/skills/forward-slash-game-dev/SKILL.md](.agents/skills/forward-slash-game-dev/SKILL.md)。
2. 用户最新明确要求决定目标，当前分支源码说明实际行为。记录冲突时先查对应代码和 PR 的目标分支。预览、旧文档、历史待办都不授权额外改动。
3. 在任务分支用 TODO 记录范围、验收条件和下一步。中断时留下已做、未验和阻塞点。只读咨询不改文件。交付时移除已完成的待办，未验项目保留，更新 DONE 并附验证依据。合并前只标为分支完成，下一次读取 main 时据实核对。不要为更新记录递归创建任务。
4. 只有方向、架构或已确认决定变化时才改相应文件。撤回时同时标记替代关系。DONE 保留最近 20 个合并记录，较早条目按版本移到 docs/history/ 下并链接，首次归档时再建目录。
5. 游戏更新同步 package.json、package-lock.json、src/config/version.js 和必要断言。仅改文档不升游戏版本。交付前复查完整差异、相关系统及模式隔离，按下面的规则验证。动作看连续帧与实速衔接，交互检查打开、关闭和恢复路径，修复后复测原场景。

## Scope

- Make the smallest change that fully solves the requested problem.
- Prefer modifying no more than 3 production files per task.
- Explain why before modifying more files.
- Do not refactor unrelated systems.
- Do not rename unrelated variables, files, skills, or systems.
- Do not change balance values unless explicitly requested.
- Do not rewrite an entire file when a local edit is sufficient.
- Remove obsolete code introduced or replaced by the same change.

## Gameplay Rules

- Apply future balance experiments to normal mode only unless the user explicitly requests otherwise. Preserve test-mode reward rules; shared bug fixes may apply to both modes.

- Every skill must work when obtained independently.
- Skills must not require prerequisite skills to appear in rewards.
- Choosing one archetype may increase the probability of related skills, but must not block other archetypes.
- Do not add, remove, or redesign gameplay mechanics without explicit approval.
- Test normal enemies, elite enemies, and bosses separately when behavior differs.
- Failed skill casts must not consume cooldown unless explicitly designed to do so.
- Skills must not apply effects to dead or invalid targets.
- Event handlers may synchronously kill, destroy, transfer, or clear targets.
- Save mutable target references before dealing damage, and do not assume the reference remains unchanged afterward.
- Every event listener, updater, tween, visual, and runtime object must be cleaned up when the skill is removed or the scene shuts down.

## UI and Visual Rules

- 改技能外观尺寸、位置或轨迹时，同步核对并修正已受影响的命中范围、伤害触发时机和特效落点。技能机制变化同步更新技能详情、升级及三选一说明，检查实机命中帧。主动报告可见异常，未经确认不另调平衡。
- Check whether later UI refreshes overwrite newly displayed values.
- Keep status indicators stable when other UI elements update.
- Visual effects must not follow the player as a fallback unless explicitly designed to do so.
- Visual position, readability, and game feel require manual testing and must be listed in the pull request.

## Validation

- 只验证本次改动与直接受影响的行为。选测前检查脚本正文、导入和子命令。混合脚本拆成可独立运行的入口，原断言保留。仅版本号变化时运行版本一致性检查，不因此启动无关玩法测试。

- Add a behavioral regression test for every reported bug.
- Tests must reproduce the real failure path, not only search source text.
- Cover relevant edge cases such as:
  - target death during damage;
  - no replacement target;
  - replacement target available;
  - boss immunity;
  - skill obtained without related skills;
  - cleanup and rebinding.
- Follow [task-scoped validation](docs/task-scoped-validation.md). Check git diff --check and run node --test scripts/test-pr-validation-scope.mjs. Verify the selected scope against the PR base and head.
- Documentation-only changes require path, content, diff and scope checks. Skip the game build and gameplay suite.
- Before game edits, plan exact files and relevant scripts in .github/validation-plan.json. Run npm run build, targeted checks and directly affected regressions. Report failures without dropping checks.
- Use manual full validation for major or cross-system changes when warranted, or on explicit request. Explain the scope.
- Do not weaken or delete a valid test merely to make a change pass.
- Update stale version-only assertions when the version is intentionally bumped.
- Temporary GitHub Actions workflows must be removed before delivery.

## Pull Request Delivery

The final report must include:

- version number;
- changed production files;
- changed behavior;
- behavior intentionally left unchanged;
- tests and build commands run;
- automated test results;
- manual checks still required;
- pull-request URL.

Keep the pull request open and do not merge it.
