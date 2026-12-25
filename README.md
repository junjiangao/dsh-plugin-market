# Junjiangao DSH 插件市场

这是使用 DSH format 1 的自定义市场索引，共同维护 Tavily Web Search 和 MCP Manager。可在 DSH 插件市场的索引源设置中添加 Git 仓库地址，默认分支根目录必须包含 `index.json`。

市场源地址为 `git+https://github.com/junjiangao/dsh-plugin-market.git`。

## 自动发布

在插件仓库提升 package.json 版本号，提交对应的 lib 产物并推送 main。推送 CI 成功后，Notify market 工作流比较插件与市场版本。版本变化时，它通过 MARKET_SYNC_TOKEN 触发本仓库的 Sync market。该密钥仅需本仓库的 Actions 读写权限，分别保存在插件仓库的 Actions secrets 中。

每次同步检查两个仓库的 main 最新提交和对应的 ci.yml 推送结果。仅当 CI 成功、包名和入口匹配、版本严格升高时才收录。发布时间取提交时间。旧版本保持原提交，校验失败不发布。市场使用自身的 GITHUB_TOKEN 写入 index.json，无定时任务。

## 手动补偿与检查

- 在本仓库运行 `gh workflow run sync.yml --ref main` 可重新检查两个插件。若 CI 尚未成功，该插件会被跳过。
- 在插件仓库运行 `gh workflow run notify-market.yml --ref main` 可验证密钥及跨仓库通知。市场仍会执行全部发布检查。
- 本地使用已登录的 gh 和 Node.js 24，运行 `npm ci --ignore-scripts`，然后运行 `node scripts/update-market.mjs`。只更新本地索引，不推送。
- 若同级目录有已构建的 deepseek-harness，可用 Node.js 24.22.3 或 26.13.1 及以上版本运行 `node scripts/check-updates.mjs --remote`。该命令通过 DSH 市场服务读取 Git 源，模拟旧版安装并核对更新目标。

用户从市场安装后可刷新市场并确认更新。来自分支且未固定到完整提交的安装需要先迁移到市场来源。
