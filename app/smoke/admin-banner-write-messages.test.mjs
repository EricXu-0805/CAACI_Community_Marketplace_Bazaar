import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/pages/admin/index.vue', import.meta.url), 'utf8')
const script = ts.createSourceFile(
  'admin.ts', source.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1],
  ts.ScriptTarget.Latest, true,
)

function handler(name, scope) {
  const statement = script.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)
  assert.ok(statement)
  const body = statement.getText(script).replace(/\/\/ #ifndef H5[\s\S]*?\/\/ #endif/g, '')
  const js = ts.transpileModule(body, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText
  return new Function(...Object.keys(scope), `${js}; return ${name}`)(...Object.values(scope))
}

for (const action of ['onPickBannerImage', 'saveBanner', 'toggleBannerActive', 'deleteBanner']) {
  test(`${action} uses the update failure message`, async () => {
    const notices = []
    const callbacks = []
    const writes = []
    const failure = new Error('write_unavailable')
    const scope = {
      plazaWriteBusy: { value: false },
      bannerUploading: { value: false },
      bannerSaving: { value: false },
      bannerMutationIds: { value: [] },
      bannerForm: { value: {
        id: 'banner-1', image_url: 'image-1', original_image_url: 'image-1',
        title_zh: '', title_en: '', target_url: '', priority: '0',
        start_at: '', end_at: '', is_default: false,
      } },
      captureAdminSessionOwner: () => ({ generation: 1 }),
      isAdminSessionOwnerCurrent: () => true,
      beginAdminRequest: () => ({ generation: 1 }),
      isAdminRequestCurrent: () => true,
      adminBannerTarget: row => row.id,
      t: key => key,
      uploadBannerFile: async () => { writes.push('upload'); throw failure },
      apiPost: async payload => { writes.push(payload.action); throw failure },
      loadPlaza: async () => {},
      showAdminRequestError: (error, message) => notices.push({ error, message }),
      uni: {
        chooseImage: options => callbacks.push(() => options.success({ tempFiles: [{}] })),
        showModal: options => callbacks.push(() => options.success({ confirm: true })),
        showToast: () => assert.fail('a failed write cannot announce success'),
      },
    }
    await handler(action, scope)({ id: 'banner-1', active: false })
    for (const callback of callbacks) await callback()
    assert.equal(writes.length, 1, action)
    assert.deepEqual(notices, [{ error: failure, message: 'admin.toastUpdateFailed' }], action)
    assert.equal(scope.bannerUploading.value, false, action)
    assert.equal(scope.bannerSaving.value, false, action)
    assert.deepEqual(scope.bannerMutationIds.value, [], action)
  })
}
