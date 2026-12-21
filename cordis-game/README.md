# 空洞远征 · 本地运行

安装 Node.js 22.12 或更高版本和 pnpm，在 `cordis-game` 目录执行：

```sh
pnpm install
pnpm dev
```

打开终端显示的地址。方向键移动或选择，回车确认，Esc 打开暂停菜单。

## 测试与构建

- 类型检查和逻辑测试分别运行 `pnpm typecheck` 和 `node --experimental-strip-types --test tests/expedition.mjs tests/spin.mjs`。
- 浏览器测试首次运行前执行 `pnpm exec playwright install chromium`，之后运行 `pnpm test:e2e`。
- Web 构建运行 `pnpm build`。
- Windows x64 便携版在 Windows 上运行 `pnpm build:win`，生成 `release/Expedition-Windows-x64.exe`。
