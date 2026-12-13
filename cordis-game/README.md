# Cordis Game — 初始化候选

Web-first 单项目。Cordis 负责依赖与资源生命周期；GUI 插件独占一个 React Root；Canvas 插件独占一个 Pixi Application。Demo 插件用于验证共享 Zustand vanilla store，不是正式游戏玩法。

## 启动

使用 Node >=22.12 的现代环境（建议当前 LTS）与 pnpm：

```sh
pnpm install
pnpm build
pnpm dev
```

访问 Vite 输出的本地地址。浏览器应支持 WebGL 与 ES2024（Cordis 使用 Promise.withResolvers 等 API）。点击画布或拖动滑条，圆点与 DOM 数值应同步。正式使用前生成并提交 pnpm-lock.yaml。

```sh
pnpm exec playwright install chromium
pnpm test:e2e
```

E2E 验证 Canvas 输入到 GUI 状态的链路及复位，不做像素断言，也没有声称验证卸载。手工检查拖动滑条时圆点移动。当前没有运行依赖安装、构建或浏览器测试：生成环境 npm registry DNS 不可达。

## 边界

- `src/main.ts` 是唯一装配入口，不持有游戏数据。静态 ESM 导入原生 Cordis 插件。
- `gui` 管理 React Root 与 DOM 渲染。当前只有一个 render 入口，不预建 slot 系统。
- `canvas` 管理 Pixi Application、舞台、ticker 和 resize；不拥有游戏业务规则。
- `demo` 拥有演示状态、图形与输入监听；用原生 inject 和 effect 管理依赖及资源释放。Zustand 只存逻辑状态，Pixi 图形对象仍由 Canvas/使用它的插件拥有。
- React 使用 selector；Pixi 使用 getState 直接读取，不触发 React 逐帧更新。高频批量实体状态是否使用 Zustand 需要实测。
- 不引入 Loader、插件市场、ECS、沙箱、2D/3D 通用抽象或 monorepo。真实需求出现时再拆分。
- 当前选择上游 Cordis 4.0.0-rc.15（2026-12-07 发布）作为候选，尚未验证浏览器兼容性；不是 DSH 的发行分支。后续如遇到实际兼容问题，再评估 @deepseek-ai/cordis，而非自行复刻框架功能。

## 参考

- https://github.com/cordiverse/cordis/releases/tag/v4.0.0-rc.15
- https://deepseek-harness.github.io/deepseek-harness/reference/cordis-primer
- https://pixijs.com/8.x/guides/components/application
- https://zustand.docs.pmnd.rs/reference/apis/create-store
- https://r3f.docs.pmnd.rs/advanced/pitfalls
