# 琴行大亨 Google 登入設定（只做一次，約 10 分鐘）

設計：玩家用 Google 登入後，存檔存入玩家自己 Google Drive 的
appDataFolder（隱藏的 app 專用空間），換裝置登入同一 Google 帳戶即可取回。
不需要資料庫、不需要 client secret、冇月費。只需要一個 OAuth Web Client ID。

## 1. Google Cloud 建立 OAuth Client ID
1. 開 https://console.cloud.google.com ，用你的 Google 帳戶登入。
2. 頂部選單建立新專案，名稱填 `musicstore`（或用現有專案）。
3. 左邊選單 APIs & Services → Library，搜尋 `Google Drive API`，按 Enable。
4. APIs & Services → OAuth consent screen：
   - User Type 選 External，Create。
   - App name 填 `琴行大亨`，User support email 選你的電郵，
     Developer contact email 填你的電郵，Save and Continue。
   - Scopes 一頁直接 Save and Continue（唔使加）。
   - Test users 一頁加入你自己的 Google 電郵（測試期間只有名單內帳戶可登入；
     之後想公開俾所有人玩，返嚟按 Publish app）。
5. APIs & Services → Credentials → Create Credentials → OAuth client ID：
   - Application type 選 Web application，名稱填 `musicstore web`。
   - Authorized JavaScript origins 加入：
     - `https://musicstore-blond.vercel.app`
   - Authorized redirect URIs 留空（唔需要）。
   - Create，複製顯示的 Client ID（形如 `xxxx.apps.googleusercontent.com`）。
     Client ID 唔係秘密，可以俾 Muse；唔好俾任何 client secret（今次唔需要）。

## 2. Vercel 加入環境變數
1. 開 https://vercel.com ，入 musicstore 專案 → Settings →
   Environment Variables。
2. Name 填 `GOOGLE_CLIENT_ID`，Value 貼上 Client ID，
   Environments 全選（Production / Preview / Development），Save。
3. Deployments 頁按最新 deployment 右邊 … → Redeploy，令新變數生效。

## 3. 驗證
1. 開 https://musicstore-blond.vercel.app ，按主畫面右上角 Google 登入。
2. 揀 Google 帳戶、同意授權，應顯示你的電郵同「已同步」。
3. 玩一陣令存檔更新；用另一部裝置／無痕視窗開同一網址登入同一帳戶，
   應提示取回雲端存檔。
