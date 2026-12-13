import type { BusStop } from '../types'
import { fetchJson, getKmbRoutes, haversine, loadSectionFares } from './api'
import { MTR_LINES, MTR_STATIONS, STATION_COORDS, STATION_NAME_MAP } from './mtrData'

/**
 * 「去邊度」目的地路線規劃
 *
 * 數據來源（全部免費開放數據，唔使 API key）：
 * - 地理編碼：Nominatim (OpenStreetMap)，viewbox 限定香港範圍
 * - 巴士網絡：九巴開放數據全量 route-stop（一次過下載 ~3MB，懶載入 + 記憶體快取）
 *   城巴冇全量站序 API，所以規劃以九巴網絡為主（聯營線九巴嗰邊已有站序）。
 * - 港鐵：現有 mtrData 站線表 + 座標，BFS 計最少站數路徑
 *
 * 限制：步行距離係直線距離（唔係真實行人路徑）；巴士車程時間係按站數估算。
 */

const KMB_BASE = 'https://data.etabus.gov.hk/v1/transport/kmb'
const WALK_M_PER_MIN = 80 // 約 4.8 km/h
const BUS_MIN_PER_STOP = 2.2
const MTR_MIN_PER_STOP = 2.5
const MTR_INTERCHANGE_MIN = 4
const AVG_WAIT_MIN = 5
/** 轉車點容許比起點離目的地遠嘅上限（米）：超過即係第一程反方向走，唔出呢啲組合 */
const MAX_BACKTRACK_M = 200

/** 由 fromDist 去到 toDist 算唔算朝目標走（起點本身已好近目標時唔套用） */
const progressOk = (fromDist: number, toDist: number) =>
  fromDist < 1000 || toDist <= fromDist + MAX_BACKTRACK_M

/** 通宵 N 線只喺凌晨行（約 00:30–05:30），日間唔好建議用家等 N 線 */
const isNightRoute = (route: string) => /^N\d/.test(route)
const nightServiceNow = () => {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Hong_Kong' }).format(new Date())
  )
  return hour < 6
}
const routeUsableNow = (route: string) => !isNightRoute(route) || nightServiceNow()

export interface GeoPlace {
  /** 主名稱，例如「香港科學館」「上環」 */
  name: string
  /** 區分資訊，例如「尖沙咀東 · 油尖旺區 · 九龍」 */
  detail?: string
  lat: number
  lng: number
}

/**
 * 知名地標別名：用家打簡稱多數指呢啲地方。
 * 例如「科學館」淨搜只會出中文大學馬料水嗰座，要加搜「香港科學館」
 * （尖沙咀）並排頭位；原搜尋結果保留喺後面俾用家揀。
 */
const LANDMARK_ALIASES: Record<string, string> = {
  科學館: '香港科學館',
  太空館: '香港太空館',
  歷史博物館: '香港歷史博物館',
  藝術館: '香港藝術館',
  文化中心: '香港文化中心',
}

interface GeoCandidate extends GeoPlace {
  score: number
}

/** 唔適合做目的地嘅結果類型（例如大埔有個海灣都叫「上環」） */
const GEO_EXCLUDED_TYPES = new Set(['bay', 'water', 'strait', 'coastline'])

const GEO_TYPE_BONUS: Record<string, number> = {
  museum: 25,
  attraction: 25,
  theme_park: 25,
  zoo: 20,
  aquarium: 20,
  station: 18,
  town: 16,
  city: 16,
  suburb: 15,
  neighbourhood: 12,
  quarter: 12,
  mall: 15,
  department_store: 12,
  university: 8,
  school: 6,
  hospital: 8,
  aerodrome: 18,
  bus_stop: -30,
  tram_stop: -30,
  stop: -25,
}

const normalizePlaceName = (s: string) => s.replace(/[\s,，·・]/g, '').toLowerCase()

/**
 * 大學校園範圍（中心座標 + 半徑，米）：校園入面嘅建築物名稱往往好籠統
 * （例如馬料水「科學館」係中文大學嘅，唔係尖沙咀香港科學館，亦唔係科學園），
 * 地址又未必有校名，所以按座標判斷，加校名做前綴俾用家分辨。
 * 半徑取保守值，只套用喺建築物類結果，車站／地區／街道唔加。
 */
const UNIVERSITY_CAMPUSES: { short: string; aliases: string[]; lat: number; lng: number; radius: number }[] = [
  { short: '中文大學', aliases: ['香港中文大學', '中文大學'], lat: 22.4196, lng: 114.2068, radius: 850 },
  { short: '香港大學', aliases: ['香港大學', '港大'], lat: 22.2839, lng: 114.1378, radius: 650 },
  { short: '科大', aliases: ['香港科技大學', '科技大學', '科大'], lat: 22.3364, lng: 114.2655, radius: 750 },
  { short: '理大', aliases: ['香港理工大學', '理工大學', '理大'], lat: 22.3043, lng: 114.1798, radius: 450 },
  { short: '城大', aliases: ['香港城市大學', '城市大學', '城大'], lat: 22.3369, lng: 114.1727, radius: 450 },
  { short: '浸大', aliases: ['香港浸會大學', '浸會大學', '浸大'], lat: 22.3383, lng: 114.1819, radius: 450 },
  { short: '嶺南大學', aliases: ['嶺南大學'], lat: 22.4119, lng: 113.9819, radius: 500 },
  { short: '教大', aliases: ['香港教育大學', '教育大學', '教大'], lat: 22.4725, lng: 114.1938, radius: 600 },
  { short: '都大', aliases: ['香港都會大學', '都會大學', '都大'], lat: 22.3165, lng: 114.1809, radius: 400 },
  { short: '樹仁大學', aliases: ['香港樹仁大學', '樹仁大學'], lat: 22.2868, lng: 114.1968, radius: 400 },
  { short: '恒生大學', aliases: ['香港恒生大學', '恒生大學'], lat: 22.3816, lng: 114.2099, radius: 450 },
]

