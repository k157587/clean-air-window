export type Station = {
  station_id: string;
  name: string;
  lat?: number;
  lon?: number;
  distance_km: number;
  age_minutes: number;
  raw_aqi: number;
  weight_share: number;
};

export type CurvePoint = {
  time: string;
  minute: number;
  aqi: number;
};

export type Ground = {
  ground_id: string;
  name: string;
  lat: number;
  lon: number;
  estimated_aqi: number;
  window_aqi: number;
  selected_window: string;
  duration_minutes: number;
  end_time?: string;
  best_window: string;
  hourly_curve: CurvePoint[];
  confidence_pct: number;
  confidence_label: 'High' | 'Medium' | 'Low';
  closest_station: string;
  closest_distance_km: number;
  closest_age_minutes: number;
  stations_used: Station[];
};

export type Payload = {
  selected_window: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  simulate_stale: boolean;
  city: string;
  hourly_windows: string[];
  best_window: string;
  grounds: Ground[];
};

type GroundDef = { id: string; name: string; lat: number; lon: number };
type StationReading = {
  station_id: string;
  name: string;
  lat: number;
  lon: number;
  aqi: number;
  age_minutes: number;
};

// Matches src/api.py DIURNAL_ANCHORS
const DIURNAL_ANCHORS: [number, number][] = [
  [0, 1.13],
  [4, 1.09],
  [6, 1.18],
  [8, 1.25],
  [10, 1.05],
  [12, 0.88],
  [14, 0.78],
  [16, 0.82],
  [18, 1.08],
  [20, 1.22],
  [22, 1.18],
  [24, 1.13],
];

const JAIPUR_GROUNDS: GroundDef[] = [
  { id: 'mnit', name: 'MNIT Main Cricket Ground', lat: 26.864, lon: 75.8108 },
  { id: 'sms', name: 'SMS Stadium Practice Nets', lat: 26.8942, lon: 75.8032 },
  { id: 'kl_sharma', name: 'KL Sharma Memorial Ground', lat: 26.8515, lon: 75.792 },
  { id: 'vidyadhar', name: 'Vidyadhar Nagar Stadium', lat: 26.9635, lon: 75.7785 },
];

