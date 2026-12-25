import assert from 'node:assert/strict'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { Context, Service } from '../../deepseek-harness/packages/boot/plugin-market/node_modules/@deepseek-ai/cordis/lib/index.js'
import PluginMarket from '../../deepseek-harness/packages/boot/plugin-market/lib/index.js'
import { marketInstallTarget, parseMarketIndex } from '../../deepseek-harness/packages/util/plugin-market-index/lib/index.js'

const remote = process.argv.includes('--remote')
const url = remote ? 'git+https://github.com/junjiangao/dsh-plugin-market.git'
  : 'https://raw.githubusercontent.com/junjiangao/dsh-plugin-market/main/index.json'
const body = readFileSync(new URL('../index.json', import.meta.url), 'utf8')
const index = parseMarketIndex(JSON.parse(body), url)
// 模拟从市场安装的上一版，使用真实的 DSH 市场服务计算更新资格。
const bundles = index.plugins.flatMap(({ name, versions }) => {
  const previous = versions[1]
  if (!previous) return []
  return [{ name, version: previous.version, source: marketInstallTarget(name, previous).spec,
    installed: true, availability: 'profile', official: false, enabled: true, update: 'git' }]
})
assert.ok(bundles.length, '索引中没有可供验证的历史版本')
class Manager extends Service {
  constructor(ctx) { super(ctx, 'pluginManager') }
  async listBundles() { return bundles }
  listVersionExemptions() { return { exemptions: {}, warnings: [] } }
}
const ctx = new Context()
const cache = mkdtempDisposableSync(tmpdir() + '/market-check-')
const original = globalThis.fetch
try {
  if (!remote) globalThis.fetch = async () => new Response(body, { headers: { 'content-type': 'application/json' } })
  await ctx.plugin(Manager)
  await ctx.plugin(PluginMarket, { indexes: [url], detailCacheDir: cache.path })
  const { entries } = await ctx.pluginMarket.search(url, { sort: { kind: 'index' }, offset: 0, limit: 100 })
  for (const bundle of bundles) {
    const entry = entries.find(item => item.name === bundle.name)
    const latest = entry.versions[0]
    const expected = index.plugins.find(item => item.name === bundle.name).versions[0]
    assert.equal(latest.install.spec, marketInstallTarget(bundle.name, expected).spec)
    assert.equal(entry.installation.status, 'update-available')
    assert.equal(entry.defaultVersion, latest.version)
    assert.equal(latest.update, true)
    assert.equal(entry.versions[1].update, false)
    console.log(bundle.name, bundle.version, '→', latest.version, latest.install.spec)
  }
} finally {
  globalThis.fetch = original
  await ctx.fiber.dispose()
  cache.remove()
}
