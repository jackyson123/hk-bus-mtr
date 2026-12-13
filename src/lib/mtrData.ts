import type { MtrLine, MtrStation } from '../types'

export const MTR_LINES: MtrLine[] = [
  { code: 'AEL', name_tc: '機場快綫', name_en: 'Airport Express', color: '#00888A' },
  { code: 'TCL', name_tc: '東涌綫', name_en: 'Tung Chung Line', color: '#F7943E' },
  { code: 'TML', name_tc: '屯馬綫', name_en: 'Tuen Ma Line', color: '#9A3B26' },
  { code: 'TKL', name_tc: '將軍澳綫', name_en: 'Tseung Kwan O Line', color: '#6B208B' },
  { code: 'EAL', name_tc: '東鐵綫', name_en: 'East Rail Line', color: '#5EB6E4' },
  { code: 'SIL', name_tc: '南港島綫', name_en: 'South Island Line', color: '#B5BD00' },
  { code: 'TWL', name_tc: '荃灣綫', name_en: 'Tsuen Wan Line', color: '#E2231A' },
  { code: 'ISL', name_tc: '港島綫', name_en: 'Island Line', color: '#007DC5' },
  { code: 'KTL', name_tc: '觀塘綫', name_en: 'Kwun Tong Line', color: '#00A040' },
  { code: 'DRL', name_tc: '迪士尼綫', name_en: 'Disneyland Resort Line', color: '#F550A6' },
]