const CITY_PRESETS: Record<string, { lat: number; lon: number; label: string; baseAqi: number; grounds?: GroundDef[] }> = {
  jaipur: { lat: 26.9124, lon: 75.7873, label: 'Jaipur', baseAqi: 205, grounds: JAIPUR_GROUNDS },
  'new delhi': {
    lat: 28.6139,
    lon: 77.209,
    label: 'New Delhi',
    baseAqi: 285,
    grounds: [
      { id: 'kotla', name: 'Arun Jaitley Stadium Nets', lat: 28.6379, lon: 77.2432 },
      { id: 'jamia', name: 'Jamia Millia Cricket Ground', lat: 28.5616, lon: 77.2802 },
      { id: 'siri_fort', name: 'Siri Fort Sports Complex', lat: 28.5535, lon: 77.2167 },
      { id: 'roshanara', name: 'Roshanara Club Ground', lat: 28.6749, lon: 77.1972 },
    ],
  },
  delhi: {
    lat: 28.6139,
    lon: 77.209,
    label: 'Delhi',
    baseAqi: 285,
    grounds: [
      { id: 'kotla', name: 'Arun Jaitley Stadium Nets', lat: 28.6379, lon: 77.2432 },
      { id: 'jamia', name: 'Jamia Millia Cricket Ground', lat: 28.5616, lon: 77.2802 },
      { id: 'siri_fort', name: 'Siri Fort Sports Complex', lat: 28.5535, lon: 77.2167 },
      { id: 'roshanara', name: 'Roshanara Club Ground', lat: 28.6749, lon: 77.1972 },
    ],
  },
  mumbai: {
    lat: 19.076,
    lon: 72.8777,
    label: 'Mumbai',
    baseAqi: 158,
    grounds: [
      { id: 'wankhede', name: 'Wankhede Practice Pitches', lat: 18.9389, lon: 72.8258 },
      { id: 'shivaji_park', name: 'Shivaji Park Gymkhana', lat: 19.0283, lon: 72.8384 },
      { id: 'bkc', name: 'MCA BKC Cricket Ground', lat: 19.0652, lon: 72.8669 },
      { id: 'dy_patil', name: 'DY Patil Stadium Annex', lat: 19.0431, lon: 73.0268 },
    ],
  },
  bengaluru: {
    lat: 12.9716,
    lon: 77.5946,
    label: 'Bengaluru',
    baseAqi: 112,
    grounds: [
      { id: 'chinnaswamy', name: 'M. Chinnaswamy Stadium Nets', lat: 12.9788, lon: 77.5996 },
      { id: 'alur', name: 'KSCA Alur Cricket Ground', lat: 13.0638, lon: 77.4414 },
      { id: 'just_cricket', name: 'Just Cricket Academy', lat: 13.1004, lon: 77.5712 },
      { id: 'koramangala', name: 'Koramangala Turf Ground', lat: 12.9345, lon: 77.6248 },
    ],
  },
  bangalore: {
    lat: 12.9716,
    lon: 77.5946,
    label: 'Bangalore',
    baseAqi: 112,
    grounds: [
      { id: 'chinnaswamy', name: 'M. Chinnaswamy Stadium Nets', lat: 12.9788, lon: 77.5996 },
      { id: 'alur', name: 'KSCA Alur Cricket Ground', lat: 13.0638, lon: 77.4414 },
      { id: 'just_cricket', name: 'Just Cricket Academy', lat: 13.1004, lon: 77.5712 },
      { id: 'koramangala', name: 'Koramangala Turf Ground', lat: 12.9345, lon: 77.6248 },
    ],
  },
  kolkata: {
    lat: 22.5726,
    lon: 88.3639,
    label: 'Kolkata',
    baseAqi: 218,
    grounds: [
      { id: 'eden', name: 'Eden Gardens Practice Pitches', lat: 22.5646, lon: 88.3433 },
      { id: 'ju_salt_lake', name: 'Jadavpur Univ Salt Lake Campus', lat: 22.5602, lon: 88.4126 },
      { id: 'deshapriya', name: 'Deshapriya Park Nets', lat: 22.5176, lon: 88.3532 },
      { id: 'kalighat', name: 'Kalighat Club Ground', lat: 22.5593, lon: 88.3446 },
    ],
  },
  chennai: { lat: 13.0827, lon: 80.2707, label: 'Chennai', baseAqi: 124 },
  hyderabad: { lat: 17.385, lon: 78.4867, label: 'Hyderabad', baseAqi: 146 },
};

export function parseTimeToMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 14 * 60;
  return ((h * 60 + m) % 1440 + 1440) % 1440;
}

