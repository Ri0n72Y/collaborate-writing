# Cordis 游戏工程

- 优先实现 `../game-design/mvp-experience.md` 中的实际玩法；设计未定的数值只作明确标注的原型参数，不提前固化为正式平衡。
- Cordis 是应用底座：单一 Context，原生 inject/provide/effect/fiber，资源由创建插件释放。不要重复实现生命周期、服务容器、事件总线。GUI 管理 DOM/React Root，Canvas 管理 Pixi Application。
- Zustand vanilla store 由业务所有者持有，GUI 与 Canvas 可共同访问。游戏规则独立于浏览器与框架；高频数据策略由实测决定。
- 高内聚低耦合，按实际需求拆分插件与普通模块。没有实际复用或替换需求时不增加抽象、包或通用框架。
- 先验证可观察行为。独立规则用 Node test，真实浏览器使用 Playwright；不能运行的检查明确记录，不能用语法检查代替类型检查或浏览器验收。
- 保留原始玩法设计历史，架构以本工程实际选型为准。发现设计不合理时提出证据和替代方案，而非强行实现。
