# 多 agent 并发改同一仓库：文件分区与终态核对

- **汇聚点文件指定单一 owner**：`manifest.json`、`handlers/index.ts`、
  `test/mock.ts` 这类多方都要动的文件，开工前指给一个 agent 独占，其余 agent
  只提需求不改文件。人人都想「顺手加一行」的文件就是冲突源。
- **完成以终态为准，不以汇报为准**：每个 agent 报「完成」不算完成；合并后必跑
  终态核对——`git diff` 里 grep 重复键 / 重复 import，测试全绿才算。两份各自
  全绿的 diff 合在一起可以不绿。Python 侧「测试全绿」指全仓
  `python3 tests/run.py`（约 100s）：模块绿不等于全仓绿，agent 只跑了单模块时
  主对话补跑全仓。
- **接口漂移靠 typecheck 拦**：一方改函数签名、另一方按旧签名写测试，只有
  `npm --prefix browser-extension/browse run typecheck` 能拦住；并发改 TS 后
  必跑，不许只跑各自的测试文件（跑法见 testing.md「改完 TypeScript 文件先做
  单文件冒烟，再跑全套 typecheck」）。
- **多 agent prompt 里的产物路径复制粘贴，不手写。** 分发前把每条 prompt 里的
  路径互相对一遍：同一产物只能有一个名字；路径直接抄上一条消息或 `ls` 输出，
  不凭记忆敲。
- **一个文件混进两个任务的改动，按 hunk 拆干净再 commit**：`git diff -- <file>`
  看全量，python 按 `@@` 拆 hunk，挑着 `git apply --cached`，分次 commit。
  `git add -p` 是交互式的，agent 用不了；hunk 拆分是同文件双任务唯一的干净路。
- **lint 属于 agent 交付，不是主对话收尾**：`tests/run.py` 不跑 ruff/mypy，
  CI 也没有独立 lint job（ruff 只在 checkwork 里 warn-only）。修复 Python 的
  agent 任务书写明交付 = `python3 tests/run.py` 相关模块绿 + `ruff check <改动文件>`；
  TS 是 typecheck，Kotlin 是 `gradlew test`（见 testing.md 各条）。合并终态核对时
  主对话侧再跑一遍 ruff。改动文件上先有基线 ruff 报错时（I001 这类历史残留），
  就地修掉并入同一 commit，不留给终态核对兜。
- **长命令任务书写明「同步等完再交付」**：长命令（全仓 `tests/run.py`、npm test）
  同步等完再提交，不转后台后结束回合。
- **冻结的后台进程先查 elapsed 和 CPU 再信结果**：机器休眠会把后台进程冻住。看见
  elapsed 异常长、CPU 0% 的后台任务，清掉重跑，别等它「跑完」。
- **审计→修复的交接用 file:line 任务书**：/ponytail-audit 报告的 file:line
  整条抄进 agent 任务书，一条一修。审计阶段把位置钉死，修复 agent 不再定位只改；
  也天然按文件分区（和上面的单一 owner 规则衔接）。引用的行号写进任务书/设计稿前
  当场核对一遍——隔一个 commit 就漂。
- **共享主工作区里不许 `git stash` / `stash pop`**：另一个 agent 正在编辑同一
  checkout 时，stash 会把对方未提交的改动一并收走，pop 可能冲掉对方之后的写入。要隔离就
  开 worktree；任务书写明「不碰 stash、不碰别人的文件」。
- **把未提交的 worktree diff 带回主工作区**：`git apply --3way` 在索引与 diff 基线不一致时
  失败，`patch -p1 < diff` 可用。按 `-U0` 拆 hunk 会把新增块放错位置，同文件拆分用整文件
  合成（取目标版本全文覆盖）再核对 `git diff`。
- **超过 180s 的命令会被 harness 转后台**，agent 写了「同步等」也会被动变异步：任务书把长命令
  拆成分段跑（单模块、`--timings`），或写明「转后台后用带 deadline 的 until 循环等输出文件，
  读到 `EXIT=` 行再交付」，不接受「已转后台」当交付。
