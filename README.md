# TRI-KI｜牙齒居民生活日記

給國小學童玩的 2D 放置型養成網頁遊戲：領養一位牙齒居民，每天照顧他，在遊戲裡養成刷牙、用牙線、定期檢查的習慣。

這個資料夾是**基礎可玩版本（MVP）**。核心流程都能實際操作，但部分圖示、音效與文字是暫用內容，另有幾項規則是開發端先做的預設決定，尚待客戶確認，清單見文末。

- 純前端網頁，沒有後端、沒有帳號，進度存在玩家自己的瀏覽器裡。
- 直式畫面，手機、平板、電腦的瀏覽器都能玩。
- 建置後是一個靜態資料夾（約 4.5 MB），放到任何靜態主機的任何路徑都能執行。

<p align="center">
  <img src="docs/images/hero.png" alt="TRI-KI 的畫面：領養牙齒居民、小屋、刷牙、找碴小遊戲、商店" width="900">
</p>

## 影片

<p align="center">
  <a href="docs/videos/triki-walkthrough-720p.mp4">
    <img src="docs/images/walkthrough-poster.jpg" alt="功能操作介紹影片（點圖開啟）" width="720">
  </a>
</p>

**功能操作介紹影片**：1 分 54 秒，以 2.5 倍速播放（畫面右上角有「2.5 倍速播放」的標示），收錄前 9 章，從領養介紹到任務，有遊戲音效和一段輕快的配樂。**點上面的圖片**會開啟 GitHub 的影片頁，可以直接播放（第一次載入約 5 MB）。1080p 的原檔掛在 [Releases](https://github.com/theyue2001/Toothie/releases/tag/walkthrough-2026-12-23)，那裡目前還是 2026-12-25 錄的前一版（3 分 17 秒、2 倍速，約 46 MB，另有字幕檔與章節時間）。每一步的說明文字直接顯示在畫面右側，不需要另外開字幕；不過為了把全片壓在兩分鐘以內，每一句大多只停留一秒左右，要看清楚文字請暫停。

| 時間 · 章 | 內容 | 時間 · 章 | 內容 |
| --- | --- | --- | --- |
| 00:04 · 1 | 開始遊戲與領養 | 01:09 · 6 | 等級與親密度 |
| 00:18 · 2 | 認識小屋 | 01:18 · 7 | 他自己的生活 |
| 00:32 · 3 | 照護：刷牙 | 01:29 · 8 | 生活日記與牙齒小報 |
| 00:44 · 4 | 照護：牙線與診所 | 01:37 · 9 | 任務 |
| 00:56 · 5 | 商店與餵食 | | |

影片的腳本另外還有五章：小遊戲、收藏圖鑑、晚上睡覺、離線與歡迎回來、設定與展示工具。這五章目前先不放進影片（2026-12-25 起），腳本仍然保留，之後要放回來只需要重錄，見「[操作介紹影片](#操作介紹影片)」。

另外有一支[**驗證影片**的範例](docs/videos/verify-tap-across-panel-redraw-720p.mp4)（約 1 分 17 秒）：修好「在商店買東西時，面板重畫會吃掉玩家按下的那一下」這個 bug 後錄的短片，每一項檢查都直接問遊戲當下的狀態。這套做法見「[驗證影片](#驗證影片)」。

> 操作介紹影片是 2026-12-26、驗證影片是 2026-12-24 用 `npm run demo:video` 實際操作遊戲錄成的，沒有另外合成畫面。操作介紹影片在接成影片時把各章加快成 2.5 倍速，驗證影片則是實際的速度。背景音樂是專案自己用程式合成的（見「[操作介紹影片](#操作介紹影片)」）。放在儲存庫裡的是壓成 720p 的版本，1080p 原檔掛在 Release 上，不佔儲存庫的空間。之後遊戲的介面或文字改了，影片就會和實際畫面不同，要依「[操作介紹影片](#操作介紹影片)」一節重錄。

## 畫面導覽

以下畫面都是從操作介紹影片的完整版（14 章，2026-12-23 錄的）裡截出來的，手機直式畫面，所以也包含目前沒放進影片的小遊戲、圖鑑、晚上睡覺、歡迎回來和設定。部分圖示與文字是暫用內容（見文末「MVP 的預設決定與待確認事項」）。

### 領養與小屋

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/images/01-title.png" alt="標題畫面"><br>標題畫面</td>
    <td align="center" width="25%"><img src="docs/images/02-adopt.png" alt="領養"><br>從三位牙齒居民中領養一位、取名字</td>
    <td align="center" width="25%"><img src="docs/images/03-home.png" alt="小屋"><br>小屋：角色會走動、眨眼、說話；上方是四項數值</td>
    <td align="center" width="25%"><img src="docs/images/18-night.png" alt="夜晚"><br>晚上 22:00 到隔天 06:30 會上床睡覺</td>
  </tr>
</table>

### 照護：刷牙、牙線、診所

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/images/brushing.gif" alt="刷牙小遊戲的動畫"><br>拖曳牙刷，清掉牙菌斑</td>
    <td align="center" width="25%"><img src="docs/images/06-brush-done.png" alt="刷牙完成"><br>刷完會得到獎勵和一則衛教小知識</td>
    <td align="center" width="25%"><img src="docs/images/07-clinic.png" alt="診所"><br>牙齒有小裂痕、快蛀牙等狀況，要去診所</td>
    <td align="center" width="25%"><img src="docs/images/08-shop.png" alt="商店"><br>商店：九種食物，甜食讓心情變好但牙齒會變髒</td>
  </tr>
</table>

### 他自己的生活與成長

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/images/10-outing.png" alt="外出"><br>他會自己吃飯、出門、遇到事情</td>
    <td align="center" width="25%"><img src="docs/images/19-welcome-back.png" alt="歡迎回來"><br>離線期間發生的事，下次開啟時整理給玩家看</td>
    <td align="center" width="25%"><img src="docs/images/09-level-up.png" alt="升級"><br>經驗值夠了就升級，親密度到門檻有紀念事件</td>
    <td align="center" width="25%"><img src="docs/images/11-diary.png" alt="生活日記"><br>生活日記與每天一則「牙齒小報」</td>
  </tr>
</table>

### 任務、小遊戲、收藏

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/images/12-tasks.png" alt="任務"><br>每日與每週任務</td>
    <td align="center" width="25%"><img src="docs/images/memory-game.gif" alt="牙齒記憶大考驗的動畫"><br>小遊戲「牙齒記憶大考驗」（翻牌配對）</td>
    <td align="center" width="25%"><img src="docs/images/16-spot-the-difference.png" alt="牙齒找碴王"><br>小遊戲「牙齒找碴王」（找出五個不同處）</td>
    <td align="center" width="25%"><img src="docs/images/17-collection.png" alt="收藏圖鑑"><br>收藏圖鑑：14 件物品，由事件與任務取得</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/13-task-reward.png" alt="任務獎勵"><br>完成任務會得到金幣、經驗值或收藏品</td>
    <td align="center"><img src="docs/images/14-minigames.png" alt="小遊戲選單"><br>小遊戲選單，每個小遊戲每天的獎勵次數有上限</td>
    <td align="center"><img src="docs/images/20-settings.png" alt="設定與展示工具"><br>設定面板最下方是「展示工具（給大人用）」：快轉時間、預覽狀態、調整數值、觸發事件</td>
    <td></td>
  </tr>
</table>

## 儲存庫與素材權利

這個 GitHub 儲存庫是**公開的**（2026-12-23 由專案負責人決定維持公開）。因此：

- 客戶的角色、小屋、Logo 等圖檔（`public/assets/client/`）任何人都看得到。**公開不代表授權**：這些圖檔屬於客戶所有，他人不得另作他用。儲存庫沒有附任何開源授權。
- `source-assets/`（客戶原始檔與企劃書）仍列在 `.gitignore`，不進版本控制，需要時向專案負責人索取。
- 金鑰一律放在 GitHub 的 Secrets，不要寫進任何檔案（見「自動測試與部署」）。
- 不要把客戶素材上傳到不必要的第三方服務。

## 快速開始

需要 Node.js（開發時使用 24 版）。

```bash
npm ci          # 第一次：安裝套件
npm run dev     # 啟動開發伺服器
```

然後用瀏覽器開啟 <http://127.0.0.1:5173/>。

> **在原開發機上：** Node.js 沒有安裝到系統，而是放在專案內的 `.tools/node`。用 VS Code 開啟這個資料夾時，內建終端機會自動帶入路徑（見 `.vscode/settings.json`）；在其他終端機要先執行一次：
>
> ```bash
> export PATH="$PWD/.tools/node/bin:$PATH"
> ```

## 常用指令

| 指令 | 作用 |
| --- | --- |
| `npm run dev` | 開發伺服器，改檔案會即時更新。 |
| `npm run build` | 型別檢查後建置正式版到 `dist/`。 |
| `npm run preview` | 在 <http://127.0.0.1:4173/> 預覽 `dist/` 的建置結果。 |
| `npm run typecheck` | 只做 TypeScript 型別檢查。 |
| `npm test` | 單元測試（遊戲規則，74 項）。 |
| `npm run test:e2e` | 瀏覽器自動化測試，使用本機已安裝的 Google Chrome（30 項）。 |
| `npm run test:e2e:webkit` | 同一套測試，改用 WebKit（Safari 的引擎）。第一次要先執行 `npx playwright install webkit`。 |
| `npm run font` | 依照遊戲裡出現的文字重新產生網頁字型。**改過任何顯示文字後都要執行一次。** |
| `npm run art` | 從客戶原始檔重新產生遊戲用的圖檔（需要 `source-assets/`）。 |
| `npm run demo:video` | 自動操作遊戲，錄成功能操作介紹影片，輸出到 `video/`。見「操作介紹影片」。加上 `--story=` 則是錄單一改動的驗證短片，見「驗證影片」。 |
| `npm run demo:sheets` | 把錄好的影片每一句說明各抽一張畫面，排成檢查圖。見「驗證影片」。 |
| `npm run deploy` | 建置後上傳到 Cloudflare Workers。第一次要先執行 `npx wrangler login`，見「建置與部署」。 |

`npm run font` 與 `npm run art` 會用到 Python，設定方式見「素材」一節。

## 已完成的遊戲內容

- **首次進入**：標題畫面、三頁世界觀介紹、從三位牙齒居民中領養一位並取名、四步驟的新手教學。
- **小屋**：角色在房間裡走動、呼吸、眨眼、說話；點他會有反應，一直戳會生氣；晚上 22:00 到隔天 06:30 會上床睡覺，點他可以叫醒。
- **四項數值**：健康、清潔、心情、親密。清潔與心情會隨時間下降；牙齒太髒會慢慢影響健康。
- **九種狀態**：正常待機、開心、難過、生氣、生病、睡覺、吃東西、外出、牙齒清潔，各有對應的表情與動作。
- **照護**：刷牙小遊戲（拖曳牙刷清除牙菌斑，刷完會顯示一則衛教小知識）、牙線、診所。
- **自主生活與隨機事件**：每兩小時一個時段，角色會自己吃飯、出門、遇到事情；離線期間發生的事在下次開啟時以「歡迎回來」整理給玩家看。共 15 個事件（日常、驚喜、健康各 5 個）加上 14 種日常行為。
- **五種健康狀況**：牙菌斑堆積（刷牙）、食物卡在牙縫（牙線）、快要蛀牙了、牙齒有小裂痕、牙齒敏感（後三種要去診所）。
- **商店**：九種食物，買了就餵。甜食讓心情大幅提升，但牙齒會變髒。
- **小遊戲**：牙齒記憶大考驗（翻牌配對）、牙齒找碴王（找出五個不同處）。
- **生活日記**：事件紀錄與每天一則「牙齒小報」。
- **任務**：兩個每日任務、兩個每週任務。
- **收藏圖鑑**：14 件物品，由事件與任務取得。
- **等級與親密度階段**：經驗值升級；親密度到 25、50、75 會有紀念事件。
- **設定**：音效開關、改名、清除紀錄，以及給大人用的展示工具。

## 專案結構

```
index.html              進入點
src/
  main.ts               啟動：決定舞台大小、建立存檔、遊戲引擎與介面
  core/                 遊戲規則，不依賴瀏覽器畫面，全部有單元測試
    tuning.ts           所有影響平衡的數字
    store.ts            遊戲狀態與每一種玩家操作
    sim.ts              自主生活與隨機事件的推演
    save.ts             存檔的讀寫與檢查
    stats.ts petState.ts level.ts progress.ts time.ts rng.ts types.ts emitter.ts
  data/                 內容表格：事件、物品、食物、小知識、任務、角色、文字
  game/                 Phaser 場景：小屋（HomeScene）與刷牙（BrushScene）
  ui/                   其餘介面，以一般網頁元素製作
  audio/sfx.ts          音效（以程式合成，沒有音檔）
  styles/main.css       全部樣式
  dev/gallery.ts        開發用的角色狀態檢視頁
public/
  assets/client/        由客戶原始檔產生的圖
  assets/temp/          暫用圖
  fonts/                網頁字型與授權文件
tests/unit/             單元測試
tests/e2e/              瀏覽器自動化測試
tools/                  產生圖檔與字型的工具、手動檢查用的腳本
tools/demo-video/       錄製操作介紹影片與驗證影片的工具（見「操作介紹影片」「驗證影片」）
tools/demo-video/verify/  每一次改動的驗證短片腳本
video/                  錄好的原始影片（1080p，不進版本控制）
docs/                   README 用的畫面截圖、動畫，以及壓成 720p 的影片
source-assets/client/   客戶原始檔（不進版本控制）
.github/workflows/      自動測試與部署（CI/CD，見「建置與部署」）
.claude/skills/         給 Claude Code 用的工作流程說明（見「驗證影片」）
wrangler.jsonc          Cloudflare Workers 部署設定（見「建置與部署」）
.node-version           自動測試與部署使用的 Node.js 主版本
```

畫面分成兩層：小屋與刷牙用 Phaser 畫在 `<canvas>` 上，其餘介面（狀態列、面板、對話框、小遊戲）是蓋在上面的網頁元素。舞台固定寬 500 個設計單位，高度隨螢幕比例在 800 到 1080 之間變化，再整體縮放到視窗大小，所以 CSS 裡的 `px` 就是設計單位。

## 調整內容

需求變更時，多數情況只要改下列檔案，不必動程式邏輯。

| 想調整的東西 | 檔案 |
| --- | --- |
| 數值下降速度、獎勵多寡、每日上限、睡覺時間、升級所需經驗 | `src/core/tuning.ts` |
| 隨機事件的內容、機率權重、影響、獲得物品 | `src/data/events.ts` |
| 收藏圖鑑的物品 | `src/data/items.ts` |
| 商店的食物、價格、效果 | `src/data/foods.ts` |
| 衛教小知識 | `src/data/tips.ts` |
| 每日與每週任務 | `src/data/tasks.ts` |
| 可領養的角色名稱、個性、介紹 | `src/data/characters.ts` |
| 其餘介面文字 | `src/data/strings.ts` |
| 角色五官的位置微調 | `src/data/art.ts` |

改完文字後執行 `npm run font`，再執行 `npm test` 與 `npm run test:e2e` 確認沒有弄壞東西。

## 素材

### 客戶的圖

`public/assets/client/` 裡的角色、特效、Logo 是用 `tools/extract_art.py` 從客戶的向量原始檔抽出來的：路徑原樣複製，只做移動與縮放，沒有重畫。哪些圖形組成哪個素材記錄在 `tools/art_map.json`。小屋是客戶提供的單張圖片 `house.png`。瀏覽器分頁上的小圖示 `public/favicon.svg` 也是客戶的角色。

客戶更新原始檔時，把新檔放進 `source-assets/client/`，視需要修改 `tools/art_map.json`，再執行 `npm run art`。

### 暫用的圖

`public/assets/temp/` 裡的圖是開發端依客戶的線條風格先畫的替代品，由 `tools/make_temp_art.py` 產生。**用同檔名的正式圖直接覆蓋，遊戲就會改用新圖，不必改程式。**

| 資料夾 | 內容 |
| --- | --- |
| `temp/face/` | 各種表情用的眼睛、眉毛、嘴巴、腮紅、眼淚、汗滴、生氣符號 |
| `temp/plaque/` | 牙菌斑與刷落的碎屑 |
| `temp/fx/` | 金幣、愛心、水滴、泡沫、食物屑、圓點、睡覺的 Z |
| `temp/props/` | 刷牙小遊戲的牙刷（另有一張目前沒有用到的門牌 `sign.svg`） |

另外兩類暫用圖示寫在程式裡：

- 介面圖示（底部選單、按鈕上的小圖）在 `src/ui/icons.ts`。
- 食物與收藏物品的圖示目前是表情符號，寫在 `src/data/foods.ts` 與 `src/data/items.ts` 的 `icon` 欄位。表情符號在不同廠牌的裝置上長得不一樣，正式版應換成客戶繪製的圖。

### 檢視角色的各種狀態

開發伺服器啟動時，開啟 <http://127.0.0.1:5173/dev/gallery.html> 可以一次看到三位角色的所有狀態，用來微調 `src/data/art.ts`。這一頁不會進入正式建置。

### 字型

字型是 jf open 粉圓（Huninn）。為了不讓玩家下載整個 2 MB 的中文字型，`npm run font` 會產生兩個檔案：

- `Huninn-subset.woff2`（約 174 KB）：只含遊戲文字用到的字，每位玩家都會下載。
- `Huninn-Regular.woff2`（約 2 MB）：完整字型，只有畫面上出現子集以外的字時才下載，例如玩家自己輸入的名字。

### 重新產生圖檔與字型所需的 Python 環境

`npm run font` 與 `npm run art` 固定使用 `.tools/venv` 裡的 Python。在新的機器上這樣建立：

```bash
python3 -m venv .tools/venv
.tools/venv/bin/pip install pymupdf fonttools brotli pillow
```

開發時的版本：Python 3.12、PyMuPDF 2.3、fontTools 4.69.1、Brotli 1.2.1、Pillow 13.0.0。只是執行或建置遊戲的話不需要 Python。

## 測試

- **單元測試**（`npm test`）：遊戲規則，包含數值變化、狀態判斷、事件推演、離線補算、存檔檢查。
- **瀏覽器測試**（`npm run test:e2e`）：實際操作整個遊戲，涵蓋首次進入、照護、事件、小遊戲、設定，以及小手機、長手機、平板、桌機四種螢幕尺寸。測試使用固定的日期時間，所以每次結果相同。
- **測試建置結果**：把 `dist/` 用任何靜態伺服器架起來，再指定網址（結尾要有斜線）：

  ```bash
  E2E_BASE_URL=http://127.0.0.1:4173/ npm run test:e2e
  ```

- **手動檢查用的腳本**：`tools/drive.mjs` 可以照一份腳本操作遊戲並沿途截圖，支援 Chrome 與 WebKit，用法寫在檔案開頭。

  用 WebKit 截圖時要注意：它的截圖不會呈現 3D 翻轉的背面隱藏效果，畫面可能和真正的 Safari 不同。本專案的樣式沒有使用 3D 變形，所以不受影響；日後若加入，請改用錄影確認。

### 展示工具

遊戲裡「設定」面板最下方的「展示工具（給大人用）」可以：

- 快轉 2、8、24 小時，看離線期間發生的事。
- 預覽九種狀態。
- 直接調整數值與金幣。
- 加上或移除任一種健康狀況。
- 立刻觸發任一個事件。

向客戶展示時不必真的等上幾個小時。正式上線前請決定是否保留這一區。

### 除錯用的入口

瀏覽器主控台可以用 `window.__triki` 取得遊戲狀態（`store`）、介面（`app`）、Phaser 遊戲（`game`）與事件匯流排（`bus`），自動化測試也是靠它讀取狀態。正式公開前可以考慮移除，位置在 `src/main.ts` 最後。

## 操作介紹影片

`npm run demo:video` 會自動操作遊戲，錄成功能操作介紹影片：1 分 54 秒，1920×1080，有遊戲音效和背景音樂。腳本一共 14 章，涵蓋目前全部功能；影片目前收錄前 9 章，以 2.5 倍速播放，全片壓在兩分鐘以內（見下面的「收錄的章節」「節奏」「播放速度」和「片長上限」）。每一步的說明文字直接顯示在畫面右側，不需要另外開字幕。

| 輸出的檔案 | 內容 |
| --- | --- |
| `video/triki-walkthrough.mp4` | 影片本身，內含章節標記。 |
| `video/triki-walkthrough.chapters.txt` | 每一章的開始時間。 |
| `video/subtitles/triki-walkthrough.zh-TW.srt` | 字幕檔，內容和畫面上的說明文字相同，給需要另外上傳字幕的平台使用。 |

字幕檔放在子資料夾裡，是因為許多播放器會自動載入影片旁邊同名的字幕檔，畫面上就會出現兩份一樣的字。`video/` 不進版本控制，需要時重新錄製即可。

第一次使用前要先安裝 ffmpeg。它只在這台電腦上用來壓製影片，不會進到遊戲裡：

```bash
npm install --prefix .tools/ffmpeg ffmpeg-static
```

電腦上已經有 ffmpeg 的話，也可以用環境變數 `FFMPEG` 指定它的位置。另外需要本機已安裝 Google Chrome。

- **改內容**：每一章說什麼、點哪裡，都寫在 `tools/demo-video/story.mjs`。遊戲的介面或文字改過之後，影片也要跟著改這個檔案。
- **先彩排**：`npm run demo:video -- --rehearse` 不錄影，只用很快的速度把每一步走一遍，並把每一句說明當下的畫面存到 `.tools/work/demo-video/rehearsal/`。哪一步找不到按鈕、哪一句說明放不進字卡，都會在這時候報出來。彩排會把腳本的 14 章全部走一遍，包含目前沒放進影片的章節，那幾章如果壞了也會在這裡發現。
- **收錄的章節**：`story.mjs` 的 `NOT_IN_FILM` 列出目前不放進影片的章節：小遊戲、收藏圖鑑、晚上睡覺、離線與歡迎回來、設定與展示工具（`games`、`album`、`night`、`away`、`settings`）。畫面上的「共 9 章」、章節清單和片尾列出的功能，都跟著實際收錄的章節走。要把章節放回來，就從清單裡拿掉再整部重錄；只想臨時錄一支 14 章的完整版，用 `npm run demo:video -- --all --out=video/triki-walkthrough-all.mp4`。兩種版本共用同一批章節檔，錄過其中一種，要回到另一種就得整部重錄。
- **只重錄幾章**：`npm run demo:video -- --only=shop,bond` 只重錄指定的章節，再和其餘章節重新接起來；`--from=life` 則是從某一章錄到影片的最後一章。兩者都要先完整錄過一次。`--join` 不錄任何東西，只把已經錄好的章節重新接成影片和字幕檔。每個章節檔都記著它是為哪一種影片錄的（收錄哪些章、幾倍速），對不上的話 `--join` 會拒絕，並指出要重錄哪幾章。
- **節奏**：每一句說明停留多久、每一步之後停多久看結果，由 `--pace` 決定，數字越小越快：1 是最早那一版不趕的步調，0.5 是最短。操作介紹影片用 0.5（`story.mjs` 的 `PACE`），驗證影片用預設的 0.8。它只縮短「留給觀眾看」的停頓，遊戲本身的動畫和計時不變。開頭和結尾的字卡長度固定。要改節奏就整部重錄，各章用同一個數字。
- **播放速度**：`story.mjs` 的 `SPEED` 目前是 2.5。各章照實際速度錄下來，接成影片時再加快成 2.5 倍，所以影片裡遊戲的動畫、計時，以及每一句說明停留的時間，都只有錄的時候的四成。畫面右上角會一直標示「2.5 倍速播放」，免得觀眾以為遊戲本來就這麼快。開頭和結尾的字卡不加速；遊戲音效跟著加快但音高不變，背景音樂維持原本的速度。要錄實際速度、步調也不趕的版本：`npm run demo:video -- --speed=1 --pace=0.8`（要整部重錄，因為每一格畫面上都有倍速標示）。驗證影片一律是實際速度。
- **片長上限**：`story.mjs` 的 `MAX_SECONDS` 是 120，也就是整部影片要在兩分鐘以內。錄出來超過的話，`npm run demo:video` 會以錯誤結束，並算出至少要幾倍速才放得進去。現在是靠兩件事一起達成的：錄的時候把停頓縮到最短（`PACE` 0.5），接成影片時再加快到 2.5 倍（`SPEED`）。只靠加快的話要 3.4 倍左右，遊戲本身的動畫會快到看不清楚。之後前九章如果加了步驟，片長會變長，到時要把 `SPEED` 再調高一點，或讓章節少講一些。用 `--all`、`--speed` 或 `--pace` 另外錄的版本不受這個上限限制。
- **背景音樂**：接成影片時會自動墊上一段輕快的配樂，音量壓在遊戲音效之下。這段音樂是專案自己的：旋律寫在 `tools/demo-video/music.mjs`，聲音（烏克麗麗、木琴、鐵琴、貝斯和一點打擊樂）由同一個檔案用程式算出來，沒有用任何錄音或取樣，所以沒有授權問題；長度也會配合影片，在片尾收在最後一個和弦上。單獨試聽：`node tools/demo-video/music.mjs --seconds=90`，輸出在 `video/music-preview.wav`。
  - 想換成別的音樂：`npm run demo:video -- --join --music=音樂檔的路徑`，不必重錄，只會重新接一次；音樂比影片短會重複播放，並在頭尾淡入淡出。使用前請先確認那首音樂的授權。
  - 不要音樂：`--join --music=none`。
  - 音樂的音量是 `record.mjs` 開頭的 `MUSIC_LUFS`，遊戲音效的音量是 `SOUND_GAIN_DB`，改完同樣用 `--join` 重接。
- **字幕斷行**：需要兩行的說明文字，會自動在最接近中間的標點後面換行，字幕檔也在同一處換行；想自己決定斷在哪裡，就在文字裡寫 `\n`。
- 畫面版型在 `tools/demo-video/studio.html`，錄影流程在 `tools/demo-video/record.mjs`，其餘選項寫在該檔案開頭。

影片是實際操作遊戲錄下來的，沒有另外合成畫面，只在接成影片時加快了播放速度。不過為了不讓影片拖得太長，有幾處是事先安排好的（其中幾項屬於目前沒放進影片的章節）：

- 遊戲裡的時間用存檔中的時間位移來設定（上午十點開始、晚上十點前、隔天早上），所以不必真的等到晚上。
- 收到禮物、食物卡牙縫、咬冰塊、外出野餐這幾個事件，是用展示工具的「立刻觸發事件」在講到的時候觸發的。
- 刷牙那一章開始前，先把清潔值調低並加上牙菌斑。
- 每一章開始前會重新載入遊戲，這段時間畫面由章節卡片蓋住。
- 存檔的亂數種子是固定的，所以任務送的收藏品、離線時發生的事，每次錄出來都相同。小遊戲的題目則每一局都不同，腳本是讀出當局的答案來玩的。

## 驗證影片

每加一個新功能、每修一個 bug，都要錄一支短片來驗證，看過沒問題才算完成。短片和操作介紹影片用同一套工具錄，差別有兩個：它只拍這一次的改動；腳本裡寫了「檢查」。每一項檢查都是直接問遊戲當下的狀態，例如「買蘋果後金幣少了 5 枚」，不成立的話錄影就會失敗。

```bash
# 1. 從樣板複製一份腳本，改寫裡面的章節和檢查
cp tools/demo-video/verify/_template.mjs tools/demo-video/verify/2026-12-24-buy-food.mjs
# 2. 拿同一份腳本去跑「沒有這次改動」的程式：和這次改動有關的檢查應該要失敗
npm run demo:video -- --story=tools/demo-video/verify/2026-12-24-buy-food.mjs --at=HEAD
# 3. 先彩排，再正式錄
npm run demo:video -- --story=tools/demo-video/verify/2026-12-24-buy-food.mjs --rehearse
npm run demo:video -- --story=tools/demo-video/verify/2026-12-24-buy-food.mjs
# 4. 把影片抽成檢查圖，逐張看過
npm run demo:sheets -- video/verify/2026-12-24-buy-food.mp4
```

| 輸出的檔案 | 內容 |
| --- | --- |
| `video/verify/<腳本檔名>.mp4` | 驗證短片。 |
| `video/verify/<腳本檔名>.checks.txt` | 通過的檢查（連同量到的數字），以及影片拍的是哪一版程式：哪個 commit、有沒有尚未 commit 的修改。 |
| `video/verify/subtitles/<腳本檔名>.zh-TW.srt` | 字幕檔。 |

- **腳本**放在 `tools/demo-video/verify/`，一次改動一個檔案，檔名用「日期-改動內容」，和它驗證的改動一起進版本控制。腳本能用的步驟寫在 `.claude/skills/verify-with-video/references/writing-steps.md`；`2026-12-23-tap-across-panel-redraw.mjs` 是一份完整的修 bug 範例。
- **確認檢查真的會失敗**：`--at=<commit>` 會另外建置那個 commit 當時的遊戲，用彩排的速度把腳本走一遍，最後列出每一項檢查是通過還是失敗。改動還沒 commit 時用 `--at=HEAD`，已經 commit 了就用 `--at=<那個 commit>~1`。和這次改動有關的檢查在舊程式上都通過的話，表示這份腳本分不出改動前後的差別，驗證不了什麼。這個選項不會動到工作資料夾，也不會錄影。
- **檢查圖**：`npm run demo:sheets` 存到 `.tools/work/demo-video/sheets/`，並列出每張圖上是哪幾句說明。不指定影片時抽的是操作介紹影片。`--chapters=5,9` 只抽某幾章；`--strip=12.0,1.4` 把第 12 秒到第 13.4 秒之間的畫面連續抽 8 張，用來看一閃而過的東西；`--full` 抽整個畫面，而不是只有手機的部分。
- **操作介紹影片要跟著更新**：改動如果讓它說的或拍的內容不再正確，要改 `tools/demo-video/story.mjs` 並重錄受影響的章節。就算不必改，跑一次 `npm run demo:video -- --rehearse` 也能很快確認這次改動沒有弄壞其他操作。
- **不必錄的情況**：玩家看不到的改動，例如文件、測試、CI、錄影工具本身。
- 驗證影片不能取代測試。`npm run typecheck`、`npm test`、`npm run test:e2e` 照樣要過。
- 同一個資料夾一次只能有一個錄影在跑，第二個會直接停下來並說明原因。

用 Claude Code 開發時，以上流程寫成了專案內的 skill（`.claude/skills/verify-with-video/`），Claude 完成新功能或修正後會照著錄影片、看檢查圖，再回報影片驗證了什麼。

## 建置與部署

```bash
npm run build
```

把 `dist/` 整個資料夾放到任何靜態主機即可。所有資源路徑都是相對路徑，放在網域根目錄或子資料夾都能執行，這一點已用自動化測試驗證過。

注意事項：

- 遊戲必須透過 `http://` 或 `https://` 開啟。直接點兩下 `index.html` 用檔案方式開啟是不能玩的。
- 進度是依「網址的來源」（協定、網域、連接埠）儲存。換了網域，玩家原本的進度不會跟過去。
- 主機若能對 `.woff2`、`.svg`、`.js`、`.css` 設定快取與壓縮，載入會更快；不設定也能正常執行。

### 免費部署：Cloudflare Workers（靜態資源）

正式部署用 Cloudflare Workers 的「靜態資源」功能，這是 Cloudflare 目前建議新專案使用的方式（[說明](https://developers.cloudflare.com/workers/static-assets/)）。遊戲沒有後端，所以這個 Worker 只有靜態檔案、沒有程式。設定在專案根目錄的 `wrangler.jsonc`：

- Worker 名稱是 `triki-tooth-diary`，網址會是 `https://triki-tooth-diary.<帳號子網域>.workers.dev/`。要換名稱就改這個欄位。
- 上傳的資料夾是 `dist/`，所以部署前一定要先建置。
- 不存在的路徑回傳 404。遊戲只有一頁，不需要單頁應用的轉址。

免費方案的額度（2026-12 查證，以 [官方頁面](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations) 為準）：

- 靜態檔案的請求免費且不限次數。
- 每個版本最多 20,000 個檔案、單檔 25 MiB；這個遊戲約 91 個檔案、最大的檔案約 2 MB。

#### 快取

不另外設定。Cloudflare 對每個檔案預設回傳 `Cache-Control: public, max-age=0, must-revalidate` 與依內容計算的 `ETag`：瀏覽器每次開啟遊戲都會向主機確認，檔案沒變就只回一個很小的 304，不會重新下載。

沒有加長期快取，是因為 `dist/assets/` 裡同時有檔名含雜湊的程式檔與檔名固定的圖檔；圖檔若長期快取，更新後玩家會繼續看到舊圖。若之後要加，可以用 `public/_headers` 檔只針對程式檔設定（[說明](https://developers.cloudflare.com/workers/static-assets/headers/)）。

#### 使用前請注意

- **網址是公開的。** 知道網址的人都能看到遊戲與客戶素材。試玩階段只把網址給客戶；需要登入限制可另外用 Cloudflare Access（免費方案最多 50 人，要多設定一層）。
- **正式網域要一次決定好。** 進度依網址來源儲存，`*.workers.dev` 換成自訂網域後，玩家的舊進度不會跟過去。
- 免費方案的額度與商用條款可能變動，正式上線前請再到 Cloudflare 官方條款頁確認。商用條款在 2026-12 查證時沒有找到明文。
- 上線前先決定「設定面板裡的展示工具」與 `window.__triki` 除錯入口要不要保留（見前面兩節）。

也可以不用 Cloudflare：`dist/` 能放到任何靜態主機，前面「建置與部署」開頭的說明仍然適用。

### 自動測試與部署（CI/CD）

流程寫在 `.github/workflows/ci-cd.yml`，用 GitHub Actions 執行。公開儲存庫使用 GitHub 標準執行環境是免費的（[說明](https://docs.github.com/en/billing/concepts/product-billing/github-actions)）。

| 時機 | 做什麼 |
| --- | --- |
| 每次推送、每個 Pull Request | 單元測試 → 型別檢查與建置（只建置一次）→ 用 Cloudflare 的執行環境（`wrangler dev`）架起建置結果，同時跑八組瀏覽器測試（Chrome 四組、WebKit 四組，各負責四分之一的測試） |
| 推送到 `main`（或在 Actions 頁面手動執行） | 以上全部通過後，把**剛才測過的同一份建置結果**部署到 Cloudflare Workers |

- 任何一步失敗就不會部署，線上版本維持原樣。失敗時的截圖會存成 Actions 的附件，保留 7 天。
- 從別人 fork 送來的 Pull Request 只會跑測試，拿不到部署金鑰，也不會部署。
- 部署一次只跑一個，依推送順序進行。
- 失敗時，每一組的截圖與伺服器記錄分開存成附件（`test-results-chrome-1` 等）。
- **CI 上的瀏覽器測試很慢，這是已知的。** GitHub 的執行環境沒有顯示卡，遊戲的每個畫面都要用軟體繪製，而有些測試要把遊戲時鐘快轉一分鐘以上（例如等歡迎禮物的 75 秒）。實測有的單項要 5 分鐘以上，一組要 20 多分鐘。因此 CI 設定了 `E2E_TIMEOUT_MS=600000`（每項測試 10 分鐘），並把測試拆成每個瀏覽器四組；在本機有顯示卡，不設定時維持 60 秒。以後新增「快轉很久」的測試時要留意這一點。
- **測試開始後，遊戲時鐘是停住的，只有 `run()` 會讓它前進**（`tests/e2e/helpers.ts` 的 `boot()`）。Playwright 的假時鐘預設會跟著真實時間走，電腦一慢，「寵物吃東西 3.3 秒」「外出 14 秒」「2.6 秒內戳 6 下」這類測試就會失敗（2026-12-23 在 CI 上一再發生）。所以寫新測試時：操作之後如果畫面要靠遊戲的計時器才會變（面板收起、教學出現、按鈕重畫），先 `run()` 一小段再檢查；同時要等真實時間的步驟（例如領養後載入圖檔）用 `runUntil()`；重新載入頁面用 `reopen()`，不要直接 `page.reload()`。
- **CSS 動畫也是跟著真實時間走，不受假時鐘控制。** 慢的電腦上，固定等 300 毫秒不夠動畫跑完（翻牌翻到一半、面板還在滑進來）。`tests/e2e/helpers.ts` 的 `run()` 因此在等待之後，還會等所有有終點的動畫結束。

#### 第一次設定部署（只要做一次）

部署需要兩個 GitHub Secrets。還沒設定前，部署步驟會顯示警告「Not deployed」並略過，測試照常執行。

1. 取得 Cloudflare **帳號 ID**：登入 [Cloudflare 控制台](https://dash.cloudflare.com/)，在帳號首頁或 **Workers & Pages** 頁面可以看到 Account ID。
2. 建立 Cloudflare **API Token**：在控制台的 API Tokens 頁面選 **Create Token**，使用可編輯 Workers 的範本（目前名稱是「Edit Cloudflare Workers」），帳號只選這一個，建立後複製 Token。Token 只會顯示一次（[官方說明](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)）。
3. 到 GitHub 儲存庫的 **Settings → Secrets and variables → Actions**，按 **New repository secret** 新增兩個：
   - `CLOUDFLARE_API_TOKEN`：第 2 步的 Token
   - `CLOUDFLARE_ACCOUNT_ID`：第 1 步的帳號 ID
4. 到 **Actions** 頁面選「CI/CD」，按 **Run workflow** 手動執行一次，或推送任何修改到 `main`。完成後部署步驟的記錄裡會出現網址。

如果這個 Cloudflare 帳號從沒用過 Workers，先在控制台打開一次 **Workers & Pages**，設定好 `workers.dev` 子網域，否則第一次部署可能失敗。

**不要**再到 Cloudflare 控制台把儲存庫接上它自己的 Git 自動部署（Workers Builds）：那樣每次推送會部署兩次，而且它不會等測試通過。

Token 外洩或不再需要時，到 Cloudflare 撤銷它，再更新 GitHub 上的 Secret。

#### 上線前在本機用 Cloudflare 的執行環境測試

```bash
npm run build
npx wrangler dev --ip 127.0.0.1 --port 8787
# 另開一個終端機：
E2E_BASE_URL=http://127.0.0.1:8787/ npm run test:e2e
E2E_BASE_URL=http://127.0.0.1:8787/ npm run test:e2e:webkit
```

`npx wrangler deploy --dry-run` 可以檢查設定與要上傳的檔案，不會真的上傳。2026-12-23 用以上方式測過，Chrome 與 WebKit 各 30 項全部通過。CI 用的也是同一套做法。

> 控制台的按鈕名稱可能會隨 Cloudflare 改版而不同，找不到時以官方文件為準。

#### 從這台電腦手動部署（備用）

GitHub Actions 無法使用時才需要：

```bash
npx wrangler login     # 第一次：會開瀏覽器登入 Cloudflare
npm run deploy         # 建置後上傳 dist/（不會先跑瀏覽器測試）
```

## 存檔

- 存在瀏覽器的 `localStorage`，鍵名是 `triki.save.v1`。
- 只記錄遊戲進度與玩家替角色取的名字，不蒐集任何個人資料，也不會傳到任何伺服器。
- 讀到損壞的存檔時不會直接丟棄，會搬到 `triki.save.broken` 再開新局。
- 瀏覽器不允許寫入時（例如部分無痕模式），遊戲照常可玩，但關閉後進度不會保留。

## 瀏覽器支援與已知限制

已用自動化測試與截圖逐頁檢查過的環境：

- Google Chrome 159（macOS）
- WebKit 27.2（Playwright 提供的版本，與 Safari 同一個引擎）

尚未驗證：

- **iPhone、iPad、Android 的實機**。WebKit 測試能找出多數 Safari 特有的問題，但不能取代實機，觸控手感與效能尤其如此。
- **音效實際聽起來的效果**。測試只確認播放時不會出錯。
- Firefox，以及舊版的瀏覽器。依建置結果用到的語法與樣式功能推算，需要大約 2022 年以後的瀏覽器（Safari 15、Chrome 104 以上）；這是推算，沒有在舊版上實測。

已知限制：

- 進度只存在單一裝置的單一瀏覽器，不能跨裝置。玩家清除瀏覽資料，進度就會消失。
- Safari 對一段時間沒有再造訪的網站，會自動清除它存在本機的資料（WebKit 公告的規則是連續七天使用 Safari 卻沒有與該網站互動）。久久才玩一次的玩家在 iPhone、iPad 上可能會遺失進度；把網頁加到主畫面的話不受這項規則影響。這一點未實測，若客戶在意，需要另外評估帳號或雲端存檔，那已超出目前的範圍。
- 瀏覽器規定要等玩家第一次觸碰畫面後才能發出聲音。iPhone 切到靜音模式時，網頁音效不會出聲。
- 畫面是直式設計。橫放或在電腦上，遊戲會置中顯示，兩側留白。

開發伺服器在 Safari／WebKit 的主控台會出現一則「字型已預先載入但未使用」的警告。這只發生在開發伺服器，正式建置沒有這個現象，可以忽略。

## MVP 的預設決定與待確認事項

客戶的企劃書是願望清單，不等於合約範圍。下列項目是開發端為了先完成可玩版本，採用最簡單、最穩定的做法所做的決定。**標示「待確認」的項目需要客戶回覆。**

| 項目 | 目前的做法 | 狀態 |
| --- | --- | --- |
| 可領養的角色 | 從客戶角色板選三位，名稱（圓圓牙、笑笑牙、亮亮牙）、個性與介紹文字是暫擬的 | 待確認 |
| 衛教小知識 | 12 則一般常見的口腔保健原則，由開發端撰寫，尚未經牙醫師或衛教人員審閱 | 待專業審閱 |
| 每週任務「完成健康檢查」的獎勵 | 企劃書寫的是家具；小屋目前是單張合併圖，無法更換家具，先改為金幣 60 加一枚健檢徽章 | 待確認 |
| 食物與收藏物品的圖示 | 暫用表情符號 | 待提供正式圖 |
| 表情、牙菌斑、牙刷、金幣、介面圖示 | 開發端依客戶風格繪製的暫用圖 | 待提供正式圖 |
| 音效 | 以程式合成的簡單提示音，沒有背景音樂 | 待確認是否需要正式音效 |
| 「活力」屬性 | 不做。企劃書中寫「活力提升或下降」的事件只保留心情的變化 | 預設決定 |
| 牙醫診所與健康檢查 | 合併成一個「診所」 | 預設決定 |
| 牙線 | 點一下完成，沒有小遊戲 | 預設決定 |
| 「閱讀新聞」任務 | 以每天一則「牙齒小報」實作 | 預設決定 |
| 等級 | 由經驗值決定，升級送金幣 | 預設決定 |
| 商店 | 買了就餵，沒有背包 | 預設決定 |
| 家具與小屋佈置 | 不做 | 預設決定 |
| 刷牙獎勵 | 每天前三次有獎勵，之後仍會變乾淨但不給金幣與經驗 | 預設決定 |
| 睡覺時 | 不能餵食；點他可以叫醒三分鐘 | 預設決定 |
| 歡迎禮物 | 領養後約 70 秒收到一份禮物，讓第一次玩就有事件可看 | 預設決定 |
| 找碴小遊戲的題目 | 每一局用客戶的角色圖隨機產生，固定五個不同處 | 預設決定 |
| 離線時的數值 | 最多只計算 24 小時的下降，而且不會低於保底值，避免小朋友幾天沒玩就看到角色很慘 | 預設決定 |
| 存檔 | 只存在本機，沒有帳號與後端 | 預設決定 |
| 展示工具 | 放在設定面板裡 | 上線前決定去留 |

## 素材與授權

| 項目 | 來源 | 授權 | 備註 |
| --- | --- | --- | --- |
| 角色、特效、Logo、小屋（`public/assets/client/`）、分頁小圖示（`public/favicon.svg`），以及拍到這些圖的 `docs/` 截圖與影片 | 客戶提供 | 客戶所有，保留所有權利 | 隨公開儲存庫可被看見，但不得另作他用 |
| 暫用圖（`public/assets/temp/`）、介面圖示（`src/ui/icons.ts`） | 開發端為本專案製作 | 隨專案交付 | 預期由正式素材取代 |
| 食物與物品圖示 | 各裝置系統內建的表情符號字型 | 由各系統提供，檔案不在專案內 | 暫用 |
| 字型 jf open 粉圓（Huninn）v1.003 | justfont，<https://github.com/justfont/Huninn> | SIL Open Font License 1.1 | 授權全文在 `public/fonts/OFL.txt`；專案內是取子集後的修改版 |
| 音效 | 執行時以 Web Audio 合成 | 無第三方素材 | |
| 影片的背景音樂 | 開發端為本專案寫的旋律，由 `tools/demo-video/music.mjs` 以程式合成 | 隨專案交付，無第三方素材 | 只用在操作介紹影片與驗證影片，不在遊戲裡；可用 `--music` 換成別的音樂 |
| Phaser 4.3.0 | <https://phaser.io> | MIT | 遊戲引擎，會包進建置結果 |
| Vite 8.4.5、Vitest 5.1.2 | <https://vite.dev>、<https://vitest.dev> | MIT | 只在開發時使用 |
| TypeScript 7.1.2、Playwright 1.66.1 | <https://www.typescriptlang.org>、<https://playwright.dev> | Apache-2.0 | 只在開發時使用 |

專案沒有使用任何付費服務、付費素材或需要金鑰的外部服務，也沒有使用其他遊戲的角色、美術、文字或程式碼。
