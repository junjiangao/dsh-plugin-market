# Junjiangao DSH 插件市场

这是使用 DSH format 1 的自定义市场索引，共同维护 Tavily Web Search 和 MCP Manager。可在 DSH 插件市场的索引源设置中添加 Git 仓库地址，默认分支根目录必须包含 `index.json`。

市场源地址为 `git+https://github.com/junjiangao/dsh-plugin-market.git`。

## 更新索引

1. 在插件仓库提升版本号，确认兼容范围和构建产物已随版本推送至 main。
2. 本地同级目录需有 `dsh-web-search-tavily`、`dsh-web-mcp-manager` 和带有已构建插件市场解析库的 `deepseek-harness`。在两个插件仓库分别同步 origin/main。
3. 在本目录运行 `node scripts/update-market.mjs`。脚本读取 GitHub main，核对本地远端引用和插件入口，按提交时间记录 Unix 秒，使用 DSH 解析器校验后写入索引。
4. 运行 `node scripts/check-updates.mjs`，使用同级 DSH 的已构建 plugin-market 服务和模拟的旧版安装记录，验证新版可更新、旧版无重复提示。此检查不修改用户 profile。
5. 核对 index.json 中新增的版本和安装目标，再发布索引。相同版本保留首次收录的提交。未发布的本地修改不会进入索引。

用户从索引安装后，DSH 可以识别同一仓库目录下更高版本的固定提交。已从分支安装且来源未固定到完整提交的用户需要先迁移安装来源。

发布后使用 Node.js 24.22.3 或 26.13.1 及以上版本运行 `node scripts/check-updates.mjs --remote`，从 Git 市场源读取公开索引并核对安装目标。
