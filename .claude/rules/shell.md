# shell 陷阱（本仓脚本在 zsh 下开发）

- **zsh 把以 `=` 开头的词当 `=command` 路径展开**：裸 `echo ===` 报 `zsh: = not found`，
  `echo =ls` 变成打印 `/bin/ls` 的路径。机械判据：凡是 echo/printf 参数以 `=` 开头，
  无关长度，一律加引号（`echo '==='`），或改用 `printf`。分隔线用
  `printf '=%.0s' {1..20}` 或直接不画。
- **`pgrep -f` 数字模式是模糊匹配**：`pgrep -f 63447` 会命中命令行里恰好含这个
  数字的无关进程（`--port 63447`、时间戳都算）。要按进程号终止/查看就走精确
  pid 路径（本仓 `lib/process.py::kill_by_pids`，kk 全数字参数已接），拿到 pid
  后不再 pgrep。lsof 反查 pid 同理只信唯一侧：`lsof -iTCP` 对每条连接给**两端各
  一条** n 行，bridge 自己那条「9330->peerPort」的右侧也含 peerPort，两侧都解析会把
  bridge pid 贴到所有连接上——只解析箭头左侧（本仓 `lib/cli/browse.py::_conn_pids`）。
  判据一句话：**标识符匹配要么精确（pid、instanceId），要么锚定唯一侧；两侧都可能
  含目标值就别取两侧。**
- **zsh glob 无匹配时整条命令不执行，`2>/dev/null` 挡不住**：`cat …/scripts.log.[123]`
  在轮转文件不存在时直接报 `zsh: no matches found`、rc=1——glob 展开发生在命令
  执行前，同条命令里存在的文件（`scripts.log` 本体）也不读。读统一日志用 `(N)`
  qualifier：`cat /tmp/lazygophers/scripts.log.[123](N)`。
- **ctx_* 沙箱的 `$TEMP` 不是宿主的**：沙箱进程里 `$TEMP/lazygophers/scripts.log`
  指向沙箱自己的空目录，静默读不到宿主日志。读宿主统一日志先在宿主解析出绝对
  路径再写死（macOS 是 `/var/folders/<hash>/T/...`），沙箱命令里不用 `$TEMP`。
