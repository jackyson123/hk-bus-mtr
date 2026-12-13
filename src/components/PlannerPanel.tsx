import { useMemo, useState } from 'react'
import type { BusStop, Lang } from '../types'
import {
  geocodePlace,
  nearestStopsExpanding,
  planJourneys,
  type GeoPlace,
  type Journey,
  type Leg,
  type NearStop,
} from '../lib/planner'
import { formatEta, getKmbEta, getMtrSchedule } from '../lib/api'
import { stationDisplayName } from '../lib/mtrData'
import { IconPin, IconRoute, IconSearch, IconWalk, IconBus, IconTrain } from './Icons'

interface Props {
  lang: Lang
  allKmbStops: BusStop[]
  kmbStopMap: Map<string, BusStop>
  stopsLoading: boolean
  lat: number | null
  lng: number | null
  geoLoading: boolean
  geoError: string | null
  requestGeo: () => void
  showToast: (msg: string) => void
}

const fmtDist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.round(m)} 米`)

export default function PlannerPanel({
  lang,
  allKmbStops,
  kmbStopMap,
  stopsLoading,
  lat,
  lng,
  geoLoading,
  geoError,
  requestGeo,
  showToast,
}: Props) {
  const tc = lang === 'tc'
  const [destQuery, setDestQuery] = useState('')
  const [originQuery, setOriginQuery] = useState('')
  const [places, setPlaces] = useState<GeoPlace[]>([])
  const [dest, setDest] = useState<GeoPlace | null>(null)
  const [originPlace, setOriginPlace] = useState<GeoPlace | null>(null)
  const [searching, setSearching] = useState(false)
  const [planning, setPlanning] = useState(false)
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null)
  const [journeys, setJourneys] = useState<Journey[]>([])
  const [etaByLeg, setEtaByLeg] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const destStopSearch = useMemo(() => {
    if (!dest || !allKmbStops.length) return null
    return nearestStopsExpanding(allKmbStops, dest.lat, dest.lng, 5)
  }, [dest, allKmbStops])
  const destStops: NearStop[] = destStopSearch?.stops || []

  const selectedStop = destStops.find((s) => s.id === selectedStopId) || destStops[0] || null

  const originCoord = originPlace
    ? { lat: originPlace.lat, lng: originPlace.lng }
    : lat != null && lng != null
      ? { lat, lng }
      : null

  const originNearest = useMemo(() => {
    if (!originCoord || !allKmbStops.length) return []
    return nearestStopsExpanding(allKmbStops, originCoord.lat, originCoord.lng, 3).stops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [originCoord?.lat, originCoord?.lng, allKmbStops])

  async function searchDest() {
    if (!destQuery.trim()) return
    setSearching(true)
    setError(null)
    setPlaces([])
    setJourneys([])
    try {
      const results = await geocodePlace(destQuery)
      if (!results.length) {
        setError(tc ? '搵唔到呢個地方，試下加區名，例如「沙田 新城市廣場」' : 'Place not found. Try adding the district.')
      } else if (results.length === 1) {
        pickDest(results[0])
      } else {
        setPlaces(results)
      }
    } catch {
      setError(tc ? '地理編碼服務暫時用唔到，遲啲再試' : 'Geocoding unavailable, try again later')
    } finally {
      setSearching(false)
    }
  }

  function pickDest(place: GeoPlace) {
    setDest(place)
    setPlaces([])
    setSelectedStopId(null)
    setJourneys([])
  }

  async function searchOrigin() {
    if (!originQuery.trim()) {
      setOriginPlace(null)
      return
    }
    try {
      const results = await geocodePlace(originQuery)
      if (results.length) {
        setOriginPlace(results[0])
        showToast(tc ? `起點：${results[0].name}` : `Origin: ${results[0].name}`)
      } else {
        setError(tc ? '搵唔到起點地方' : 'Origin place not found')
      }
    } catch {
      setError(tc ? '地理編碼服務暫時用唔到' : 'Geocoding unavailable')
    }
  }

  async function plan() {
    if (!dest || !selectedStop) return
    if (!originCoord) {
      requestGeo()
      setError(tc ? '需要你嘅位置先計到路線，請允許定位，或者輸入起點地方' : 'Location needed. Allow GPS or enter an origin place.')
      return
    }
    setPlanning(true)
    setError(null)
    setJourneys([])
    setEtaByLeg({})
    try {
      const results = await planJourneys({
        originLat: originCoord.lat,
        originLng: originCoord.lng,
        destLat: dest.lat,
        destLng: dest.lng,
        destName: dest.name,
        destStop: selectedStop,
        destStops,
        allStops: allKmbStops,
        stopMap: kmbStopMap,
      })
      setJourneys(results)
      if (!results.length) {
        setError(
          tc
            ? '暫時計唔到路線（可能起點／終點太遠離巴士站同港鐵站）。試下揀另一個目的地巴士站。'
            : 'No journey found. Try another destination stop.'
        )
      } else {
        void loadEtas(results)
      }
    } catch (e) {
      console.error(e)
      setError(tc ? '載入巴士網絡數據失敗，請檢查網絡再試' : 'Failed to load bus network data')
    } finally {
      setPlanning(false)
    }
  }

  /** 幫每條行程第一程巴士／港鐵查實時到站 */
  async function loadEtas(list: Journey[]) {
    const updates: Record<string, string> = {}
    await Promise.all(
      list.map(async (journey) => {
        const leg = journey.legs.find((l) => l.kind === 'bus' || l.kind === 'mtr')
        if (!leg) return
        try {
          if (leg.kind === 'bus' && leg.boardStopId && leg.route) {
            const etas = await getKmbEta(leg.boardStopId, leg.route, leg.serviceType || '1')
            const next = etas.find((e) => e.eta)
            if (next) {
              updates[journey.id] = tc
                ? `下一班 ${formatEta(next.eta, 'tc')}`
                : `Next bus ${formatEta(next.eta, 'en')}`
            }
          } else if (leg.kind === 'mtr' && leg.mtrLine && leg.mtrStation) {
            const sched = await getMtrSchedule(leg.mtrLine, leg.mtrStation, tc ? 'TC' : 'EN')
            const all = [...sched.up, ...sched.down]
              .filter((t) => Number.isFinite(t.ttnt))
              .sort((a, b) => a.ttnt - b.ttnt)
            const towards = all.find(
              (t) => !leg.mtrDestCode || t.dest === leg.mtrDestCode || true
            )
            if (towards) {
              const destName = stationDisplayName(towards.dest, lang)
              updates[journey.id] =
                towards.ttnt <= 0
                  ? tc
                    ? `往${destName}列車即將到站`
                    : `Train to ${destName} arriving`
                  : tc
                    ? `往${destName}列車 ${Math.round(towards.ttnt)} 分鐘`
                    : `Train to ${destName} in ${Math.round(towards.ttnt)} min`
            }
          }
        } catch {
          // 實時到站查唔到就唔顯示，唔影響路線本身
        }
      })
    )
    setEtaByLeg(updates)
  }

  const legIcon = (leg: Leg) =>
    leg.kind === 'walk' ? (
      <IconWalk className="h-4 w-4 text-stone-500" />
    ) : leg.kind === 'mtr' ? (
      <IconTrain className="h-4 w-4" />
    ) : (
      <IconBus className="h-4 w-4 text-[#e30613]" />
    )

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-4 md:px-6">
      <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-card">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <IconRoute className="h-5 w-5 text-[#e30613]" />
          {tc ? '去邊度' : 'Journey Planner'}
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          {tc
            ? '輸入目的地，揀最近嘅巴士站，我哋用你嘅位置計點搭車同轉車。'
            : 'Enter a destination, pick the nearest bus stop, and we plan the ride from your location.'}
        </p>

        {/* 起點 */}
        <div className="mt-4">
          <label className="text-xs font-semibold text-stone-600">
            {tc ? '起點（留空用 GPS 定位）' : 'Origin (blank = GPS)'}
          </label>
          <div className="mt-1 flex gap-2">
            <input
              value={originQuery}
              onChange={(e) => setOriginQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void searchOrigin()}
              placeholder={tc ? '例如：屯門市中心' : 'e.g. Tuen Mun Town Centre'}
              className="min-w-0 flex-1 rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-stone-400"
            />
            <button
              onClick={() => void searchOrigin()}
              className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm font-semibold hover:border-stone-300"
            >
              {tc ? '設定' : 'Set'}
            </button>
            <button
              onClick={() => {
                setOriginPlace(null)
                setOriginQuery('')
                requestGeo()
              }}
              disabled={geoLoading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <IconPin className="h-4 w-4" />
              {geoLoading ? '…' : tc ? '定位' : 'GPS'}
            </button>
          </div>
          {originPlace ? (
            <p className="mt-1.5 text-xs text-stone-500">
              {tc ? '起點：' : 'Origin: '}
              {originPlace.name}{originPlace.detail ? `（${originPlace.detail}）` : ''}
            </p>
          ) : lat != null ? (
            <p className="mt-1.5 text-xs text-emerald-700">
              {tc ? '已定位' : 'Located'}
              {originNearest[0] &&
                (tc
                  ? `，最近巴士站：${originNearest[0].name_tc}（${fmtDist(originNearest[0].distance)}）`
                  : `, nearest stop: ${originNearest[0].name_en} (${fmtDist(originNearest[0].distance)})`)}
            </p>
          ) : geoError ? (
            <p className="mt-1.5 text-xs text-red-600">
              {tc ? '定位失敗，請輸入起點地方' : 'GPS failed, please enter an origin place'}
            </p>
          ) : null}
        </div>

        {/* 目的地 */}
        <div className="mt-4">
          <label className="text-xs font-semibold text-stone-600">
            {tc ? '目的地' : 'Destination'}
          </label>
          <div className="mt-1 flex gap-2">
            <input
              value={destQuery}
              onChange={(e) => setDestQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void searchDest()}
              placeholder={tc ? '例如：香港科學館、沙田新城市廣場' : 'e.g. Hong Kong Science Museum'}
              className="min-w-0 flex-1 rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-stone-400"
            />
            <button
              onClick={() => void searchDest()}
              disabled={searching || stopsLoading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-50"
            >
              <IconSearch className="h-4 w-4" />
              {searching ? '…' : tc ? '搜尋' : 'Search'}
            </button>
          </div>
          {places.length > 0 && (
            <div className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200">
              {places.map((p, i) => (
                <button
                  key={i}
                  onClick={() => pickDest(p)}
                  className="block w-full px-3 py-2.5 text-left text-sm hover:bg-stone-50"
                >
                  <span className="font-medium">{p.name}</span>
                  {p.detail && <span className="block text-xs text-stone-500">{p.detail}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 目的地最近巴士站 */}
        {dest && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-stone-600">
              {tc ? '目的地：' : 'Destination: '}
              <span className="text-stone-900">{dest.name}{dest.detail ? `（${dest.detail}）` : ''}</span>
            </p>
            <p className="mt-2 text-xs font-semibold text-stone-600">
              {tc ? '最近目的地嘅巴士站（揀一個落車）' : 'Nearest bus stops to destination (pick one)'}
            </p>
            {stopsLoading || !allKmbStops.length ? (
              <p className="mt-1.5 text-sm text-stone-500">
                {stopsLoading
                  ? tc
                    ? '巴士站數據載入中…'
                    : 'Loading bus stop data…'
                  : tc
                    ? '巴士站數據未載入到，請重新整理再試'
                    : 'Bus stop data not loaded, please refresh'}
              </p>
            ) : destStops.length === 0 ? (
              <p className="mt-1.5 text-sm text-red-600">
                {tc
                  ? `目的地 5 公里內冇九巴站${destStopSearch?.nearest ? `，最近嘅站係${destStopSearch.nearest.name_tc}（${fmtDist(destStopSearch.nearest.distance)}）` : ''}`
                  : `No KMB stop within 5 km of destination${destStopSearch?.nearest ? `, nearest is ${destStopSearch.nearest.name_en} (${fmtDist(destStopSearch.nearest.distance)})` : ''}`}
              </p>
            ) : (
              <>
              {destStopSearch && destStopSearch.radius > 2000 && (
                <p className="mt-1.5 text-xs text-stone-500">
                  {tc
                    ? `附近站較疏，已擴大搜尋至 ${fmtDist(destStopSearch.radius)}，最近站距離 ${fmtDist(destStops[0].distance)}`
                    : `Stops are sparse nearby; search expanded to ${fmtDist(destStopSearch.radius)}, nearest stop ${fmtDist(destStops[0].distance)} away`}
                </p>
              )}
              <div className="mt-1.5 space-y-1.5">
                {destStops.map((s) => {
                  const active = selectedStop?.id === s.id
                  return (
                    <button
                      key={s.id}
                      onClick={() => setSelectedStopId(s.id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                        active
                          ? 'border-[#e30613] bg-red-50 font-semibold'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <span>{tc ? s.name_tc : s.name_en}</span>
                      <span className="text-xs text-stone-500">
                        {tc
                          ? `步行 ${fmtDist(s.distance)} · 約 ${s.walkMin} 分鐘`
                          : `${fmtDist(s.distance)} walk · ~${s.walkMin} min`}
                      </span>
                    </button>
                  )
                })}
              </div>
              </>
            )}
            <button
              onClick={() => void plan()}
              disabled={planning || !selectedStop}
              className="mt-4 w-full rounded-xl bg-[#e30613] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#c00511] disabled:opacity-50"
            >
              {planning
                ? tc
                  ? '計緊路線…（首次要載入巴士網絡）'
                  : 'Planning… (loading bus network first time)'
                : tc
                  ? '計路線'
                  : 'Plan journey'}
            </button>
          </div>
        )}

        {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
      </div>

      {/* 行程結果 */}
      {journeys.length > 0 && (
        <div className="mt-4 space-y-3">
          {journeys.map((journey) => (
            <div key={journey.id} className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-card">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold text-white ${
                    journey.kind === 'direct'
                      ? 'bg-emerald-600'
                      : journey.kind.startsWith('mtr')
                        ? 'bg-[#007DC5]'
                        : 'bg-amber-600'
                  }`}
                >
                  {tc ? journey.summary_tc : journey.summary_en}
                </span>
                <span className="text-sm font-bold">
                  {tc ? `約 ${journey.totalMin} 分鐘` : `~${journey.totalMin} min`}
                </span>
                <span className="text-xs text-stone-500">
                  {journey.transfers === 0
                    ? tc
                      ? '唔使轉車'
                      : 'No transfer'
                    : tc
                      ? `轉車 ${journey.transfers} 次`
                      : `${journey.transfers} transfer(s)`}
                </span>
                {(() => {
                  const busLegs = journey.legs.filter((l) => l.kind === 'bus')
                  const total =
                    busLegs.length > 0 && busLegs.every((l) => l.fare != null)
                      ? busLegs.reduce((a, l) => a + (l.fare || 0), 0)
                      : null
                  return total != null ? (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
                      {tc ? `巴士車費 $${total.toFixed(1)}` : `Bus fare $${total.toFixed(1)}`}
                    </span>
                  ) : null
                })()}
                {etaByLeg[journey.id] && (
                  <span className="ml-auto rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">
                    {etaByLeg[journey.id]}
                  </span>
                )}
              </div>
              <ol className="mt-3 space-y-2.5">
                {journey.legs.map((leg, i) => (
                  <li key={i} className="flex gap-2.5 text-sm">
                    <span
                      className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-stone-100"
                      style={leg.kind === 'mtr' && leg.color ? { color: leg.color } : undefined}
                    >
                      {legIcon(leg)}
                    </span>
                    <span className="min-w-0">
                      <span className="font-semibold">{tc ? leg.label_tc : leg.label_en}</span>
                      <span className="text-stone-600">
                        {' '}
                        {tc ? `${leg.from_tc} → ${leg.to_tc}` : `${leg.from_en} → ${leg.to_en}`}
                      </span>
                      <span className="block text-xs text-stone-500">
                        {leg.kind === 'walk'
                          ? tc
                            ? `步行 ${fmtDist(leg.meters || 0)}（直線距離）· 約 ${leg.minutes} 分鐘`
                            : `Walk ${fmtDist(leg.meters || 0)} (straight line) · ~${leg.minutes} min`
                          : tc
                            ? `坐 ${leg.stops} 站 · 約 ${leg.minutes} 分鐘（含等車）${leg.fare != null ? ` · 車費 $${leg.fare.toFixed(1)}` : ''}`
                            : `${leg.stops} stops · ~${leg.minutes} min (incl. waiting)${leg.fare != null ? ` · fare $${leg.fare.toFixed(1)}` : ''}`}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <p className="px-1 text-xs leading-relaxed text-stone-400">
            {tc
              ? '時間係估算：步行按直線距離、巴士按站數、港鐵按站數加轉線時間，實際以路面／班次為準。規劃以九巴網絡同港鐵為主，城巴／小巴未納入轉車計算。車費為成人分段收費（運輸署開放數據），港鐵車費未計。地點搜尋 © OpenStreetMap contributors。'
              : 'Times are estimates: walking by straight-line distance, bus/MTR by stop count. Planning covers KMB network + MTR; Citybus/GMB transfers not included. Bus fares are adult stage fares (TD open data); MTR fare not included. Place search © OpenStreetMap contributors.'}
          </p>
        </div>
      )}
    </div>
  )
}
