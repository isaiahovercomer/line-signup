/* Interface translations. User-provided event data is never translated. */
const I18N = {
  zh: { language: '切換語言', home: '回到首頁', help: '使用教學', heading: '建立活動登記圖卡', newEvent: '新活動', published: '已發布', members: '成員', send: '發送到 LINE 群組', previewMode: '預覽模式：目前使用範例資料。', close: '關閉' },
  en: { language: 'Change language', home: 'Home', help: 'Help', heading: 'Create an event signup card', newEvent: 'New event', published: 'Published', members: 'Members', send: 'Send to LINE group', previewMode: 'Preview mode: showing sample data.', close: 'Close' }
};
let lang;
try { lang = localStorage.getItem('lang'); } catch (_) {}
if (!['zh', 'en'].includes(lang)) lang = /^en/i.test(navigator.language) ? 'en' : 'zh';
function t(key) { return I18N[lang][key] ?? I18N.zh[key] ?? key; }
function applyI18n(root = document) {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
  for (const [attribute, target] of [['data-i18n', 'textContent'], ['data-i18n-placeholder', 'placeholder'], ['data-i18n-title', 'title'], ['data-i18n-aria-label', 'aria-label']]) {
    root.querySelectorAll(`[${attribute}]`).forEach(el => {
      const value = t(el.getAttribute(attribute));
      if (target === 'textContent') el.textContent = value; else el.setAttribute(target, value);
    });
  }
}
