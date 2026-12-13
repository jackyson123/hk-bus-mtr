# hk-bus-mtr — 香港巴士到站 + 港鐵／輕鐵班次

加強版實時公共交通 App，支援：

- **九巴 (KMB)** 實時到站
- **城巴 (CTB)** 實時到站
- **綠色專線小巴 (GMB)** 實時到站
- **港鐵 (MTR)** 各線實時班次
- **輕鐵 (Light Rail)** 11 條路線實時班次
- **「去邊度」目的地路線規劃**：搜目的地、揀最近巴士站，由 GPS 起點計直達／轉車／港鐵組合
- **地圖顯示**（桌面完整、手機可收起）
- 定位附近巴士站／最近港鐵站
- 繁中 / 英文切換
- 完全靜態前端，可直接部署到 **Vercel** / **GitHub Pages**

交通數據來自香港政府開放數據（data.gov.hk），地點搜尋用 OpenStreetMap（Nominatim／Photon），全部無需 API Key。

## 功能一覽

| 功能 | 說明 |
|------|------|
| 去邊度 | 輸入目的地揀最近巴士站，用 GPS／自訂起點計直達巴士、一次轉車、港鐵／港鐵+巴士路線，連實時到站 |
| 附近站點 | 用瀏覽器定位找 800m 內九巴站 |
| 地圖 | Leaflet + OpenStreetMap，手機可隱藏 |
| 真實路線軌跡 | 巴士／小巴貼住馬路、港鐵貼住路軌（連過海隧道）畫線；缺資料時自動降級做站點連線 |
| 到站時間 | 自動每 30 秒更新（輕鐵每 20 秒） |
| 車費 | 巴士路線站列表每站旁顯示分段收費（由此站上車，成人，運輸署開放數據整理，手機／桌面都顯示）；全程車費另有標示；小巴顯示全程車費（冇分段數據） |
| 港鐵 | 10 條主要路線 + 常用車站；入分頁自動定位去最近港鐵站顯示班次，定位失敗保持原有選擇（由收藏跳入唔會覆蓋） |
| 輕鐵 | 11 條路線（505、507、610、614、614P、615、615P、705、706、751、761P），按月台分組顯示班次；路線地圖 + 收藏車站 |
| 小巴 | 綠色專線小巴，港島／九龍／新界路線搜尋，全線各站實時到站 + 全程車費 |
| 城巴 | 支援手動輸入 Stop ID + 路線查詢 |
| 響應式 | 手機 / 平板 / 桌面都好用 |

路線軌跡資料存喺 `public/route-shapes/`，來源同重新產生方法見 [`scripts/route-shapes/README.md`](scripts/route-shapes/README.md)。

## 「去邊度」目的地路線規劃

輸入想去嘅地方，App 會幫你計點搭車：

1. **搜目的地**：輸入地名／地址（例如「香港科學館」「沙田新城市廣場」），用 OpenStreetMap 地理編碼（Nominatim，失敗時自動改用 Photon）搵座標，限定香港範圍；結果附地區／行政區俾你分辨同名地方，知名地標簡稱（科學館、太空館等）會優先出全名嗰個，校園內建築會標明校名（例如馬料水「科學館」顯示為「中文大學科學館」）。
2. **揀最近站**：列出目的地最近嘅巴士站（步行直線距離 + 約幾多分鐘），揀一個做落車站；附近冇站會逐步擴大搜尋範圍。
3. **起點**：預設用 GPS 定位（顯示最近巴士站），亦可輸入起點地方名，定位失敗時做後備。
4. **計路線**：同時計巴士直達、一次轉車（同站或步行轉乘）、港鐵、港鐵+巴士接駁組合，按總時間排序（直達有少少優先）；每段顯示路線號／方向、上落站、坐幾多站、預計分鐘同巴士車費（成人分段收費），行程頂部另有巴士車費總和；步行段顯示距離。
5. **實時到站**：第一程巴士接九巴實時 ETA、港鐵接實時班次，查唔到就唔顯示，唔影響路線本身。

限制：

- 規劃以**九巴網絡 + 港鐵**為主：城巴冇全量站序 API、小巴未納入轉車計算（聯營線九巴嗰邊已有站序，照樣計到）
- 步行距離係**直線距離**，唔係真實行人路徑
- 時間係估算：巴士按站數同站間距離、港鐵按站數加轉線時間，唔包塞車同班次疏密；通宵 N 線只會喺凌晨時段出現
- 港鐵站表係常用站子集，部分中途站未收錄，路徑站數可能略少計
- 車費係成人分段收費（運輸署開放數據整理嘅 `public/route-section-fares.json`），唔包轉乘優惠／港鐵車費；冇數據嘅路線唔顯示，唔會估

## 技術棧

- Vite + React 18 + TypeScript
- Tailwind CSS
- React-Leaflet（地圖）
- 官方 Open Data API

## 本地開發

```bash
# 安裝依賴
npm install

# 啟動開發伺服器
npm run dev

# 建置正式版
npm run build
```

開啟 http://localhost:5173

## 部署到 Vercel

1. 把這個 repo push 去 GitHub
2. 到 [vercel.com](https://vercel.com) → New Project → Import 你的 repo
3. Framework Preset 選 **Vite**
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. Deploy！

或用 Vercel CLI：

```bash
npm i -g vercel
vercel
```

## 部署到 GitHub Pages

```bash
# vite.config.ts 加 base: '/你的repo名/'
npm run build
# 把 dist 內容 push 到 gh-pages branch
```

## API 說明

### 九巴
- Base: `https://data.etabus.gov.hk/v1/transport/kmb`
- `/route/`、`/stop`、`/stop-eta/{stop_id}` 等

### 城巴
- Base: `https://rt.data.gov.hk/v2/transport/citybus`
- `/route/CTB`、`/eta/CTB/{stop}/{route}` 等

### 綠色專線小巴
- Base: `https://data.etagmb.gov.hk`
- `/route/{region}`（HKI / KLN / NT 路線清單）、`/route/{region}/{route_code}`、`/route-stop/{route_id}/{route_seq}`、`/eta/route-stop/{route_id}/{route_seq}/{stop_seq}`

### 港鐵
- `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=TWL&sta=TST&lang=TC`

### 輕鐵
- `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=570&with_special=1`
- 按車站 ID 查詢，回傳各月台班次（路線、目的地、到站分鐘、卡數）；車站資料嚟自港鐵開放數據 `light_rail_routes_and_stops.csv`

### 地點搜尋（「去邊度」）
- Nominatim：`https://nominatim.openstreetmap.org/search`（viewbox 限定香港、繁中結果優先）
- Photon 後備：`https://photon.komoot.io/api/`（同樣係 OpenStreetMap 數據）
- 地點數據 © OpenStreetMap contributors

## 注意

- 定位需要 HTTPS（Vercel 預設有）
- 部分 API 有 CORS，現代瀏覽器直接 fetch 通常 OK
- 本專案僅供學習與個人使用，與任何營辦商無關

## License

MIT
