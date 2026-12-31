export function askReportNote(t: (key: string) => string): Promise<string> {
  return new Promise((resolve) => {
    uni.showModal({
      title: t('report.noteTitle'), editable: true, placeholderText: t('report.notePlaceholder'),
      confirmText: t('report.submit'), cancelText: t('welcome.skip'),
      success: result => resolve(result.confirm ? (result.content || '').trim() : ''),
      fail: () => resolve(''),
    })
    // #ifdef H5
    // uni has one dialog for the whole app: another question takes this one's place without an answer.
    let shown = false
    const watch = new MutationObserver(() => {
      const open = !!document.querySelector('.uni-modal__textarea')?.getClientRects().length
      if (open) { shown = true; return }
      if (!shown) return
      watch.disconnect()
      resolve('')
    })
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] })
    // #endif
  })
}
