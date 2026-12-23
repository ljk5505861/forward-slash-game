# forward-slash-game

手机优先的竖屏自动战斗动作肉鸽。使用 Phaser 4.1.0、Vite 和 JavaScript，设计尺寸 720×1280。点击「出发」进入战斗，角色自动推进，玩家通过技能、遗物和商店调整这一局的打法。

## 接手项目

从 [开发规则](AGENTS.md) 开始。查看 [游戏方向](GOAL.md)、[代码地图](PROJECT.md)、[待办](TODO.md)、[近期变更](DONE.md) 和 [设计决定](DECISIONS.md)。版本见 [version.js](src/config/version.js)。旧版设计文档保留当时的方案。

## 本地运行

```bash
npm ci
npm run dev
```

开发服务器启动后，按终端提示打开本地地址。

## 构建

```bash
npm run build
```

构建产物输出到 `dist/`，可用于静态托管。

## 预览构建产物

```bash
npm run preview
```

## GitHub Pages 自动部署

仓库包含 `.github/workflows/deploy-pages.yml`。当代码推送到 `main` 分支时，GitHub Actions 会：

1. 安装依赖；
2. 执行 `npm run build`；
3. 上传 `dist/`；
4. 部署到 GitHub Pages。

首次使用时，需要在 GitHub 仓库设置中启用 Pages，并将 Source 设置为 **GitHub Actions**。