/** 只有建築物／機構類結果先加校名前綴，車站、地區、街道、商場唔加 */
const CAMPUS_PREFIX_TYPES = new Set([
  'university',
  'college',
  'school',
  'library',
  'building',
  'yes',
  'civic',
  'dormitory',
  'public_building',
  'hospital',
  'research_institute',
  'laboratory',
])

/** 全名轉常用簡稱（同校園表一致），例如香港中文大學 → 中文大學 */
const INSTITUTION_SHORT: Record<string, string> = {
  香港中文大學: '中文大學',
  香港科技大學: '科大',
  香港理工大學: '理大',
  香港城市大學: '城大',
  香港浸會大學: '浸大',
  香港教育大學: '教大',
  香港都會大學: '都大',
  香港樹仁大學: '樹仁大學',
  香港恒生大學: '恒生大學',
}

/**
 * 幫校園內／地址含機構名嘅結果主名加校名前綴，
 * 例如「科學館」（馬料水）→「中文大學科學館」、「大學圖書館」→「中文大學圖書館」。
 * 名入面已經有校名就唔重複加。
 */
function withInstitutionPrefix(
  primary: string,
  lat: number,
  lng: number,
  type: string,
  institutionHint?: string
): string {
  if (!CAMPUS_PREFIX_TYPES.has(type)) return primary
  let prefix = ''
  const hint = institutionHint?.trim()
  if (hint && hint !== primary && /(大學|學院)/.test(hint)) {
    prefix = INSTITUTION_SHORT[hint] || hint
  } else {
    const campus = UNIVERSITY_CAMPUSES.find((c) => haversine(lat, lng, c.lat, c.lng) <= c.radius)
    if (campus) prefix = campus.short
  }
  if (!prefix) return primary
  const aliases = UNIVERSITY_CAMPUSES.find((c) => c.short === prefix)?.aliases || [prefix]
  if (aliases.some((a) => primary.includes(a))) return primary
  // 「大學圖書館」加「中文大學」唔好變「中文大學大學圖書館」
  const rest = primary.startsWith('大學') && prefix.endsWith('大學') ? primary.slice(2) : primary
  return `${prefix}${rest}`
}

/** Photon 名稱係中英並列（「上環 Sheung Wan」），中文名只取中文部分 */
const cleanBilingual = (s?: string): string => {
  if (!s) return ''
  const m = s.match(/^[\u3400-\u9fff\uf900-\ufaff0-9（）()\-]+/)
  return m ? m[0] : s
}

function scoreCandidate(
  primary: string,
  query: string,
  type: string,
  importance: number,
  aliasBoost: boolean
): number {
  let score = importance * 60 + (GEO_TYPE_BONUS[type] ?? 0)
  const p = normalizePlaceName(primary)
  const q = normalizePlaceName(query)
  if (p === q) score += aliasBoost ? 70 : 40
  else if (p.startsWith(q)) score += 15
  else if (p.includes(q)) score += 8
  if (aliasBoost) score += 20
  return score
}

/** 去重：同名又喺 800 米內視為同一地點（地區／車站／巴士站重複），保留高分嗰個並合併區分資訊 */
function rankGeoCandidates(candidates: GeoCandidate[]): GeoPlace[] {
  const sorted = [...candidates].sort((a, b) => b.score - a.score)
  const kept: GeoCandidate[] = []
  for (const c of sorted) {
    const dup = kept.find((k) => {
      const a = normalizePlaceName(k.name)
      const b = normalizePlaceName(c.name)
      const dist = haversine(k.lat, k.lng, c.lat, c.lng)
      // 同名 800 米內、或一名係另一名開頭又喺 300 米內（科學館／科學館東座、上環／上環市政大廈）
      return (a === b && dist <= 800) || ((a.startsWith(b) || b.startsWith(a)) && dist <= 300)
    })
    if (dup) {
      // 只合併行政區／區域資訊，唔好將唔同小區名溝埋一齊
      const parts = new Set((dup.detail || '').split(' · ').filter(Boolean))
      for (const part of (c.detail || '').split(' · ').filter(Boolean)) {
        if (part.endsWith('區') || ['香港島', '九龍', '新界'].includes(part)) parts.add(part)
      }
      dup.detail = [...parts].join(' · ') || undefined
      continue
    }
    kept.push({ ...c })
    if (kept.length >= 6) break
  }
  return kept.map(({ name, detail, lat, lng }) => ({ name, detail, lat, lng }))
}

/** 由 Nominatim address 組區分資訊：地區 · 行政區 · 區域（唔要「香港, 中国」尾巴） */
function nominatimDetail(d: any, primary: string): string | undefined {
  const addr = d.address || {}
  const displayParts = String(d.display_name || '')
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean)
  const districtRaw =
    displayParts.find((p: string) => p.endsWith('區')) ||
    [addr.borough, addr.suburb, addr.county].find((p?: string) => p?.endsWith('區'))
  // OSM 入面中西區有時寫舊名「中區」
  const district = districtRaw === '中區' ? '中西區' : districtRaw
  const region = displayParts.find((p: string) => ['香港島', '九龍', '新界'].includes(p))
  const area = [addr.quarter, addr.suburb, addr.neighbourhood, addr.town, addr.village].find(
    (p?: string) => p && p !== primary && !p.endsWith('區') && p !== '香港'
  )
  const parts: string[] = []
  for (const p of [area, district, region]) {
    if (p && p !== primary && !parts.includes(p)) parts.push(p)
  }
  // 地標類加埋街道，方便分辨（例如香港科學館 · 加連威老道）
  if (addr.road && ['museum', 'attraction', 'arts_centre'].includes(d.type)) {
    if (!parts.includes(addr.road)) parts.push(addr.road)
  }
  return parts.join(' · ') || undefined
}

