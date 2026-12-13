# Cordis Game — 空洞远征原型

Web-first 单项目。Cordis 管理插件，GUI 独占 React Root，Canvas 独占 Pixi Application，expedition 持有共享 Zustand vanilla store；combat 管理独立遭遇的局部模拟和表现。

## 当前可玩切片

藏身处选择 A/B → 阵列探索 → 搜集/补给或局部遭遇 → 安全回溯 → 入口撤离 → 仓库积累与重新出发。C2、D2 为测试战斗房间；进入后须完成真实战斗才能继续探索。A 为自动近战范围斩击，B 为自动瞄准近敌的远程弹丸；WASD/方向键或点击战场移动。消灭所有敌人后确认返回，稳定值跨遭遇继承，已清理的房间不重复收费、战斗或奖励。失败与信号失联分别结算。

地图、同步率、稳定值、敌人、武器与战利品均为临时原型参数。失联和战斗失败暂丢失本次全部物资，仓库仅在网页会话内保留。暂未实现完整成长、正式存档、信息节点、装备或 Boss。

## 构筑原型

B2 搜集与遭遇胜利提供可保留的选择次数，可选择未拥有的裂变（三向弹幕，角度 ±20°）与贯通（单弹幕至多命中三个不同敌人）。两者可叠加，近战在保留基础范围斩击的同时获得剑气，远程则改造原有弹丸。剑气与基础斩击独立冷却，防止提前发射剑气拖延近战。构筑仅在同次远征内继承；两者均取得后不再授予额外选择。D2 临时调整至 14 个 4 HP 敌人，提供组合检验场景。名称、奖励点、数值与难度均为原型。

参考 [Floaty Bullet Heaven tutorial](https://floaty.dev/en/tutorials/bullet-heaven)、[Requiem](https://github.com/ujjwalvivek/requiem) 的扇形和穿透机制；视觉用 Pixi 原生 Graphics/rotation，未新增依赖、武器插件框架或通用效果引擎。

实际验证：20 项领域测试通过，两份模型严格 TypeScript 检查通过。以同一战斗模型编译后的 JS 在本地 Chromium 的临时诊断页面执行 D2 四种远程构筑（初始 100 稳定值，原地不动），基础 8.12s 失败，裂变 6.25s/40，贯通 6.82s/16，组合 3.98s/76（后三者胜利，数字为剩余稳定值）。诊断页绘制实际轨迹，但不是 Pixi/React 正式界面。第一轮发现近战剑气与基础斩击共享冷却拖慢清场，已改为独立冷却并加入回归测试。真实生产构建与 E2E 仍待安装依赖后运行；不把临时诊断视为游戏实玩验收。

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

此前 14 项领域测试及本轮新增测试均已实际运行；当前为 20 项（Combat 10、Expedition 10），Node 22.16。完整依赖安装、构建与浏览器 E2E 尚未验证；npm registry 在生成环境不可达。未生成 lockfile。领域测试覆盖探索与战斗，E2E 包含撤离重开及真实战斗返回。

## 工程边界与上游参考

- Pixi 原生 Application/Ticker、Container、Graphics；采用 deltaMS 和有限子步进。图形只在实体创建/销毁时增删，逐帧更新位置等 transform。参考 [Ticker](https://pixijs.com/guides/components/ticker/)、[Graphics 性能](https://pixijs.com/8.x/guides/components/scene-objects/graphics)、[社区 Pixi 8 射击示例](https://github.com/zym9863/2D-Shooting-Game)。不引入另一个游戏循环、ECS、场景框架或通用物理系统。
- [check2d](https://github.com/nenjack/check2d) 提供 BVH/SAT 和多种形状检测。当前固定少量圆形对象仅用距离判定，需求增长时优先评估该库而非自建空间索引。社区示例仅参考架构实践，未复制源码。
- combat 的 model 为独立纯 TS 规则，局部模拟拥有逐帧状态；仅 HUD 数值和结果变化时通知 Zustand。Cordis 服务负责挂载/释放遭遇，expedition 负责进入和结算规则，不让 React 掌管战斗生命周期。GUI 仍为单 Root，Canvas 仍为单 Pixi Application。
- 当前先不引入额外 Loader、插件市场、统一状态服务或抽象渲染层。上游 Cordis 4.0.0-rc.15 的浏览器兼容性仍待安装验证。

设计：[MVP 体验](../game-design/mvp-experience.md)。后续重点是跨遭遇构筑与武器形态演化。
