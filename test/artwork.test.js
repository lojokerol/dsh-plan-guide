import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root), 'utf8')

const icon = read('icon.svg')
const preview = read('docs/preview.svg')
const client = read('client.js')
const pkg = JSON.parse(read('package.json'))
const zh = JSON.parse(read('locale/zh.json'))
const en = JSON.parse(read('locale/en.json'))
const detailZh = read('docs/DETAIL.zh.md')
const detailEn = read('docs/DETAIL.en.md')
const readme = read('README.md')
const iconBytes = statSync(new URL('icon.svg', root)).size
const previewBytes = statSync(new URL('docs/preview.svg', root)).size

const forbiddenMarkup = /<\s*(text|tspan|style|script|foreignObject|animate|animateTransform|animateMotion|set|image|use|iframe|video|audio)\b/i
const externalRef = /(?:xlink:)?href\s*=\s*["'](?!#)|url\(\s*["']?(?:https?:|data:|\/\/)/i

function idsAndRefs(svg) {
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])
  const refs = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1])
  return { ids, refs }
}

test('图标为 36×36 透明底矢量，不含文字、位图或外部引用', () => {
  assert.ok(iconBytes > 0 && iconBytes < 1024 * 1024, '图标体积应在 1 MiB 以内')
  assert.match(icon, /<svg\b[^>]*\bviewBox="0 0 36 36"/)
  assert.match(icon, /<svg\b[^>]*\bwidth="36"/)
  assert.match(icon, /<svg\b[^>]*\bheight="36"/)
  assert.match(icon, /fill="none"/)
  assert.doesNotMatch(icon, forbiddenMarkup)
  assert.doesNotMatch(icon, externalRef)
  // 不能有铺满画布的实心背景矩形，否则在深色/浅色图标位上会变成色块。
  assert.doesNotMatch(icon, /<rect\b[^>]*\bwidth="36"[^>]*\bheight="36"/)
  const { ids, refs } = idsAndRefs(icon)
  assert.ok(ids.length >= 3)
  assert.equal(new Set(ids).size, ids.length, '图标内的渐变 id 必须唯一')
  for (const ref of refs) assert.ok(ids.includes(ref), `图标引用了未定义的渐变 #${ref}`)
  assert.match(icon, /linearGradient/)
  assert.match(icon, /radialGradient/)
})

test('功能预览图为 16:9、无文字、自包含的纯矢量图', () => {
  assert.ok(previewBytes > 0 && previewBytes < 1024 * 1024, '预览图体积应远低于 1 MiB')
  assert.match(preview, /<svg\b[^>]*\bviewBox="0 0 640 360"/)
  assert.match(preview, /<svg\b[^>]*\bwidth="640"/)
  assert.match(preview, /<svg\b[^>]*\bheight="360"/)
  assert.match(preview, /fill="none"/)
  assert.doesNotMatch(preview, forbiddenMarkup)
  assert.doesNotMatch(preview, externalRef)
  assert.doesNotMatch(preview, /font-family/i)
  const { ids, refs } = idsAndRefs(preview)
  assert.equal(new Set(ids).size, ids.length, '预览图内的 id 必须唯一')
  assert.ok(ids.every((id) => id.startsWith('pgp-')), '预览图 id 应带 pgp- 前缀避免与页面冲突')
  for (const ref of refs) assert.ok(ids.includes(ref), `预览图引用了未定义的 #${ref}`)
  assert.match(preview, /linearGradient/)
  assert.match(preview, /radialGradient/)
  assert.match(preview, /pattern/)
})

test('设置页样式全部限定在 .dsh-pg 作用域内', () => {
  const match = client.match(/const STYLE = `([\s\S]*?)`\n/)
  assert.ok(match, '应保留模块级 STYLE 样式块')
  const css = match[1]
  assert.ok(css.length > 2000)
  const classTokens = [...css.matchAll(/\.([A-Za-z][\w-]*)/g)].map((item) => item[1])
  assert.ok(classTokens.length > 40)
  // 允许 dsh-pg- 前缀的块，以及挂在其后的 is-* 状态修饰类（如 .dsh-pg-status.is-on）。
  assert.ok(classTokens.every((name) => name.startsWith('dsh-pg') || name.startsWith('is-')), '样式中出现了未加 dsh-pg 前缀的类选择器')
  assert.doesNotMatch(css, /(?:^|\})\s*(?:html|body|:root|\*)\s*\{/m)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/)
  assert.match(css, /@media \(max-width: 560px\)/)
})

test('设置页组件使用的类名都带 dsh-pg 前缀，并保留关键交互标记', () => {
  const classNames = [...client.matchAll(/className:\s*(?:'([^']+)'|`([^`]+)`)/g)]
    .map((item) => item[1] ?? item[2])
  assert.ok(classNames.length > 20)
  assert.ok(classNames.every((name) => name.startsWith('dsh-pg')), '组件 className 必须以 dsh-pg 开头')
  assert.match(client, /role:\s*'switch'/)
  assert.match(client, /'aria-checked':\s*enabledOn/)
  assert.match(client, /'aria-expanded':\s*isOpen/)
  assert.match(client, /'aria-controls':\s*panelId/)
  assert.match(client, /'aria-live':\s*'polite'/)
  assert.match(client, /prefers-reduced-motion/)
})

test('详情文档各自只有一行图片引用，中英文指向同一张功能预览图', () => {
  for (const [name, doc] of [['DETAIL.zh.md', detailZh], ['DETAIL.en.md', detailEn]]) {
    const lines = doc.trim().split(/\r?\n/)
    assert.equal(lines.length, 1, `${name} 应只有一行图片引用`)
    const images = [...doc.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)]
    assert.equal(images.length, 1, `${name} 应只嵌入一张图片`)
    assert.equal(images[0][1], 'preview.svg')
    assert.equal(lines[0], images[0][0], `${name} 的唯一一行必须是图片引用`)
  }
  assert.match(readme, /!\[[^\]]*\]\(docs\/preview\.svg\)/)
  // 原来的详细说明并入 README，不能丢失。
  assert.match(readme, /## 详细说明/)
  assert.match(readme, /#### 这个插件做什么/)
  assert.match(readme, /#### What this plugin does/)
  assert.match(readme, /#### 设置页/)
  assert.match(readme, /#### Settings page/)
})

test('版本、清单与简介文案保持一致', () => {
  assert.equal(pkg.version, '0.7.0')
  assert.ok(pkg.files.includes('icon.svg'))
  assert.ok(pkg.files.includes('docs'))
  assert.equal(pkg.exports['./icon'], './icon.svg')
  assert.equal(pkg.exports['./client'], './client.js')
  for (const [name, meta] of [['zh', zh.meta], ['en', en.meta]]) {
    assert.ok(meta.description.length > 40, `${name} 简介过短`)
    assert.ok(meta.description.length < 260, `${name} 简介过长`)
  }
  assert.equal(pkg.description, zh.meta.description, '包描述应与中文简介保持一致')
  assert.match(zh.meta.description, /插件设置页/)
  assert.match(en.meta.description, /plugin settings/)
  assert.match(read('CHANGELOG.md'), /## 0\.7\.0/)
  assert.match(read('CHANGELOG.md'), /## 0\.6\.0/)
})
