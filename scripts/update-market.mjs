import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index'
import semver from 'semver'

const output = new URL('../index.json', import.meta.url)
const source = 'git+https://github.com/junjiangao/dsh-plugin-market.git'
const index = JSON.parse(readFileSync(output, 'utf8'))
const checked = parseMarketIndex(index, source)
let changed = false

// 只接受市场已收录的仓库。外部通知不能指定安装来源、版本或提交。
for (const plugin of checked.plugins) {
  const { name, versions, repository } = plugin
  const repo = name.slice(1)
  const url = 'https://github.com/' + repo
  if (!/^@junjiangao\/[a-z0-9-]+$/.test(name) || repository?.url !== url || versions[0].source.url !== url)
    throw new Error(name + ' 仓库与市场来源不一致')
  const api = path => JSON.parse(execFileSync('gh', ['api', 'repos/' + repo + '/' + path],
    { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }))
  const { sha, commit } = api('commits/main')
  const { workflow_runs: [run] } = api('actions/workflows/ci.yml/runs?event=push&branch=main&head_sha=' + sha + '&per_page=1')
  if (run?.head_sha !== sha || run.status !== 'completed' || run.conclusion !== 'success') {
    console.log(name, sha, '未通过 main 推送 CI，跳过')
    continue
  }
  const manifest = api('contents/package.json?ref=' + sha)
  const pkg = JSON.parse(Buffer.from(manifest.content, 'base64').toString('utf8'))
  if (pkg.name !== name || !semver.valid(pkg.version) || !pkg.engines?.dsh || !pkg.dsh?.bundle?.patch)
    throw new Error(name + ' 插件清单不完整')
  if (!semver.gt(pkg.version, versions[0].version)) {
    console.log(name, pkg.version, '没有更高版本，保留原提交')
    continue
  }
  const { tree, truncated } = api('git/trees/' + commit.tree.sha + '?recursive=1')
  const files = new Set(tree.filter(item => item.type === 'blob' && item.mode === '100644').map(item => item.path))
  for (const path of [pkg.main, pkg.dsh.bundle.patch, 'lib/client.js']) {
    if (truncated || !files.has(path.replace(/^\.\//, ''))) throw new Error(name + ' 无法确认入口 ' + path)
  }
  if (api('commits/main').sha !== sha) throw new Error(name + ' 校验期间 main 已更新，请重新同步')
  index.plugins.find(item => item.name === name).versions.unshift({
    version: pkg.version, publishTimestamp: Date.parse(commit.committer.date) / 1000,
    source: { type: 'git', url, commit: sha }, engines: { dsh: pkg.engines.dsh },
  })
  console.log(name, versions[0].version, '→', pkg.version, sha)
  changed = true
}
parseMarketIndex(index, source)
if (changed) writeFileSync(output, JSON.stringify(index, null, 2) + '\n')