// Key stations per line (common ones for quick select)
export const MTR_STATIONS: Record<string, MtrStation[]> = {
  AEL: [
    { code: 'HOK', name_tc: '香港', name_en: 'Hong Kong', line: 'AEL' },
    { code: 'KOW', name_tc: '九龍', name_en: 'Kowloon', line: 'AEL' },
    { code: 'TSY', name_tc: '青衣', name_en: 'Tsing Yi', line: 'AEL' },
    { code: 'AIR', name_tc: '機場', name_en: 'Airport', line: 'AEL' },
    { code: 'AWE', name_tc: '博覽館', name_en: 'AsiaWorld-Expo', line: 'AEL' },
  ],
  TCL: [
    { code: 'HOK', name_tc: '香港', name_en: 'Hong Kong', line: 'TCL' },
    { code: 'KOW', name_tc: '九龍', name_en: 'Kowloon', line: 'TCL' },
    { code: 'OLY', name_tc: '奧運', name_en: 'Olympic', line: 'TCL' },
    { code: 'NAC', name_tc: '南昌', name_en: 'Nam Cheong', line: 'TCL' },
    { code: 'LAK', name_tc: '荔景', name_en: 'Lai King', line: 'TCL' },
    { code: 'TSY', name_tc: '青衣', name_en: 'Tsing Yi', line: 'TCL' },
    { code: 'SUN', name_tc: '欣澳', name_en: 'Sunny Bay', line: 'TCL' },
    { code: 'TUC', name_tc: '東涌', name_en: 'Tung Chung', line: 'TCL' },
  ],
  TML: [
    { code: 'WKS', name_tc: '烏溪沙', name_en: 'Wu Kai Sha', line: 'TML' },
    { code: 'MOS', name_tc: '馬鞍山', name_en: 'Ma On Shan', line: 'TML' },
    { code: 'TAW', name_tc: '大圍', name_en: 'Tai Wai', line: 'TML' },
    { code: 'DIH', name_tc: '鑽石山', name_en: 'Diamond Hill', line: 'TML' },
    { code: 'HUH', name_tc: '紅磡', name_en: 'Hung Hom', line: 'TML' },
    { code: 'ETS', name_tc: '尖東', name_en: 'East Tsim Sha Tsui', line: 'TML' },
    { code: 'AUS', name_tc: '柯士甸', name_en: 'Austin', line: 'TML' },
    { code: 'NAC', name_tc: '南昌', name_en: 'Nam Cheong', line: 'TML' },
    { code: 'MEF', name_tc: '美孚', name_en: 'Mei Foo', line: 'TML' },
    { code: 'TWW', name_tc: '荃灣西', name_en: 'Tsuen Wan West', line: 'TML' },
    { code: 'YUL', name_tc: '元朗', name_en: 'Yuen Long', line: 'TML' },
    { code: 'TIS', name_tc: '天水圍', name_en: 'Tin Shui Wai', line: 'TML' },
    { code: 'SIH', name_tc: '兆康', name_en: 'Siu Hong', line: 'TML' },
    { code: 'TUM', name_tc: '屯門', name_en: 'Tuen Mun', line: 'TML' },
  ],
  TKL: [
    { code: 'NOP', name_tc: '北角', name_en: 'North Point', line: 'TKL' },
    { code: 'QUB', name_tc: '鰂魚涌', name_en: 'Quarry Bay', line: 'TKL' },
    { code: 'YAT', name_tc: '油塘', name_en: 'Yau Tong', line: 'TKL' },
    { code: 'TIK', name_tc: '調景嶺', name_en: 'Tiu Keng Leng', line: 'TKL' },
    { code: 'TKO', name_tc: '將軍澳', name_en: 'Tseung Kwan O', line: 'TKL' },
    { code: 'LHP', name_tc: '康城', name_en: 'LOHAS Park', line: 'TKL' },
    { code: 'POA', name_tc: '寶琳', name_en: 'Po Lam', line: 'TKL' },
  ],
  EAL: [
    { code: 'ADM', name_tc: '金鐘', name_en: 'Admiralty', line: 'EAL' },
    { code: 'EXC', name_tc: '會展', name_en: 'Exhibition Centre', line: 'EAL' },
    { code: 'HUH', name_tc: '紅磡', name_en: 'Hung Hom', line: 'EAL' },
    { code: 'MKK', name_tc: '旺角東', name_en: 'Mong Kok East', line: 'EAL' },
    { code: 'KOT', name_tc: '九龍塘', name_en: 'Kowloon Tong', line: 'EAL' },
    { code: 'TAW', name_tc: '大圍', name_en: 'Tai Wai', line: 'EAL' },
    { code: 'SHT', name_tc: '沙田', name_en: 'Sha Tin', line: 'EAL' },
    { code: 'FOT', name_tc: '火炭', name_en: 'Fo Tan', line: 'EAL' },
    { code: 'UNI', name_tc: '大學', name_en: 'University', line: 'EAL' },
    { code: 'TAP', name_tc: '大埔墟', name_en: 'Tai Po Market', line: 'EAL' },
    { code: 'TWO', name_tc: '太和', name_en: 'Tai Wo', line: 'EAL' },
    { code: 'FAN', name_tc: '粉嶺', name_en: 'Fanling', line: 'EAL' },
    { code: 'SHS', name_tc: '上水', name_en: 'Sheung Shui', line: 'EAL' },
    { code: 'LOW', name_tc: '羅湖', name_en: 'Lo Wu', line: 'EAL' },
    { code: 'LMC', name_tc: '落馬洲', name_en: 'Lok Ma Chau', line: 'EAL' },
  ],
  SIL: [
    { code: 'ADM', name_tc: '金鐘', name_en: 'Admiralty', line: 'SIL' },
    { code: 'OCP', name_tc: '海洋公園', name_en: 'Ocean Park', line: 'SIL' },
    { code: 'WCH', name_tc: '黃竹坑', name_en: 'Wong Chuk Hang', line: 'SIL' },
    { code: 'LET', name_tc: '利東', name_en: 'Lei Tung', line: 'SIL' },
    { code: 'SOH', name_tc: '海怡半島', name_en: 'South Horizons', line: 'SIL' },
  ],
  TWL: [
    { code: 'CEN', name_tc: '中環', name_en: 'Central', line: 'TWL' },
    { code: 'ADM', name_tc: '金鐘', name_en: 'Admiralty', line: 'TWL' },
    { code: 'TST', name_tc: '尖沙咀', name_en: 'Tsim Sha Tsui', line: 'TWL' },
    { code: 'JOR', name_tc: '佐敦', name_en: 'Jordan', line: 'TWL' },
    { code: 'YMT', name_tc: '油麻地', name_en: 'Yau Ma Tei', line: 'TWL' },
    { code: 'MOK', name_tc: '旺角', name_en: 'Mong Kok', line: 'TWL' },
    { code: 'PRE', name_tc: '太子', name_en: 'Prince Edward', line: 'TWL' },
    { code: 'SSP', name_tc: '深水埗', name_en: 'Sham Shui Po', line: 'TWL' },
    { code: 'CSW', name_tc: '長沙灣', name_en: 'Cheung Sha Wan', line: 'TWL' },
    { code: 'LCK', name_tc: '荔枝角', name_en: 'Lai Chi Kok', line: 'TWL' },
    { code: 'MEF', name_tc: '美孚', name_en: 'Mei Foo', line: 'TWL' },
    { code: 'LAK', name_tc: '荔景', name_en: 'Lai King', line: 'TWL' },
    { code: 'KWF', name_tc: '葵芳', name_en: 'Kwai Fong', line: 'TWL' },
    { code: 'KWH', name_tc: '葵興', name_en: 'Kwai Hing', line: 'TWL' },
    { code: 'TWH', name_tc: '大窩口', name_en: 'Tai Wo Hau', line: 'TWL' },
    { code: 'TSW', name_tc: '荃灣', name_en: 'Tsuen Wan', line: 'TWL' },
  ],
  ISL: [
    { code: 'KET', name_tc: '堅尼地城', name_en: 'Kennedy Town', line: 'ISL' },
    { code: 'HKU', name_tc: '香港大學', name_en: 'HKU', line: 'ISL' },
    { code: 'SYP', name_tc: '西營盤', name_en: 'Sai Ying Pun', line: 'ISL' },
    { code: 'SHW', name_tc: '上環', name_en: 'Sheung Wan', line: 'ISL' },
    { code: 'CEN', name_tc: '中環', name_en: 'Central', line: 'ISL' },
    { code: 'ADM', name_tc: '金鐘', name_en: 'Admiralty', line: 'ISL' },
    { code: 'WAC', name_tc: '灣仔', name_en: 'Wan Chai', line: 'ISL' },
    { code: 'CAB', name_tc: '銅鑼灣', name_en: 'Causeway Bay', line: 'ISL' },
    { code: 'TIH', name_tc: '天后', name_en: 'Tin Hau', line: 'ISL' },
    { code: 'FOH', name_tc: '炮台山', name_en: 'Fortress Hill', line: 'ISL' },
    { code: 'NOP', name_tc: '北角', name_en: 'North Point', line: 'ISL' },
    { code: 'QUB', name_tc: '鰂魚涌', name_en: 'Quarry Bay', line: 'ISL' },
    { code: 'TAK', name_tc: '太古', name_en: 'Tai Koo', line: 'ISL' },
    { code: 'SWH', name_tc: '西灣河', name_en: 'Sai Wan Ho', line: 'ISL' },
    { code: 'SKW', name_tc: '筲箕灣', name_en: 'Shau Kei Wan', line: 'ISL' },
    { code: 'HFC', name_tc: '杏花邨', name_en: 'Heng Fa Chuen', line: 'ISL' },
    { code: 'CHW', name_tc: '柴灣', name_en: 'Chai Wan', line: 'ISL' },
  ],
  KTL: [
    { code: 'WHA', name_tc: '黃埔', name_en: 'Whampoa', line: 'KTL' },
    { code: 'HOM', name_tc: '何文田', name_en: 'Ho Man Tin', line: 'KTL' },
    { code: 'YMT', name_tc: '油麻地', name_en: 'Yau Ma Tei', line: 'KTL' },
    { code: 'MOK', name_tc: '旺角', name_en: 'Mong Kok', line: 'KTL' },
    { code: 'PRE', name_tc: '太子', name_en: 'Prince Edward', line: 'KTL' },
    { code: 'SKM', name_tc: '石硤尾', name_en: 'Shek Kip Mei', line: 'KTL' },
    { code: 'KOT', name_tc: '九龍塘', name_en: 'Kowloon Tong', line: 'KTL' },
    { code: 'LOF', name_tc: '樂富', name_en: 'Lok Fu', line: 'KTL' },
    { code: 'WTS', name_tc: '黃大仙', name_en: 'Wong Tai Sin', line: 'KTL' },
    { code: 'DIH', name_tc: '鑽石山', name_en: 'Diamond Hill', line: 'KTL' },
    { code: 'CHH', name_tc: '彩虹', name_en: 'Choi Hung', line: 'KTL' },
    { code: 'KOB', name_tc: '九龍灣', name_en: 'Kowloon Bay', line: 'KTL' },
    { code: 'NTK', name_tc: '牛頭角', name_en: 'Ngau Tau Kok', line: 'KTL' },
    { code: 'KWT', name_tc: '觀塘', name_en: 'Kwun Tong', line: 'KTL' },
    { code: 'LAT', name_tc: '藍田', name_en: 'Lam Tin', line: 'KTL' },
    { code: 'YAT', name_tc: '油塘', name_en: 'Yau Tong', line: 'KTL' },
    { code: 'TIK', name_tc: '調景嶺', name_en: 'Tiu Keng Leng', line: 'KTL' },
  ],
  DRL: [
    { code: 'SUN', name_tc: '欣澳', name_en: 'Sunny Bay', line: 'DRL' },
    { code: 'DIS', name_tc: '迪士尼', name_en: 'Disneyland Resort', line: 'DRL' },
  ],
}


