/* Interface translations. User-provided event data is never translated. */
const I18N = {
  zh: { formTitle: '填寫活動資訊', event: '活動', titleLabel: '活動名稱', start: '開始時間', end: '結束時間', optional: '選填', location: '地點', mapLocation: '地圖位置', capacitySection: '名額與截止', capacity: '人數上限', deadline: '登記截止', reminders: '活動前提醒', content: '內容', description: '說明', image: '圖片', upload: '上傳圖片', removeImage: '移除圖片', buttonText: '按鈕文字', questions: '登記時要問的問題', language: '切換語言', home: '回到首頁', help: '使用教學', heading: '建立活動登記圖卡', newEvent: '新活動', published: '已發布', members: '成員', send: '發送到 LINE 群組', previewMode: '預覽模式：目前使用範例資料。', close: '關閉' },
  en: { formTitle: 'Event information', event: 'Event', titleLabel: 'Event name', start: 'Start time', end: 'End time', optional: 'Optional', location: 'Location', mapLocation: 'Map location', capacitySection: 'Capacity and deadline', capacity: 'Maximum attendees', deadline: 'Signup deadline', reminders: 'Event reminders', content: 'Details', description: 'Description', image: 'Image', upload: 'Upload image', removeImage: 'Remove image', buttonText: 'Button text', questions: 'Signup questions', language: 'Change language', home: 'Home', help: 'Help', heading: 'Create an event signup card', newEvent: 'New event', published: 'Published', members: 'Members', send: 'Send to LINE group', previewMode: 'Preview mode: showing sample data.', close: 'Close' }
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
