# 空洞远征 · 本地运行

安装 Node.js 22.12 或更高版本和 pnpm，在 `cordis-game` 目录执行：

```sh
pnpm install
pnpm dev
```

打开终端显示的地址。方向键移动或选择，回车确认，Esc 打开暂停菜单。

## 数值与地图调试

在另一个终端运行 `pnpm balance`，访问 http://127.0.0.1:5174/ 。端口可用 `BALANCE_PORT` 修改。游戏启动时不会自动启动调试台。

- 数值页按文件保存。保存触发开发游戏重载，试验场可以直接使用未保存的草稿。
- 点「地图」打开或粘贴地图 JSON，左键替换编号，右键取样。导出到本地，刷新前请先导出。房间范围和接点坐标仍需手工维护。

## 测试与构建

- 类型检查和逻辑测试分别运行 `pnpm typecheck` 和 `node --experimental-strip-types --test tests/expedition.mjs tests/spin.mjs`。
- 浏览器测试首次运行前执行 `pnpm exec playwright install chromium`，之后运行 `pnpm test:e2e`。
- Web 构建运行 `pnpm build`。
- Windows x64 便携版在 Windows 上运行 `pnpm build:win`，生成 `release/Expedition-Windows-x64.exe`。