/** All station codes → bilingual names (from all lines) */
export const STATION_NAME_MAP: Record<string, { tc: string; en: string }> = {}
for (const list of Object.values(MTR_STATIONS)) {
  for (const s of list) {
    if (!STATION_NAME_MAP[s.code]) {
      STATION_NAME_MAP[s.code] = { tc: s.name_tc, en: s.name_en }
    }
  }
}

export function stationDisplayName(code: string, lang: 'tc' | 'en'): string {
  const n = STATION_NAME_MAP[code]
  if (!n) return code
  return lang === 'tc' ? n.tc : n.en
}

/** Approximate WGS84 coordinates for map */
export const STATION_COORDS: Record<string, { lat: number; lng: number }> = {
  ADM: { lat: 22.27909, lng: 114.16534 },
  AIR: { lat: 22.3159, lng: 113.93658 },
  AUS: { lat: 22.30424, lng: 114.1666 },
  AWE: { lat: 22.32199, lng: 113.94222 },
  CAB: { lat: 22.28008, lng: 114.18401 },
  CEN: { lat: 22.28182, lng: 114.15786 },
  CHH: { lat: 22.33483, lng: 114.2092 },
  CHW: { lat: 22.2645, lng: 114.23711 },
  CIO: { lat: 22.38306, lng: 114.20373 },
  CKT: { lat: 22.37476, lng: 114.1861 },
  CSW: { lat: 22.33551, lng: 114.15616 },
  DIH: { lat: 22.34001, lng: 114.20161 },
  DIS: { lat: 22.3152, lng: 114.0453 },
  ETS: { lat: 22.29556, lng: 114.17507 },
  EXC: { lat: 22.28167, lng: 114.1757 },
  FAN: { lat: 22.49211, lng: 114.13868 },
  FOH: { lat: 22.28753, lng: 114.19339 },
  FOT: { lat: 22.39539, lng: 114.19828 },
  HEO: { lat: 22.41746, lng: 114.22573 },
  HFC: { lat: 22.27664, lng: 114.23976 },
  HIK: { lat: 22.36381, lng: 114.17075 },
  HKU: { lat: 22.28398, lng: 114.13551 },
  HOK: { lat: 22.28503, lng: 114.15838 },
  HOM: { lat: 22.30941, lng: 114.18264 },
  HUH: { lat: 22.30304, lng: 114.18225 },
  JOR: { lat: 22.3051, lng: 114.1717 },
  KAT: { lat: 22.33025, lng: 114.19928 },
  KET: { lat: 22.28124, lng: 114.12841 },
  KOB: { lat: 22.32347, lng: 114.21409 },
  KOT: { lat: 22.337, lng: 114.17588 },
  KOW: { lat: 22.30493, lng: 114.1616 },
  KSR: { lat: 22.43479, lng: 114.06342 },
  KWF: { lat: 22.35689, lng: 114.12784 },
  KWH: { lat: 22.36303, lng: 114.13119 },
  KWT: { lat: 22.31222, lng: 114.22642 },
  LAK: { lat: 22.34837, lng: 114.12608 },
  LAT: { lat: 22.30672, lng: 114.23296 },
  LCK: { lat: 22.3374, lng: 114.14841 },
  LET: { lat: 22.24191, lng: 114.15606 },
  LHP: { lat: 22.29556, lng: 114.26875 },
  LMC: { lat: 22.51447, lng: 114.06567 },
  LOF: { lat: 22.33802, lng: 114.18723 },
  LOP: { lat: 22.44767, lng: 114.02543 },
  LOW: { lat: 22.52818, lng: 114.11334 },
  MEF: { lat: 22.33844, lng: 114.13787 },
  MKK: { lat: 22.32195, lng: 114.17255 },
  MOK: { lat: 22.31925, lng: 114.16938 },
  MOS: { lat: 22.42485, lng: 114.23179 },
  NAC: { lat: 22.32635, lng: 114.15377 },
  NOP: { lat: 22.29091, lng: 114.20054 },
  NTK: { lat: 22.31537, lng: 114.21917 },
  OCP: { lat: 22.24868, lng: 114.17436 },
  OLY: { lat: 22.31767, lng: 114.16028 },
  POA: { lat: 22.32254, lng: 114.25797 },
  PRE: { lat: 22.32446, lng: 114.1683 },
  QUB: { lat: 22.28816, lng: 114.20899 },
  RAC: { lat: 22.40048, lng: 114.2029 },
  SHM: { lat: 22.38783, lng: 114.20849 },
  SHS: { lat: 22.50114, lng: 114.12806 },
  SHT: { lat: 22.38285, lng: 114.18763 },
  SHW: { lat: 22.28653, lng: 114.15216 },
  SIH: { lat: 22.41181, lng: 113.97893 },
  SKM: { lat: 22.33201, lng: 114.16886 },
  SKW: { lat: 22.27915, lng: 114.2289 },
  SOH: { lat: 22.24241, lng: 114.14919 },
  SSP: { lat: 22.33059, lng: 114.16242 },
  STW: { lat: 22.3769, lng: 114.1948 },
  SUN: { lat: 22.33191, lng: 114.02889 },
  SUW: { lat: 22.325, lng: 114.19 },
  SWH: { lat: 22.28166, lng: 114.22229 },
  SYP: { lat: 22.28543, lng: 114.14269 },
  TAK: { lat: 22.28464, lng: 114.21614 },
  TAP: { lat: 22.44464, lng: 114.17077 },
  TAW: { lat: 22.37296, lng: 114.17865 },
  TIH: { lat: 22.28219, lng: 114.19184 },
  TIK: { lat: 22.30408, lng: 114.25237 },
  TIS: { lat: 22.4481, lng: 114.00463 },
  TKO: { lat: 22.30738, lng: 114.25997 },
  TKW: { lat: 22.31699, lng: 114.18756 },
  TSH: { lat: 22.40848, lng: 114.22277 },
  TST: { lat: 22.29718, lng: 114.17223 },
  TSW: { lat: 22.37364, lng: 114.11784 },
  TSY: { lat: 22.35839, lng: 114.10743 },
  TUC: { lat: 22.28925, lng: 113.94137 },
  TUM: { lat: 22.39531, lng: 113.97321 },
  TWH: { lat: 22.37075, lng: 114.12512 },
  TWO: { lat: 22.45098, lng: 114.16122 },
  TWW: { lat: 22.3682, lng: 114.11004 },
  UNI: { lat: 22.41339, lng: 114.21005 },
  WAC: { lat: 22.27758, lng: 114.17296 },
  WCH: { lat: 22.24786, lng: 114.16751 },
  WHA: { lat: 22.3049, lng: 114.18965 },
  WKS: { lat: 22.42908, lng: 114.24389 },
  WTS: { lat: 22.3417, lng: 114.19415 },
  YAT: { lat: 22.2978, lng: 114.23716 },
  YMT: { lat: 22.31307, lng: 114.17066 },
  YUL: { lat: 22.44609, lng: 114.03525 },
}

