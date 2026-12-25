import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(root, 'index.json')
const index = existsSync(output) ? JSON.parse(readFileSync(output, 'utf8'))
  : { format: 1, title: 'Junjiangao DSH Plugins', plugins: [] }
const repos = [
  ['dsh-web-search-tavily', '../dsh-web-search-tavily', 'Tavily Web Search', '为 DSH 提供 Tavily 网页搜索，支持免密钥模式和搜索参数配置。'],
  ['dsh-mcp-manager', '../dsh-web-mcp-manager', 'MCP Manager', '统一管理官方连接器、MCP 配置和多范围 mcp.json，查看服务状态并控制工具权限。'],
]

for (const [repo, dir, title, description] of repos) {
  const name = '@junjiangao/' + repo
  const url = 'https://github.com/junjiangao/' + repo
  const git = (...args) => execFileSync('git', args, { cwd: resolve(root, dir), encoding: 'utf8' }).trim()
  const commit = git('ls-remote', '--exit-code', url + '.git', 'refs/heads/main').split(/\s/)[0]
  if (!/^[a-f0-9]{40}$/.test(commit) || git('rev-parse', 'origin/main') !== commit)
    throw new Error(repo + ' 的 origin/main 与远端不一致，请先同步远端引用')
  const pkg = JSON.parse(git('show', commit + ':package.json'))
  if (pkg.name !== name || !pkg.engines?.dsh || !pkg.dsh?.bundle?.patch)
    throw new Error(name + ' 插件清单不完整')
  for (const path of [pkg.main, pkg.dsh.bundle.patch, 'lib/client.js'])
    git('cat-file', '-e', commit + ':' + path.replace(/^\.\//, ''))
  let plugin = index.plugins.find(item => item.name === name)
  if (!plugin) {
    plugin = { name, title, description: { zh: description, en: pkg.description },
      author: 'junjiangao', repository: { url }, versions: [] }
    index.plugins.push(plugin)
  }
  // 同版本保持首次收录的提交，避免分支移动改变已发布的安装目标。
  if (plugin.versions.some(item => item.version === pkg.version)) continue
  plugin.versions.unshift({ version: pkg.version, publishTimestamp: Number(git('show', '-s', '--format=%ct', commit)),
    source: { type: 'git', url, commit }, engines: { dsh: pkg.engines.dsh } })
}

const { parseMarketIndex, marketInstallTarget } = await import('../../deepseek-harness/packages/util/plugin-market-index/lib/index.js')
const checked = parseMarketIndex(index, 'git+https://github.com/junjiangao/dsh-plugin-market.git')
for (const plugin of checked.plugins) {
  const latest = plugin.versions[0]
  console.log(plugin.name, latest.version, marketInstallTarget(plugin.name, latest).spec)
}
const json = JSON.stringify(index, null, 2) + '\n'
if (!existsSync(output) || readFileSync(output, 'utf8') !== json) writeFileSync(output, json)
