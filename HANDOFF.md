# LINE簡易活動登記建立平台：交接報告

> 更新：2026-12-24。下次開新對話時，把這份檔案附上（或請 Claude 讀 repo 裡的 `HANDOFF.md`）就能接著做。

---

## 一、平台現在有什麼

**入口**：https://liff.line.me/2012412693-a7phfbWa （正式站 https://line-signup.pages.dev/ ；github.io/line-signup/ 只做轉址）

### 1. 簡易登記（原本的功能）
- 任何人都能建立活動：時間、地點（可連 Google 地圖、可貼地圖分享連結）、名額、截止、說明（最多 1000 字，圖卡上超過 300 字只放前段＋「看完整說明」）、圖片、色調、登記問題（自由填寫／下拉選單，最多 10 題，題目最多 80 字）。
- 認領表模式（選用）：打開後，填寫頁與結果頁會在每個自由填寫題下面列出大家已填的名字（不顯示電話；時段題會在名字後附小區，例如「簡晨光（新興）」）。接龍卡改為逐題列出所有時段與名字，尚無人認領的標「（尚無）」。資料存在「活動」工作表「認領表模式」欄。
- 登記者第一次填姓名＋手機，之後一按就登記；可修改回答、取消登記、轉傳。
- 接龍卡：在前端組裝（buildRollFlex／認領表用 buildClaimRollFlex）。登記後自動貼回群組，也可按「在群組貼出最新認領名單」。認領表的「轉傳」「把認領名單傳給朋友」、`?share=id`（含舊卡沒帶 roll=1）都會轉傳認領名單卡，不是一般活動卡。已發出的 LINE 圖卡不會自動變新樣式。總人數會自動加上「同行／家人／兒童／人數」這類題目換算出的人數（數字、「兩位」、姓名都能換算）。Service Worker 不快取 index.html／sw.js，並以版本號參數註冊，更新後會 skipWaiting、clients.claim 並重載頁面。
- 活動前提醒：建立時勾選前 7 天／24 小時／1 小時，到時寄 Email 給建立者，一鍵把提醒卡發到群組。
- 已發布：詳情、名單、統計、趨勢圖、編輯、停止登記、刪除、批次刪除；過期活動灰階；刪除後保留範本。
- 管理員才看得到「成員」分頁；每個人可在「我的個人資料」自行刪除資料。
- 其他：使用教學（TOUR_VERSION 11）、PWA、60 天免登入、先用快取秒開再背景更新、左上角圖示點回首頁。

### 2. 聚會（流程＋服事配搭）
- 另一種活動類型：時間細流、地點、各服事項目與人位，缺額標紅、可認領；可貼 LINE 上現成流程表自動帶入。

### 3. 每週聚會提醒（每個人都能用）
- 位置：「已發布」最上面的「📅 每週聚會提醒」。
- 貼上 Google 試算表網址 → 自動辨識每個有日期列的分頁（一個分頁＝一種聚會：第一欄時間、第二欄項目、上方一列日期如 11/29）。
- 每種聚會選提醒「接下來 0～4 週」；提醒的星期與時間由設定者自選（每小時檢查一次，同一小時只寄一封）。
- 時間到寄 Email → 點按鈕選群組 → 發出可左右滑的圖卡（每個日期每場聚會一張）。
- 圖卡樣式：區名是底色標籤、人名深色粗體、項目名稱淡色；每個空格各一行紅字「＋ 待安排・點我填名字」，點了可填名字並直接寫回試算表（三格就有三個欄位，不會覆蓋已有的名字），從群組點的會自動在群組說一聲；每張卡底部有「查看／修改安排表」。
- 簡晨光目前的設定：「2026年九、十會所聚會安排」，主日預備聚會 2 週、事奉交通 1 週，每週二早上 8 點。
- 別人的試算表要讓平台讀到：共用設成「知道連結的任何人」；要讓大家點紅字填名字：設成「編輯者」。

