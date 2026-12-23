# 嘎抓！ / Ga-zua

第一人稱 3D 蟑螂惡作劇遊戲，使用 Three.js。玩家可以爬行、飛行、嚇人，觀察 NPC 的連鎖反應。

## 執行

不需要安裝 npm 相依套件；請從專案根目錄啟動靜態 HTTP server：

```bash
python3 -m http.server 8000 --directory dist
```

瀏覽 http://localhost:8000 。

- 電腦：WASD 移動、滑鼠視角、Space 按住振翅，放開滑翔、V 切換俯視。
- 手機：左側搖桿移動、右側拖曳控制視角與飛行。

## 測試

```bash
for f in tests/*.test.mjs; do node "$f" || exit; done
```

## 原始碼結構

- `dist/game.js`：主流程及渲染。
- `dist/hexapod-gait.js`、`dist/roach-legs.js`：六足程序化步態與固定腿長 IK。
- `dist/head-performance.js`：第一人稱頭部與觸鬚的疊加動態。
- `dist/npc-ai.js`、`dist/npc-navigation.js`：NPC 行為與尋路。
- `dist/air-flight.js`、`dist/input.js`：飛行與操作。
- `dist/assets/credits.txt`：第三方素材、授權與研究來源。

## 版本與素材授權

本專案保留 47 個原始開發版本的歷史順序。匯出時已移除網站部署識別資料並重新計算歷史 commit 的 SHA。

專案持有人已確認取得兩張火災結局梗圖的使用授權，並授權將它們收錄於本專案。v47 的「燒毀！」結局及收藏回顧使用 `dist/assets/fire-ending-photo.png`。舊版圖片 `dist/assets/fire-ending.jpg` 僅供存檔。

第三方素材各自適用原有授權，來源詳見 [素材清單](dist/assets/credits.txt)。遊戲原始碼尚未指定開源授權。收錄於此不代表授予任意使用或再散布的權利。
