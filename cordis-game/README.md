# Cordis Game — 空洞远征原型

Web-first 单项目。Cordis 管理插件，GUI 独占 React Root，Canvas 独占 Pixi Application，expedition 持有共享 Zustand vanilla store；combat 管理独立遭遇的局部模拟和表现。

## 当前可玩切片

藏身处选择 A/B → 阵列探索 → 搜集/补给或局部遭遇 → 安全回溯 → 入口撤离 → 仓库积累与重新出发。C2、D2 为测试战斗房间；进入后须完成真实战斗才能继续探索。A 为沿鼠标方向自动挥砍的 45° 扇形（首次有效鼠标方向后开始，敌人中心位于扇形内才受伤），B 为自动向最近敌人发射的单颗直线子弹；WASD/方向键或点击战场移动。消灭所有敌人后确认返回，稳定值跨遭遇继承，已清理的房间不重复收费、战斗或奖励。失败与信号失联分别结算。

地图、同步率、稳定值、敌人、武器与战利品均为临时原型参数。失联和战斗失败暂丢失本次全部物资，仓库仅在网页会话内保留。暂未实现完整成长、正式存档、信息节点、装备或 Boss。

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

本轮 16 项领域测试（Combat 7 项、Expedition 9 项）在 Node 22.16 实际通过，两份模型的严格 TypeScript 检查通过。4 份模型及测试文件在提交前比对 Git blob SHA。完整依赖安装、构建与浏览器 E2E 尚未验证；npm registry 在生成环境不可达。未生成 lockfile。领域测试覆盖探索与战斗，E2E 包含撤离重开及真实战斗返回。

## 工程边界与上游参考

- Pixi 原生 Application/Ticker、Container、Graphics；采用 deltaMS 和有限子步进。图形只在实体创建/销毁时增删，逐帧更新位置等 transform。参考 [Ticker](https://pixijs.com/guides/components/ticker/)、[Graphics 性能](https://pixijs.com/8.x/guides/components/scene-objects/graphics)、[社区 Pixi 8 射击示例](https://github.com/zym9863/2D-Shooting-Game)。不引入另一个游戏循环、ECS、场景框架或通用物理系统。
- [check2d](https://github.com/nenjack/check2d) 提供 BVH/SAT 和多种形状检测。当前固定少量圆形对象仅用距离判定，需求增长时优先评估该库而非自建空间索引。社区示例仅参考架构实践，未复制源码。
- input.ts 封装本次遭遇的键盘与指针监听，通过 Pixi EventSystem.mapPositionToPoint 和 Container.toLocal 转换坐标，通过原生 AbortController 一次性释放监听。挥砍表现与命中使用相同角度/半径及攻击瞬间的坐标，不引入武器框架。
- combat 的 model 为独立纯 TS 规则，局部模拟拥有逐帧状态；仅 HUD 数值和结果变化时通知 Zustand。Cordis 服务负责挂载/释放遭遇，expedition 负责进入和结算规则，不让 React 掌管战斗生命周期。GUI 仍为单 Root，Canvas 仍为单 Pixi Application。
- 当前先不引入额外 Loader、插件市场、统一状态服务或抽象渲染层。上游 Cordis 4.0.0-rc.15 的浏览器兼容性仍待安装验证。

设计：[MVP 体验](../game-design/mvp-experience.md)。当前只保留两种基础攻击，以框架、输入、运行状态、表现与生命周期为实现重点。未经明确讨论不自行增加武器、构筑道具、奖励、成长或正式平衡。