export function minutesToTime(value: number): string {
  const m = ((Math.round(value) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function diurnalFactor(minute: number): number {
  const hour = (((minute % 1440) + 1440) % 1440) / 60;
  for (let i = 0; i < DIURNAL_ANCHORS.length - 1; i++) {
    const [h0, f0] = DIURNAL_ANCHORS[i];
    const [h1, f1] = DIURNAL_ANCHORS[i + 1];
    if (hour >= h0 && hour <= h1) {
      return f0 + ((f1 - f0) * (hour - h0)) / (h1 - h0);
    }
  }
  return DIURNAL_ANCHORS[DIURNAL_ANCHORS.length - 1][1];
}

function windowAvg(baseAqi: number, startMinute: number, duration: number): number {
  let sum = 0;
  for (let m = startMinute; m < startMinute + duration; m++) {
    sum += baseAqi * diurnalFactor(m);
  }
  return Math.round(sum / duration);
}

function bestWindow(baseAqi: number, duration: number): string {
  let bestStart = 0;
  let bestScore = Infinity;
  for (let m = 0; m < 1440; m += 15) {
    const score = windowAvg(baseAqi, m, duration);
    if (score < bestScore) {
      bestScore = score;
      bestStart = m;
    }
  }
  return `${minutesToTime(bestStart)} - ${minutesToTime(bestStart + duration)}`;
}

function hourlyCurve(baseAqi: number): CurvePoint[] {
  return Array.from({ length: 24 }, (_, hour) => ({
    time: `${String(hour).padStart(2, '0')}:00`,
    minute: hour * 60,
    aqi: Math.round(baseAqi * diurnalFactor(hour * 60)),
  }));
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371.0;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildStationsForCity(cityKey: string, centerLat: number, centerLon: number, baseAqi: number, simulateStale: boolean): StationReading[] {
  if (cityKey === 'jaipur') {
    return [
      { station_id: 'CPCB_MALVIYA', name: 'Malviya Nagar Station', lat: 26.8549, lon: 75.8243, aqi: 215, age_minutes: 12 },
      { station_id: 'CPCB_ADARSH', name: 'Adarsh Nagar Station', lat: 26.898, lon: 75.828, aqi: 195, age_minutes: 20 },
      {
        station_id: 'CPCB_MANSAROVAR',
        name: 'Mansarovar Sector-12',
        lat: 26.858,
        lon: 75.768,
        aqi: simulateStale ? 142 : 235,
        age_minutes: simulateStale ? 255 : 18,
      },
      { station_id: 'CPCB_SHASTRI', name: 'Shastri Nagar Station', lat: 26.9502, lon: 75.7985, aqi: 155, age_minutes: 220 },
    ];
  }

  const offsets: [string, string, number, number, number, number][] = [
    ['CENTRAL', 'Central Station', 0.014, 0.016, 10, 12],
    ['NORTH', 'North Sector Sensor', 0.045, -0.018, -18, 22],
    ['SOUTH', 'South Basin Sensor', -0.042, 0.022, 16, 35],
    ['WEST', 'West Corridor Sensor', -0.018, -0.048, simulateStale ? -58 : 24, simulateStale ? 255 : 16],
    ['OUTER', 'Outer Ring Sensor', 0.068, 0.052, -32, 210],
  ];

  return offsets.map(([suffix, label, dLat, dLon, aqiDelta, age]) => ({
    station_id: `${cityKey.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${suffix}`,
    name: label,
    lat: Number((centerLat + dLat).toFixed(4)),
    lon: Number((centerLon + dLon).toFixed(4)),
    aqi: Math.max(35, baseAqi + aqiDelta),
    age_minutes: age,
  }));
}

function buildDirectionalGrounds(label: string, lat: number, lon: number): GroundDef[] {
  const dirs: [string, number, number][] = [
    ['North-East', 0.028, 0.025],
    ['South-West', -0.026, -0.028],
    ['North-West', 0.025, -0.03],
    ['South-East', -0.024, 0.032],
  ];
  return dirs.map(([dir, dLat, dLon], idx) => ({
    id: `${label.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${idx}`,
    name: `${label} ${dir} Cricket Ground`,
    lat: Number((lat + dLat).toFixed(4)),
    lon: Number((lon + dLon).toFixed(4)),
  }));
}

function scoreGround(
  ground: GroundDef,
  stations: StationReading[],
  startMinute: number,
  duration: number,
  requestedTime: string
): Ground {
  let weightedSum = 0;
  let totalWeight = 0;
  const contributing: (Station & { _rawWeight: number })[] = [];

  for (const st of stations) {
    const distKm = haversineKm(ground.lat, ground.lon, st.lat, st.lon);
    if (distKm > 35 && contributing.length >= 2) continue;
    const ageHours = st.age_minutes / 60;
    const spatialW = 1.0 / (distKm + 0.5) ** 1.5;
    const temporalW = Math.exp(-0.35 * ageHours);
    const weight = spatialW * temporalW;
    weightedSum += st.aqi * weight;
    totalWeight += weight;
    contributing.push({
      station_id: st.station_id,
      name: st.name,
      lat: st.lat,
      lon: st.lon,
      distance_km: Number(distKm.toFixed(2)),
      age_minutes: st.age_minutes,
      raw_aqi: st.aqi,
      weight_share: 0,
      _rawWeight: weight,
    });
  }

  const estimatedAqi = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 180;
  const closest = contributing.reduce((best, cur) => (cur.distance_km < best.distance_km ? cur : best), contributing[0]);
  const rawConf = Math.min(1.0, totalWeight / 0.65);
  const confidencePct = Math.round(rawConf * 100);
  const confidenceLabel: 'High' | 'Medium' | 'Low' =
    confidencePct >= 70 ? 'High' : confidencePct >= 40 ? 'Medium' : 'Low';

  const stationsUsed: Station[] = contributing
    .map(({ _rawWeight, ...rest }) => ({
      ...rest,
      weight_share: totalWeight > 0 ? Number(((_rawWeight / totalWeight) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.weight_share - a.weight_share);

  return {
    ground_id: ground.id,
    name: ground.name,
    lat: ground.lat,
    lon: ground.lon,
    estimated_aqi: estimatedAqi,
    window_aqi: windowAvg(estimatedAqi, startMinute, duration),
    selected_window: requestedTime,
    duration_minutes: duration,
    end_time: minutesToTime(startMinute + duration),
    best_window: bestWindow(estimatedAqi, duration),
    hourly_curve: hourlyCurve(estimatedAqi),
    confidence_pct: confidencePct,
    confidence_label: confidenceLabel,
    closest_station: closest?.name ?? 'Local Grid',
    closest_distance_km: closest?.distance_km ?? 1.5,
    closest_age_minutes: closest?.age_minutes ?? 15,
    stations_used: stationsUsed,
  };
}

export function buildFallbackPayload(opts: {
  city: string;
  time: string;
  duration: number;
  simulateStale: boolean;
  pin: [number, number] | null;
}): Payload {
  const normalized = opts.city.trim().toLowerCase();
  const presetKey =
    Object.keys(CITY_PRESETS).find((k) => normalized === k || normalized.includes(k)) ?? 'jaipur';
  const preset = CITY_PRESETS[presetKey];
  const isUnknownCustomCity =
    normalized !== '' &&
    !Object.keys(CITY_PRESETS).some((k) => normalized === k || normalized.includes(k));

  const centerLat = opts.pin ? opts.pin[0] : preset.lat;
  const centerLon = opts.pin ? opts.pin[1] : preset.lon;
  const cityLabel = isUnknownCustomCity ? opts.city.trim() : preset.label;
  const baseAqi = isUnknownCustomCity ? 165 : preset.baseAqi;

  let groundDefs: GroundDef[] = preset.grounds ?? buildDirectionalGrounds(cityLabel, centerLat, centerLon);
  if (isUnknownCustomCity) {
    groundDefs = buildDirectionalGrounds(cityLabel, centerLat, centerLon);
  }
  if (opts.pin) {
    groundDefs = [
      ...groundDefs,
      { id: 'custom_pin', name: 'Custom Practice Pin', lat: opts.pin[0], lon: opts.pin[1] },
    ];
  }

  const stations = buildStationsForCity(
    isUnknownCustomCity ? cityLabel : presetKey,
    centerLat,
    centerLon,
    baseAqi,
    opts.simulateStale
  );

  const startMinute = parseTimeToMinutes(opts.time);
  const scored = groundDefs
    .map((g) => scoreGround(g, stations, startMinute, opts.duration, opts.time))
    .sort((a, b) => a.window_aqi + (a.confidence_label === 'Low' ? 40 : 0) - (b.window_aqi + (b.confidence_label === 'Low' ? 40 : 0)));

  return {
    selected_window: opts.time,
    start_time: opts.time,
    end_time: minutesToTime(startMinute + opts.duration),
    duration_minutes: opts.duration,
    simulate_stale: opts.simulateStale,
    city: cityLabel,
    hourly_windows: Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`),
    best_window: scored[0]?.best_window ?? bestWindow(baseAqi, opts.duration),
    grounds: scored,
  };
}