/** 轉車站幾條線同距離時，優先日常路線（例如香港站出東涌綫，唔係機場快綫） */
const LINE_PREFERENCE = ['ISL', 'TWL', 'KTL', 'TML', 'EAL', 'TKL', 'TCL', 'SIL', 'AEL', 'DRL']

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000
  const toRad = (x: number) => (x * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

/** 用港鐵站座標搵最近站（連所屬線）；轉車站同距離就按 LINE_PREFERENCE 揀線 */
export function nearestMtrStation(lat: number, lng: number) {
  const candidates: {
    line: string
    station: string
    name_tc: string
    name_en: string
    dist: number
  }[] = []
  for (const [lineCode, list] of Object.entries(MTR_STATIONS)) {
    for (const s of list) {
      const c = STATION_COORDS[s.code]
      if (!c) continue
      candidates.push({
        line: lineCode,
        station: s.code,
        name_tc: s.name_tc,
        name_en: s.name_en,
        dist: distanceMeters(lat, lng, c.lat, c.lng),
      })
    }
  }
  if (!candidates.length) return null
  const minDist = Math.min(...candidates.map((c) => c.dist))
  return candidates
    .filter((c) => c.dist <= minDist + 50)
    .sort(
      (a, b) =>
        LINE_PREFERENCE.indexOf(a.line) - LINE_PREFERENCE.indexOf(b.line) || a.dist - b.dist
    )[0]
}
