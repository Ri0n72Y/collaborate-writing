# Cordis Game — 空洞远征原型

Web-first 单项目。Cordis 管理插件，GUI 独占一个 React Root，Canvas 独占一个 Pixi Application，expedition 持有共享 Zustand vanilla store。

## 本轮可玩内容

藏身处选择 A/B → 进入阵列 → 邻接探索 → 搜集/补给 → 安全回溯 → 入口撤离 → 仓库积累与重新出发。

4×3 固定测试地图，初始同步率 100，首次访问扣 12 当前值、磨损 6 上限，补给恢复 18 且不超过上限。所有数值均为验证规则的临时参数，不是正式成长或地图数据。已访问房间均安全，未知房间类型隐藏，已搜集物资不能重复取得。失联暂按全部丢失物资结算；最终概率、保险箱、找回机制待设计。仓库仅在当前网页会话内保留，未实现持久化。A/B 仅记录探索者选择，战斗及武器差异未实现。

## 启动及测试

Node >=22.12 与 pnpm：

```sh
pnpm install
pnpm build
pnpm dev
pnpm test:domain
pnpm exec playwright install chromium
pnpm test:e2e
```

本轮 7 项独立规则测试及模型 TypeScript 严格检查已在 Node 22.16 本地执行；完整工程依赖安装、类型检查、构建和 Playwright 尚未执行（生成环境无法解析 npm registry，未生成 lockfile）。E2E 用例验证实际 GUI → 状态 → Canvas 输入 → GUI → 撤离与重开链路；尚无真实浏览器验收结果。

## 工程边界

- main 是装配入口；GUI/Canvas 继续使用原生 Cordis 生命周期。
- expedition 内的 model 是纯 TypeScript 规则；index 组装 store 与表现；map 用 Pixi 绘制及响应地图；panel 用 React 处理 DOM。状态唯一来源为该 store。地图仅在数据或视口变化时重绘。
- 当前先不新增通用场景框架、ECS、Loader、状态服务或内容包发行系统。
- 下一步增加真实的局部逆弹幕遭遇及其结算，接入同一远征；不假装未实现的战斗已经成功。

设计：[MVP 体验](../game-design/mvp-experience.md)。Cordis 上游 4.0.0-rc.15 的实际浏览器兼容性仍待安装验证。