async function geocodeNominatim(query: string, aliasBoost: boolean): Promise<GeoCandidate[]> {
  const params = new URLSearchParams({
    q: `${query}, 香港`,
    format: 'jsonv2',
    limit: '10',
    dedupe: '1',
    addressdetails: '1',
    viewbox: '113.83,22.56,114.45,22.15', // 香港範圍 (left,top,right,bottom)
    bounded: '1',
    'accept-language': 'zh-HK,zh-TW,zh,en',
  })
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`)
  const data = (await res.json()) as any[]
  const candidates: GeoCandidate[] = []
  for (const d of data || []) {
    const lat = parseFloat(d.lat)
    const lng = parseFloat(d.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    if (GEO_EXCLUDED_TYPES.has(d.type)) continue
    if (d.type === 'administrative' && !query.endsWith('區')) continue
    const primary = String(d.display_name || query).split(',')[0].trim() || query
    // 別名搜尋只收全名啱啱好嗰個地標，唔好出埋工場貨倉之類
    if (aliasBoost && normalizePlaceName(primary) !== normalizePlaceName(query)) continue
    // 地址含大學／學院名就用嚟做前綴（例如「圖書館, 香港中文大學, …」）
    const addr = d.address || {}
    const institutionHint =
      [addr.university, addr.college, addr.school].find((p?: string) => p && p !== primary) ||
      String(d.display_name || '')
        .split(',')
        .map((s: string) => s.trim())
        .slice(1)
        .find((p: string) => /(大學|學院)$/.test(p) && p !== primary && p.length <= 12)
    candidates.push({
      name: withInstitutionPrefix(primary, lat, lng, d.type || '', institutionHint),
      detail: nominatimDetail(d, primary),
      lat,
      lng,
      score: scoreCandidate(primary, query, d.type || '', Number(d.importance) || 0, aliasBoost),
    })
  }
  return candidates
}

/** Photon (Komoot) 後備地理編碼，同樣係 OpenStreetMap 數據、免費唔使 key */
async function geocodePhoton(query: string, aliasBoost: boolean): Promise<GeoCandidate[]> {
  const params = new URLSearchParams({
    q: query,
    limit: '10',
    bbox: '113.83,22.15,114.45,22.56',
  })
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`Photon HTTP ${res.status}`)
  const data = (await res.json()) as any
  const candidates: GeoCandidate[] = []
  ;(data?.features || []).forEach((f: any, i: number) => {
    const [lng, lat] = f.geometry?.coordinates || []
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
    const p = f.properties || {}
    const type = p.osm_value || p.type || ''
    if (GEO_EXCLUDED_TYPES.has(type)) return
    if ((type === 'administrative' || p.osm_key === 'boundary') && !query.endsWith('區')) return
    if (p.type === 'street' && !/[路街道徑]/.test(query)) return
    const primary = cleanBilingual(p.name) || query
    if (aliasBoost && normalizePlaceName(primary) !== normalizePlaceName(query)) return
    const districtRaw = cleanBilingual(p.district)
    const district = districtRaw === '中區' ? '中西區' : districtRaw
    const locality = cleanBilingual(p.locality)
    const detailParts: string[] = []
    for (const part of [locality, district]) {
      if (part && part !== primary && !detailParts.includes(part)) detailParts.push(part)
    }
    const street = cleanBilingual(p.street)
    if (street && ['museum', 'attraction', 'arts_centre'].includes(type) && !detailParts.includes(street)) {
      detailParts.push(street)
    }
    // Photon 冇 importance，用結果次序做弱排序
    const score = scoreCandidate(primary, query, type, 0, aliasBoost) + Math.max(0, 10 - i)
    // Photon 冇機構欄，靠校園座標加前綴（例如馬料水科學館 → 中文大學科學館）
    const name = withInstitutionPrefix(primary, lat, lng, type)
    candidates.push({ name, detail: detailParts.join(' · ') || undefined, lat, lng, score })
  })
  return candidates
}

/**
 * 地理編碼：限定香港範圍、繁中結果優先。
 * 知名地標簡稱會加搜全名並排頭位；結果去重、過濾海灣等怪結果，
 * 並附地區／行政區俾用家分辨。
 */
export async function geocodePlace(query: string): Promise<GeoPlace[]> {
  const q = query.trim()
  if (!q) return []
  const alias = LANDMARK_ALIASES[q.replace(/\s/g, '')]
  const searches = alias
    ? [
        { query: alias, aliasBoost: true },
        { query: q, aliasBoost: false },
      ]
    : [{ query: q, aliasBoost: false }]
  for (const engine of [geocodeNominatim, geocodePhoton]) {
    const candidates: GeoCandidate[] = []
    for (const s of searches) {
      try {
        candidates.push(...(await engine(s.query, s.aliasBoost)))
      } catch {
        // 單一搜尋失敗唔好拖垮成個查詢；Nominatim 有時會擋請求（403），跌落 Photon
      }
    }
    if (candidates.length) return rankGeoCandidates(candidates)
  }
  return []
}

export interface NearStop extends BusStop {
  distance: number // 米（直線）
  walkMin: number
}

export function nearestStops(
  stops: BusStop[],
  lat: number,
  lng: number,
  count = 5,
  maxMeters = 2000,
  dedupeNames = false
): NearStop[] {
  const sorted = stops
    .map((s) => {
      const distance = haversine(lat, lng, s.lat, s.lng)
      return { ...s, distance, walkMin: Math.max(1, Math.round(distance / WALK_M_PER_MIN)) }
    })
    .filter((s) => s.distance <= maxMeters)
    .sort((a, b) => a.distance - b.distance)
  // 同名站（總站多個月台／對面站）只保留最近一個，俾用家揀嘅係唔同位置
  if (!dedupeNames) return sorted.slice(0, count)
  const seenNames = new Set<string>()
  const deduped: NearStop[] = []
  for (const s of sorted) {
    if (seenNames.has(s.name_tc)) continue
    seenNames.add(s.name_tc)
    deduped.push(s)
    if (deduped.length >= count) break
  }
  return deduped
}

export interface NearestStopsResult {
  stops: NearStop[]
  /** 實際用嘅搜尋半徑（米） */
  radius: number
  /** 全域最近站（就算超出 5 公里都俾返，方便顯示距離） */
  nearest: NearStop | null
}

/**
 * 最近站搜尋：半徑逐步擴大（800 米 → 5 公里），
 * 直到搵夠 count 個唔同名站為止，唔好硬性 2 公里就話冇站。
 */
export function nearestStopsExpanding(
  stops: BusStop[],
  lat: number,
  lng: number,
  count = 5
): NearestStopsResult {
  const radii = [800, 1500, 2000, 3500, 5000]
  let result: NearStop[] = []
  let radius = radii[radii.length - 1]
  for (const r of radii) {
    radius = r
    result = nearestStops(stops, lat, lng, count, r, true)
    if (result.length >= count) break
  }
  const nearest = result[0] || nearestStops(stops, lat, lng, 1, Infinity, true)[0] || null
  return { stops: result, radius, nearest }
}

// ---------- 九巴網絡索引 ----------
interface RouteKey {
  route: string
  bound: string // O / I
  serviceType: string
  dest_tc: string
  dest_en: string
}

interface Network {
  /** routeKeyId -> 有序 stop id 陣列 */
  routeStops: Map<string, string[]>
  routeInfo: Map<string, RouteKey>
  /** stopId -> 經過嘅 routeKeyId + seq index */
  stopRoutes: Map<string, { key: string; idx: number }[]>
  /** 分段收費（TD 開放數據整理）：key 同 routeStops，值按上車站 index */
  sectionFares: Record<string, number[]>
}

let networkCache: Network | null = null
let networkPromise: Promise<Network> | null = null

const keyId = (r: RouteKey) => `${r.route}|${r.bound}|${r.serviceType}`

export async function loadKmbNetwork(): Promise<Network> {
  if (networkCache) return networkCache
  if (networkPromise) return networkPromise
  networkPromise = (async () => {
    const [routeStopData, routes, sectionFares] = await Promise.all([
      fetchJson<{ data: any[] }>(`${KMB_BASE}/route-stop/`),
      getKmbRoutes().catch(() => []),
      loadSectionFares().catch(() => ({} as Record<string, number[]>)),
    ])
    const destMap = new Map<string, { dest_tc: string; dest_en: string }>()
    for (const r of routes) {
      destMap.set(`${r.route}|${r.bound}|${r.service_type}`, {
        dest_tc: r.dest_tc,
        dest_en: r.dest_en,
      })
    }
    const grouped = new Map<string, { seq: number; stop: string }[]>()
    const routeInfo = new Map<string, RouteKey>()
    for (const row of routeStopData.data || []) {
      const info: RouteKey = {
        route: row.route,
        bound: row.bound,
        serviceType: String(row.service_type ?? '1'),
        dest_tc: '',
        dest_en: '',
      }
      const id = keyId(info)
      if (!routeInfo.has(id)) {
        const dest = destMap.get(id)
        info.dest_tc = dest?.dest_tc || ''
        info.dest_en = dest?.dest_en || ''
        routeInfo.set(id, info)
      }
      if (!grouped.has(id)) grouped.set(id, [])
      grouped.get(id)!.push({ seq: Number(row.seq) || 0, stop: row.stop })
    }
    const routeStops = new Map<string, string[]>()
    const stopRoutes = new Map<string, { key: string; idx: number }[]>()
    for (const [id, rows] of grouped) {
      const ordered = rows.sort((a, b) => a.seq - b.seq).map((r) => r.stop)
      routeStops.set(id, ordered)
      ordered.forEach((stopId, idx) => {
        if (!stopRoutes.has(stopId)) stopRoutes.set(stopId, [])
        stopRoutes.get(stopId)!.push({ key: id, idx })
      })
    }
    networkCache = { routeStops, routeInfo, stopRoutes, sectionFares }
    return networkCache
  })()
  try {
    return await networkPromise
  } catch (e) {
    networkPromise = null
    throw e
  }
}

// ---------- 行程 ----------
export type LegKind = 'walk' | 'bus' | 'mtr'

export interface Leg {
  kind: LegKind
  /** bus: 路線號；mtr: 線名；walk: '' */
  label_tc: string
  label_en: string
  from_tc: string
  from_en: string
  to_tc: string
  to_en: string
  /** bus/mtr 坐幾多站 */
  stops?: number
  /** walk 距離（米，直線） */
  meters?: number
  minutes: number
  // 實時到站查詢用（bus）
  boardStopId?: string
  /** bus 分段收費（由此站上車，成人）；冇數據就 undefined，唔估 */
  fare?: number
  route?: string
  serviceType?: string
  // 實時班次查詢用（mtr）
  mtrLine?: string
  mtrStation?: string
  mtrDestCode?: string
  color?: string
}

export interface Journey {
  id: string
  kind: 'direct' | 'transfer' | 'mtr' | 'mtr-bus'
  legs: Leg[]
  totalMin: number
  transfers: number
  summary_tc: string
  summary_en: string
}

const walkLeg = (
  from_tc: string,
  from_en: string,
  to_tc: string,
  to_en: string,
  meters: number
): Leg => ({
  kind: 'walk',
  label_tc: '步行',
  label_en: 'Walk',
  from_tc,
  from_en,
  to_tc,
  to_en,
  meters: Math.round(meters),
  minutes: Math.max(1, Math.round(meters / WALK_M_PER_MIN)),
})

/** 沿站序計行車距離（直線段總和，米） */
function routeMeters(
  net: Network,
  key: string,
  boardIdx: number,
  alightIdx: number,
  stopMap: Map<string, BusStop>
): number {
  const arr = net.routeStops.get(key)!
  let meters = 0
  for (let i = boardIdx; i < alightIdx; i++) {
    const a = stopMap.get(arr[i])
    const b = stopMap.get(arr[i + 1])
    if (a && b) meters += haversine(a.lat, a.lng, b.lat, b.lng)
  }
  return meters
}

function busLeg(
  net: Network,
  key: string,
  boardIdx: number,
  alightIdx: number,
  stopMap: Map<string, BusStop>
): Leg {
  const info = net.routeInfo.get(key)!
  const stopsArr = net.routeStops.get(key)!
  const board = stopMap.get(stopsArr[boardIdx])
  const alight = stopMap.get(stopsArr[alightIdx])
  const stops = alightIdx - boardIdx
  // 車程估算：站數同實際距離取較大者（高速長途段唔可以淨計站數）
  const rideMeters = routeMeters(net, key, boardIdx, alightIdx, stopMap)
  const rideMin = Math.max(
    stops * BUS_MIN_PER_STOP,
    (rideMeters * 1.25) / 1000 / 32 * 60 // 路面距離約直線 1.25 倍，混合市區/公路平均 32 km/h
  )
  return {
    kind: 'bus',
    label_tc: `九巴 ${info.route}${info.dest_tc ? ` → ${info.dest_tc}` : ''}`,
    label_en: `KMB ${info.route}${info.dest_en ? ` → ${info.dest_en}` : ''}`,
    from_tc: board?.name_tc || stopsArr[boardIdx],
    from_en: board?.name_en || stopsArr[boardIdx],
    to_tc: alight?.name_tc || stopsArr[alightIdx],
    to_en: alight?.name_en || stopsArr[alightIdx],
    stops,
    minutes: Math.round(AVG_WAIT_MIN + rideMin),
    boardStopId: stopsArr[boardIdx],
    fare: net.sectionFares[`KMB|${info.route}|${info.bound}|${info.serviceType}`]?.[boardIdx],
    route: info.route,
    serviceType: info.serviceType,
  }
}

interface DirectHit {
  key: string
  boardIdx: number
  alightIdx: number
  boardStop: NearStop
  alightStop: BusStop
  score: number
}

/** 喺起點站集合 → 終點站集合之間搵直達巴士 */
function findDirect(
  net: Network,
  originStops: NearStop[],
  destStopIds: Set<string>,
  stopMap: Map<string, BusStop>,
  target?: { lat: number; lng: number }
): DirectHit[] {
  const hits: DirectHit[] = []
  const seen = new Set<string>()
  for (const origin of originStops) {
    for (const { key, idx } of net.stopRoutes.get(origin.id) || []) {
      if (!routeUsableNow(net.routeInfo.get(key)!.route)) continue
      const arr = net.routeStops.get(key)!
      for (let j = idx + 1; j < arr.length; j++) {
        if (!destStopIds.has(arr[j])) continue
        const dedupe = `${key}|${origin.id}|${arr[j]}`
        if (seen.has(dedupe)) break
        seen.add(dedupe)
        const alightStop = stopMap.get(arr[j])
        if (!alightStop) break
        // 方向合理性：落車點要比上車點更接近目標，唔好坐反方向兜圈
        if (
          target &&
          !progressOk(
            haversine(origin.lat, origin.lng, target.lat, target.lng),
            haversine(alightStop.lat, alightStop.lng, target.lat, target.lng)
          )
        )
          break
        hits.push({
          key,
          boardIdx: idx,
          alightIdx: j,
          boardStop: origin,
          alightStop,
          score: origin.walkMin + AVG_WAIT_MIN + (j - idx) * BUS_MIN_PER_STOP,
        })
        break // 同一路線只取第一個到達嘅終點站
      }
    }
  }
  return hits.sort((a, b) => a.score - b.score)
}

export interface PlanInput {
  originLat: number
  originLng: number
  destLat: number
  destLng: number
  destName: string
  /** 用家揀嘅目的地巴士站 */
  destStop: NearStop
  /** 目的地最近 5 站（落車替代，步行距離計入總時間） */
  destStops: NearStop[]
  allStops: BusStop[]
  stopMap: Map<string, BusStop>
}

export async function planJourneys(input: PlanInput): Promise<Journey[]> {
  const { originLat, originLng, destLat, destLng, destStop, destStops, allStops, stopMap } =
    input
  const net = await loadKmbNetwork()
  const journeys: Journey[] = []

  const originStops = nearestStops(allStops, originLat, originLng, 6, 1000)
  if (!originStops.length) {
    const fallback = nearestStops(allStops, originLat, originLng, 3, 5000)
    originStops.push(...fallback)
  }
  // 落車站集合：目的地 600 米內所有站（包括總站唔同月台）都可落車，
  // 步行時間會反映喺總時間；用家揀嗰個一定包括在內
  const destCandidates = nearestStops(allStops, destLat, destLng, 40, 600)
  if (!destCandidates.some((s) => s.id === destStop.id)) destCandidates.push(destStop)
  for (const s of destStops) {
    if (!destCandidates.some((c) => c.id === s.id)) destCandidates.push(s)
  }
  const destIds = new Set(destCandidates.map((s) => s.id))
  const destById = new Map(destCandidates.map((s) => [s.id, s]))

  const finishWalk = (alight: BusStop): Leg | null => {
    const d = destById.get(alight.id)
    const meters = d ? d.distance : haversine(alight.lat, alight.lng, destLat, destLng)
    if (meters < 30) return null
    return walkLeg(alight.name_tc, alight.name_en, input.destName, input.destName, meters)
  }
  const startWalk = (board: NearStop): Leg =>
    walkLeg('你嘅位置', 'Your location', board.name_tc, board.name_en, board.distance)

  // ---- 1) 巴士直達 ----
  const direct = findDirect(net, originStops, destIds, stopMap, { lat: destLat, lng: destLng })
  const directRoutes = new Set<string>()
  for (const hit of direct) {
    const info = net.routeInfo.get(hit.key)!
    if (directRoutes.has(info.route)) continue
    directRoutes.add(info.route)
    const legs: Leg[] = [startWalk(hit.boardStop), busLeg(net, hit.key, hit.boardIdx, hit.alightIdx, stopMap)]
    const fw = finishWalk(hit.alightStop)
    if (fw) legs.push(fw)
    journeys.push({
      id: `direct-${hit.key}-${hit.boardStop.id}`,
      kind: 'direct',
      legs,
      totalMin: legs.reduce((a, l) => a + l.minutes, 0),
      transfers: 0,
      summary_tc: `直達 ${info.route}`,
      summary_en: `Direct ${info.route}`,
    })
    if (journeys.length >= 4) break
  }

  // ---- 2) 巴士一次轉車（同站或步行 ≤300 米轉乘）----
  if (journeys.length < 6) {
    // 終點路線：邊啲路線去到目的地站、喺邊度上車
    // 每條去到目的地嘅路線保留晒所有可落車站（唔同月台），
    // 之後按上車位置揀第一個喺上車站之後嘅落車站，避免用錯站序判斷方向
    const destRouteBoarding = new Map<string, { alightIdx: number; alight: BusStop }[]>()
    for (const dest of destCandidates) {
      for (const { key, idx: alightIdx } of net.stopRoutes.get(dest.id) || []) {
        if (!destRouteBoarding.has(key)) destRouteBoarding.set(key, [])
        destRouteBoarding.get(key)!.push({ alightIdx, alight: dest })
      }
    }
    for (const options of destRouteBoarding.values())
      options.sort((a, b) => a.alightIdx - b.alightIdx)
    interface TransferHit {
      score: number
      totalMin: number
      legs: Leg[]
      summary_tc: string
      summary_en: string
      id: string
    }
    const transferHits: TransferHit[] = []
    const seenPair = new Set<string>()
    const originDistToDest = haversine(originLat, originLng, destLat, destLng)
    for (const origin of originStops.slice(0, 4)) {
      for (const { key: keyA, idx: boardIdx } of net.stopRoutes.get(origin.id) || []) {
        if (!routeUsableNow(net.routeInfo.get(keyA)!.route)) continue
        const arrA = net.routeStops.get(keyA)!
        // 沿 A 線逐站睇有冇 B 線去目的地
        for (let i = boardIdx + 1; i < arrA.length; i++) {
          const interchangeId = arrA[i]
          // 方向合理性：轉車點必須比起點更接近目的地（容許少少兜），
          // 否則第一程係反方向走（例如去港島先坐往上水方向嘅車），唔出呢啲組合。
          // 唔 break：同一路線之後可能兜返向目的地，逐站繼續睇。
          const interchangeStop0 = stopMap.get(interchangeId)
          if (
            interchangeStop0 &&
            !progressOk(
              originDistToDest,
              haversine(interchangeStop0.lat, interchangeStop0.lng, destLat, destLng)
            )
          )
            continue
          const candidates: { stopId: string; walkMeters: number }[] = [
            { stopId: interchangeId, walkMeters: 0 },
          ]
          // 步行轉乘：附近 300 米內嘅站
          const interchangeStop = stopMap.get(interchangeId)
          if (interchangeStop) {
            for (const s of nearestStops(allStops, interchangeStop.lat, interchangeStop.lng, 6, 300)) {
              if (s.id !== interchangeId) candidates.push({ stopId: s.id, walkMeters: s.distance })
            }
          }
          for (const cand of candidates) {
            for (const { key: keyB, idx: boardB } of net.stopRoutes.get(cand.stopId) || []) {
              if (keyB === keyA) continue
              if (!routeUsableNow(net.routeInfo.get(keyB)!.route)) continue
              const destOptions = destRouteBoarding.get(keyB)
              const destInfo = destOptions?.find((o) => boardB < o.alightIdx)
              if (!destInfo) continue
              // 步行轉乘後嘅上車站同樣要朝目的地走
              const boardBStop = stopMap.get(cand.stopId)
              if (
                boardBStop &&
                !progressOk(
                  originDistToDest,
                  haversine(boardBStop.lat, boardBStop.lng, destLat, destLng)
                )
              )
                continue
              // 繞路比例：兩程行車距離唔可以遠超起終點直線距離
              const rideTotal =
                routeMeters(net, keyA, boardIdx, i, stopMap) +
                routeMeters(net, keyB, boardB, destInfo.alightIdx, stopMap)
              if (rideTotal > Math.max(originDistToDest * 2.2, originDistToDest + 3000))
                continue
              const infoA = net.routeInfo.get(keyA)!
              const infoB = net.routeInfo.get(keyB)!
              if (infoA.route === infoB.route) continue
              const pairId = `${infoA.route}|${infoB.route}|${cand.stopId}`
              if (seenPair.has(pairId)) continue
              seenPair.add(pairId)
              const legs: Leg[] = [
                startWalk(origin),
                busLeg(net, keyA, boardIdx, i, stopMap),
              ]
              if (cand.walkMeters > 30) {
                const from = stopMap.get(interchangeId)!
                const to = stopMap.get(cand.stopId)!
                legs.push(walkLeg(from.name_tc, from.name_en, to.name_tc, to.name_en, cand.walkMeters))
              }
              legs.push(busLeg(net, keyB, boardB, destInfo.alightIdx, stopMap))
              const fw = finishWalk(destInfo.alight)
              if (fw) legs.push(fw)
              const total = legs.reduce((a, l) => a + l.minutes, 0) + 3 // 轉車緩衝
              transferHits.push({
                score: total,
                totalMin: total,
                legs,
                summary_tc: `${infoA.route} 轉 ${infoB.route}`,
                summary_en: `${infoA.route} → ${infoB.route}`,
                id: `transfer-${pairId}`,
              })
            }
          }
          // 坐太耐先轉車冇意思，限制第一程站數
          if (i - boardIdx > 45) break
        }
      }
    }
    transferHits.sort((a, b) => a.score - b.score)
    const usedPairs = new Set<string>()
    for (const hit of transferHits) {
      const pair = hit.summary_tc
      if (usedPairs.has(pair)) continue
      usedPairs.add(pair)
      journeys.push({
        id: hit.id,
        kind: 'transfer',
        legs: hit.legs,
        totalMin: hit.totalMin,
        transfers: 1,
        summary_tc: hit.summary_tc,
        summary_en: hit.summary_en,
      })
      if (usedPairs.size >= 3) break
    }
  }

  // ---- 3) 港鐵 / 港鐵+巴士 ----
  const mtrJourney = planMtrCombo(input, net, originStops, destIds, destById, startWalk, finishWalk)
  if (mtrJourney) journeys.push(mtrJourney)

  // 排序：以總時間為主，直達只當快 5 分鐘咁計（唔好俾慢好多嘅直達霸頭位）
  const reasonable = journeys.filter((j) => j.totalMin <= 150)
  const rank = (j: Journey) => j.totalMin - (j.kind === 'direct' ? 5 : 0)
  return (reasonable.length ? reasonable : journeys)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 8)
}

// ---------- 港鐵 ----------
interface MtrNode {
  code: string
  lat: number
  lng: number
  distance: number
}

function nearestMtrStation(lat: number, lng: number): MtrNode | null {
  let best: MtrNode | null = null
  for (const [code, coord] of Object.entries(STATION_COORDS)) {
    if (!STATION_NAME_MAP[code]) continue
    const distance = haversine(lat, lng, coord.lat, coord.lng)
    if (!best || distance < best.distance) best = { code, ...coord, distance }
  }
  return best
}

/** BFS：回傳 [{line, from, to, stops}] 分段 */
function mtrPath(
  fromCode: string,
  toCode: string
): { line: string; from: string; to: string; stops: number }[] | null {
  if (fromCode === toCode) return []
  // adjacency: code -> [{next, line}]
  const adj = new Map<string, { next: string; line: string }[]>()
  for (const [line, stations] of Object.entries(MTR_STATIONS)) {
    for (let i = 0; i < stations.length - 1; i++) {
      const a = stations[i].code
      const b = stations[i + 1].code
      if (!adj.has(a)) adj.set(a, [])
      if (!adj.has(b)) adj.set(b, [])
      adj.get(a)!.push({ next: b, line })
      adj.get(b)!.push({ next: a, line })
    }
  }
  // Dijkstra by stops + interchange penalty (state = code|line)
  const dist = new Map<string, number>()
  const prev = new Map<string, { state: string; code: string; line: string }>()
  const startStates = (adj.get(fromCode) || []).map((e) => `${fromCode}|${e.line}`)
  const pq: { state: string; cost: number }[] = []
  for (const s of startStates) {
    dist.set(s, 0)
    pq.push({ state: s, cost: 0 })
  }
  let goalState: string | null = null
  while (pq.length) {
    pq.sort((a, b) => a.cost - b.cost)
    const { state, cost } = pq.shift()!
    if (cost > (dist.get(state) ?? Infinity)) continue
    const [code, line] = state.split('|')
    if (code === toCode) {
      goalState = state
      break
    }
    for (const edge of adj.get(code) || []) {
      const nextState = `${edge.next}|${edge.line}`
      const nextCost = cost + 1 + (edge.line !== line ? 2 : 0) // 轉線罰 2 站等值
      if (nextCost < (dist.get(nextState) ?? Infinity)) {
        dist.set(nextState, nextCost)
        prev.set(nextState, { state, code, line: edge.line })
        pq.push({ state: nextState, cost: nextCost })
      }
    }
  }
  if (!goalState) return null
  // 回溯成站序 + 線
  const steps: { code: string; line: string }[] = []
  let cur: string | undefined = goalState
  while (cur) {
    const [code, line] = cur.split('|')
    steps.unshift({ code, line })
    cur = prev.get(cur)?.state
  }
  if (!steps.length || steps[0].code !== fromCode) {
    steps.unshift({ code: fromCode, line: steps[0]?.line || '' })
  }
  const segments: { line: string; from: string; to: string; stops: number }[] = []
  for (let i = 1; i < steps.length; i++) {
    const line = steps[i].line
    const last = segments[segments.length - 1]
    if (last && last.line === line) {
      last.to = steps[i].code
      last.stops += 1
    } else {
      segments.push({ line, from: steps[i - 1].code, to: steps[i].code, stops: 1 })
    }
  }
  return segments
}

function planMtrCombo(
  input: PlanInput,
  net: Network,
  originStops: NearStop[],
  destIds: Set<string>,
  destById: Map<string, NearStop>,
  startWalk: (b: NearStop) => Leg,
  finishWalk: (a: BusStop) => Leg | null
): Journey | null {
  const fromMtr = nearestMtrStation(input.originLat, input.originLng)
  const toMtr = nearestMtrStation(input.destLat, input.destLng)
  if (!fromMtr || !toMtr || fromMtr.code === toMtr.code) return null
  if (fromMtr.distance > 2500 && toMtr.distance > 2500) return null
  const segments = mtrPath(fromMtr.code, toMtr.code)
  if (!segments || !segments.length) return null

  const lineInfo = (code: string) => MTR_LINES.find((l) => l.code === code)
  const mtrLegs: Leg[] = segments.map((seg, i) => {
    const info = lineInfo(seg.line)
    return {
      kind: 'mtr' as const,
      label_tc: info?.name_tc || seg.line,
      label_en: info?.name_en || seg.line,
      from_tc: `${STATION_NAME_MAP[seg.from]?.tc || seg.from}站`,
      from_en: `${STATION_NAME_MAP[seg.from]?.en || seg.from} Station`,
      to_tc: `${STATION_NAME_MAP[seg.to]?.tc || seg.to}站`,
      to_en: `${STATION_NAME_MAP[seg.to]?.en || seg.to} Station`,
      stops: seg.stops,
      minutes: Math.round(
        (i === 0 ? 3 : MTR_INTERCHANGE_MIN) + seg.stops * MTR_MIN_PER_STOP
      ),
      mtrLine: seg.line,
      mtrStation: seg.from,
      mtrDestCode: seg.to,
      color: info?.color,
    }
  })

  const legs: Leg[] = []
  let usedBus = false

  // 起點接駁：步行 ≤900 米就步行，否則試巴士去港鐵站附近
  if (fromMtr.distance <= 900) {
    legs.push(
      walkLeg(
        '你嘅位置',
        'Your location',
        `${STATION_NAME_MAP[fromMtr.code]?.tc || fromMtr.code}站`,
        `${STATION_NAME_MAP[fromMtr.code]?.en || fromMtr.code} Station`,
        fromMtr.distance
      )
    )
  } else {
    const nearFromMtr = nearestStops(input.allStops, fromMtr.lat, fromMtr.lng, 6, 600)
    const hits = findDirect(net, originStops, new Set(nearFromMtr.map((s) => s.id)), input.stopMap, fromMtr)
    if (!hits.length) return null
    const hit = hits[0]
    legs.push(startWalk(hit.boardStop))
    legs.push(busLeg(net, hit.key, hit.boardIdx, hit.alightIdx, input.stopMap))
    const walkMeters = haversine(hit.alightStop.lat, hit.alightStop.lng, fromMtr.lat, fromMtr.lng)
    if (walkMeters > 30) {
      legs.push(
        walkLeg(
          hit.alightStop.name_tc,
          hit.alightStop.name_en,
          `${STATION_NAME_MAP[fromMtr.code]?.tc || fromMtr.code}站`,
          `${STATION_NAME_MAP[fromMtr.code]?.en || fromMtr.code} Station`,
          walkMeters
        )
      )
    }
    usedBus = true
  }

  legs.push(...mtrLegs)

  // 終點接駁：步行 ≤900 米就步行，否則巴士去目的地站
  if (toMtr.distance <= 900) {
    legs.push(
      walkLeg(
        `${STATION_NAME_MAP[toMtr.code]?.tc || toMtr.code}站`,
        `${STATION_NAME_MAP[toMtr.code]?.en || toMtr.code} Station`,
        input.destName,
        input.destName,
        toMtr.distance
      )
    )
  } else {
    const nearToMtr = nearestStops(input.allStops, toMtr.lat, toMtr.lng, 6, 600)
    const hits = findDirect(net, nearToMtr, destIds, input.stopMap, { lat: input.destLat, lng: input.destLng })
    if (!hits.length) return null
    const hit = hits[0]
    const walkMeters = haversine(toMtr.lat, toMtr.lng, hit.boardStop.lat, hit.boardStop.lng)
    if (walkMeters > 30) {
      legs.push(
        walkLeg(
          `${STATION_NAME_MAP[toMtr.code]?.tc || toMtr.code}站`,
          `${STATION_NAME_MAP[toMtr.code]?.en || toMtr.code} Station`,
          hit.boardStop.name_tc,
          hit.boardStop.name_en,
          walkMeters
        )
      )
    }
    legs.push(busLeg(net, hit.key, hit.boardIdx, hit.alightIdx, input.stopMap))
    const fw = finishWalk(hit.alightStop)
    if (fw) legs.push(fw)
    usedBus = true
  }

  const totalMin = legs.reduce((a, l) => a + l.minutes, 0)
  return {
    id: `mtr-${fromMtr.code}-${toMtr.code}`,
    kind: usedBus ? 'mtr-bus' : 'mtr',
    legs,
    totalMin,
    transfers: segments.length - 1 + (usedBus ? 1 : 0),
    summary_tc: usedBus ? '港鐵＋巴士' : '港鐵',
    summary_en: usedBus ? 'MTR + Bus' : 'MTR',
  }
}