### 4. 訓練人數回報（2026-12-24 加入，v1.70.0）
- 用途：半年度訓練禱研背講，各場地在 LINE 裡回報這一班的人數，同一個照顧區的各場地自動加總，寫進統計試算表對應的格子。
- 入口：圖卡連結 `https://liff.line.me/<LIFF_ID>?psrp=<班>`（`?psrp=` 空白＝自動跳到今天這一班；可加 `&d=照顧區&v=場地` 指定對象、`&p=1` 直接看進度）。管理員在「已發布」最上面有「📊 訓練人數回報」入口。
- 前端在 `psrp.js`（ES module，網址帶 `?psrp` 時才由 index.html 動態載入，畫在 Shadow DOM 裡，配色沿用平台）。分頁：回報／進度／發圖卡／管理（管理員）。
- 後端在 `Code.gs` 最下面的 `PSRP` 區塊，`action: 'psrp'` 再用 `op` 分派。資料存在平台試算表的「訓練回報、訓練異動、訓練場地、訓練設定」四個工作表。
- 統計表是哪一份、寫入哪個分頁，記在「訓練設定」工作表（不寫在程式裡）；管理頁可以換。下一次訓練建好新分頁後，到管理頁把「寫入的分頁」換過去就能用。
- 要填哪些格子是讀統計表的標題列判斷的：「照顧區/基數/青職基數」那一列是欄位，上一列是班，再上一列是篇；佔基數比、總數、平均、公式格都不會被當成要填的。
- 人數算法：總人數＝青職＋社區（含大專）；兒童家長是其中的人數，不另外加。回報頁、完成畫面、進度表、圖卡上都有這句說明。
- 場地名單（「訓練場地」工作表）：回報時自動加進名單的場地，最後一筆回報被刪掉就會一併移除；管理員在管理頁加的（「來源」欄＝管理）會留著。管理頁刪除有回報的場地時，再按一次會連同回報一起刪、統計表重算。
- 有回報紀錄的格子以回報紀錄為準（直接改統計表會在下次回報時被加總蓋掉）；管理頁有「依回報紀錄重寫統計表」。
- 測試：`node tests/psrp_layout.test.js <統計表 JSON>`、`node tests/psrp_backend.test.js <統計表 JSON>`、`python3 tests/psrp_shots.py`；預覽 `index.html?demo&psrp&notour`（`&pv=first|done|empty`、`&today=2026-12-30&hour=20`、`&tab=progress|send|admin`）。

---

## 二、架構與帳號

| 項目 | 值 |
|---|---|
| GitHub repo | `isaiahovercomer/line-signup`（main，GitHub Pages 自動部署） |
| 最新 commit | `38d209f` |
| LINE | Provider「CITC」，LINE Login channel `2012412693`（Published、2FA 關），LIFF `2012412693-a7phfbWa`（openid、profile、chat_message.write、shareTargetPicker） |
| Apps Script | 專案「活動報名後端」 ID `1IQoCBioraqDkxv25SX_pJR68ocQ_ldALdgnt7b2Ta6D_XQ3wmg_8vjpa`，**目前第 41 版（v1.70.1，2026-12-25）**；v1.70.2 的 Code.gs（提醒寄成功才標記、補寄、「提醒錯誤」隱藏工作表）尚未部署到 Apps Script |
| Web app 網址 | `https://script.google.com/macros/s/AKfycbxJPtVlZ84kzeCKEDv_UnWth4H1t4LPI5BnPuQMWn6Fpah_OhQgVhRScq5P7IHLMq8RTw/exec`（固定不變） |
| 平台試算表 | 「活動報名」 ID `1oUiWXsK8W3JzcptAd2STYm1XQ3g4I4QFH_yhQRVzrZU` |
| 聚會安排試算表 | ID `1F2c5ZF4Rt8KFaoSy3ojxl9wHT7lD3Z9ttmPFMHWTs8Q`（分頁：主日預備聚會、事奉交通） |
| 管理員 | 「發布者」工作表 A 欄的 LINE userId（簡晨光 `U1dd725e738de8cec985abca16367bf4b`） |
| 觸發器 | `remindTick` 每 15 分鐘（活動提醒，也會補建 weeklyTick）；`weeklyTick` 每小時（每週聚會提醒） |

**平台試算表的工作表**：名單、活動、報名紀錄、發布者；隱藏的：登入（通行證）、範本、通知信箱（提醒 Email）、每週提醒（每人的試算表設定、週數、星期、時間）。

