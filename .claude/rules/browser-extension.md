# 浏览器扩展（MV3）陷阱

- **MV3 service worker 随时被终止，跨事件的队列/状态必须落 `chrome.storage`**：
  内存里的 pending 队列在 SW 休眠时连内容带 flush 时机一起丢。凡是要活过下一个事件
  的状态，写 storage、事件触发时读回，flush 时机跟着 storage 走不跟着内存走。
- **大改扩展代码前先查 developer.chrome.com 对应 API 页**：设计稿和记忆都不算
  出处，webgrab 一手文档再定设计。
- **三包依赖钉精确版本，不用 `^`**：`^` 会飘进 npm 已 deprecate 的坏版本（如
  lodash-es 4.18.0）。shared/browse/viewer 全部去 `^`，viewer 用 `overrides` 把
  lodash-es 钉回 4.17.23。出现 "Bad release. Please use lodash-es@4.17.23 instead"
  时检查依赖是否带 `^`，钉回精确版本。
- **@mermaid-js/parser 在本机 npm 解包会丢 `dist/*.mjs`**：tarball 完整、
  `--force` / `--prefer-online` 均复现、根因未明。构建报
  `Could not resolve "@mermaid-js/parser"` 时 `npm install` 修不回来；补法 = 下载
  官方 tarball 手工 `tar` 解进 node_modules。遇到扩展包构建报模块找不到、重装无效时
  先查解包目录里 dist 是否齐全，别反复重试 npm。
