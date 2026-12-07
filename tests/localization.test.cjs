'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { TextDecoder } = require('node:util')
const metadata = require('../package.json')
const expected = {
  "en-US": [
    "DMM Region Redirect",
    "Retries the validated DMM destination after regional denial"
  ],
  "zh-CN": [
    "DMM 重定向",
    "遇到 DMM 地区限制页面时，尝试重新访问已验证的目标页面。"
  ],
  "zh-TW": [
    "DMM 重新導向",
    "遇到 DMM 地區限制頁面時，嘗試重新存取已驗證的目標頁面。"
  ],
  "ja-JP": [
    "DMM リダイレクト",
    "DMM の地域制限ページが表示された場合、検証済みの遷移先に再アクセスします。"
  ],
  "ko-KR": [
    "DMM 리디렉션",
    "DMM 지역 제한 페이지가 표시되면 검증된 대상 페이지에 다시 접속합니다."
  ]
}
const dir = path.join(__dirname, '../assets/i18n')
const keys = [metadata.poiPlugin.title, metadata.poiPlugin.description]
// Mirror the key normalization recorded in the accepted poi 12.0.1
// localization handoff. This is a static compatibility check, not host execution.
const normalize = key => key.replace(/\.\W/g, '').replace(/\.$/, '').replace(/:\s/g, '').replace(/:$/g, '')

test('localization resources contain exactly the five approved locales', () => {
  assert.deepEqual(fs.readdirSync(dir).sort(), Object.keys(expected).map(l => l + '.json').sort())
  assert.ok(metadata.files.includes('assets/i18n/'))
  assert.equal(metadata.poiPlugin.i18nDir, undefined)
})
test('metadata keys are stable under host key normalization', () => {
  assert.deepEqual(keys.map(normalize), keys)
  assert.equal(new Set(keys.map(normalize)).size, keys.length)
})
for (const [locale, strings] of Object.entries(expected)) {
  test(`${locale} contains the exact approved title and description`, () => {
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(path.join(dir, locale + '.json')))
    const dict = JSON.parse(raw)
    assert.deepEqual(Object.keys(dict).sort(), [...keys].sort())
    assert.equal(new Set(Object.keys(dict).map(normalize)).size, keys.length)
    const normalized = Object.fromEntries(Object.entries(dict).map(([key, value]) => [normalize(key), value]))
    assert.deepEqual(keys.map(key => normalized[key]), strings)
    for (const value of Object.values(dict)) assert.ok(typeof value === 'string' && value.trim())
  })
}
test('English resources match the untranslated metadata fallback', () => {
  const en = require('../assets/i18n/en-US.json')
  for (const key of keys) assert.equal(en[key], key)
})