---

## 三、怎麼改、怎麼部署

1. 改 `index.html`／`Code.gs`（單一檔案）。用預覽模式測：`index.html?demo&notour`；登記端 `?demo=member|bind|answer|already|full`；填名字頁 `?demo=wk`。Playwright 截圖 390×844。
2. 測試：`node tests/backend/personas.test.js`（後端人物情境，模擬試算表執行 Code.gs）、`python3 tests/fe_personas.py`（前端發布者／成員操作）、`tests/i18n_*.py`。訓練人數回報另有 `tests/psrp_*`（見上面第 4 點）。
3. **前端**：正式站是 Cloudflare Pages `line-signup.pages.dev`（push 到 GitHub 不會自動上線）。打包 `index.html i18n.js psrp.js sw.js manifest.webmanifest _headers icons img` 成 zip，用 Claude in Chrome 到 Cloudflare → Workers & Pages → line-signup → Create deployment 上傳，Save and deploy。上線後檢查首頁 `APP_VERSION`。
4. **後端**：用 Claude in Chrome 開 Apps Script 專案 `1IQoCBioraqDkxv25SX_pJR68ocQ_ldALdgnt7b2Ta6D_XQ3wmg_8vjpa`。先比對線上程式碼和 repo 上一版是否相同（不同代表有別的改動，先別覆蓋），再把 raw.githubusercontent 的新 Code.gs 放進編輯器、Ctrl+S，部署 → 管理部署作業 → 鉛筆 → 建立新版本 → 部署（網址不變）。
   改版號：`sh scripts/bump-version.sh [patch|major]`。修正紀錄寫進 `CHANGELOG.md`。
   同時有別的對話在改這個平台時：部署前先 `git pull`（或 rebase 到最新的 main）再打包，不然上傳的 zip 會把別人剛上線的檔案（例如 `psrp.js`）蓋掉。
5. 新功能要在使用教學加一步（`since: 新版本`），並把 `TOUR_VERSION` 加 1。

---

## 四、踩過的坑

- box 的 Chrome 有其他對話開著的分頁（例如 Cloudflare 驗證頁）時，Playwright `connectOverCDP` 會卡住 → 改用 `*-raw.mjs`（原生 CDP，只連自己開的新分頁，用完關掉）。
- Apps Script 頁面有 CSP：不能用 `waitForFunction`；選單要用真的滑鼠點（JS `click()` 無效）。
- 個人 LINE 帳號不能由程式自動發到群組，一律「寄信提醒 → 本人按一下 shareTargetPicker」；要全自動得改用官方帳號（免費每月 200 則，發到群組依人數計）。
- LINE 打開時跳出視窗、進群組時跳出視窗都做不到；最接近的是群組「公告」。
- Flex 圖卡：單張約 30KB、輪播約 50KB；一行字中間不能插連結（網址要獨立成一行）。
- 用詞一律「登記」；平台配色固定，活動圖卡色調可選。

---

## 五、還沒做／可以考慮

- 官方帳號機器人（讓提醒全自動、加圖文選單）。
- 活動詳情「複製公告文字」按鈕（貼到群組設為公告）。
- 名額改用「含同行」的總人數判斷額滿（目前只算登記人數）。

---

## 六、下次新對話怎麼開始

在 Claude 開一個新對話，附上這份 `HANDOFF.md`，然後貼：

> 這是「LINE簡易活動登記建立平台」的交接報告（見附檔，repo isaiahovercomer/line-signup 裡也有 HANDOFF.md）。請先讀完，接著幫我：＿＿＿＿（要改的內容）。改完照報告的方式 push，後端交給 box 部署。

只是小修改的話，也可以直接說「繼續 LINE 簡易活動登記平台，請讀 repo 裡的 HANDOFF.md」。


## 版本號
- 語意化版本 vX.Y.Z（`index.html` 的 `APP_VERSION`、`APP_DATE`），每頁最下面顯示「LINE簡易活動登記建立平台 vX.Y.Z（日期）」。改版時執行 `sh scripts/bump-version.sh`（新功能）或 `sh scripts/bump-version.sh patch`（修正），會一起更新日期與 `sw.js` 快取名稱。
