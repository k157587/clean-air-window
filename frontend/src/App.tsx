import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip as LeafletTooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ChevronDown,
  ChevronUp,
  CloudFog,
  Crosshair,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Wind,
  X,
} from 'lucide-react';
import {
  buildFallbackPayload,
  minutesToTime,
  parseTimeToMinutes,
  type Ground,
  type Payload,
  type Station,
} from './fallbackEngine';

const quickCities = ['Jaipur', 'New Delhi', 'Mumbai', 'Bengaluru', 'Kolkata'];

const stationCoords: Record<string, [number, number]> = {
  CPCB_MALVIYA: [26.8549, 75.8243],
  CPCB_ADARSH: [26.898, 75.828],
  CPCB_MANSAROVAR: [26.858, 75.768],
  CPCB_SHASTRI: [26.9502, 75.7985],
};

const groundIcon = L.divIcon({
  className: 'ground-pin',
  html: '<span>🏏</span>',
  iconSize: [34, 34],
  iconAnchor: [17, 30],
});
const stationIcon = L.divIcon({
  className: 'station-pin',
  html: '<span></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});
const customIcon = L.divIcon({
  className: 'custom-pin',
  html: '<span>✦</span>',
  iconSize: [34, 34],
  iconAnchor: [17, 30],
});

const fmtAge = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''} ago`.replace('  ago', ' ago') : `${m}m ago`;
const severity = (v: number) =>
  v <= 50 ? 'Good' : v <= 100 ? 'Satisfactory' : v <= 200 ? 'Moderate' : v <= 300 ? 'Poor' : 'Very Poor';
const sevClass = (v: number) => (v <= 100 ? 'good' : v <= 200 ? 'moderate' : 'poor');

function MapFocus({ point }: { point: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(point, 12, { duration: 0.55 });
  }, [map, point[0], point[1]]);
  return null;
}

function MapClickLayer({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click: (e) => onPick(e.latlng.lat, e.latlng.lng),
  });
  return null;
}

function App() {
  const [city, setCity] = useState('Jaipur');
  const [searchText, setSearchText] = useState('');
  const [time, setTime] = useState('14:00');
  const [duration, setDuration] = useState(120);
  const [stale, setStale] = useState(false);
  const [data, setData] = useState<Payload | null>(null);
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [expanded, setExpanded] = useState<string[]>([]);
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError('');
      try {
        const base = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
        const query = new URLSearchParams({
          city,
          time,
          duration: String(duration),
          simulate_stale: String(stale),
        });
        if (pin) {
          query.set('lat', String(pin[0]));
          query.set('lon', String(pin[1]));
          query.set('label', 'Custom Practice Pin');
        }
        const res = await fetch(`${base}/grounds?${query}`, { signal: controller.signal });
        if (!res.ok) throw new Error(`API returned ${res.status}`);
        const json = (await res.json()) as Payload;
        if (!alive) return;

        const grounds: Ground[] = [...json.grounds]
          .map((g) => ({
            ...g,
            hourly_curve: (g.hourly_curve ?? []).map((pt) => ({
              ...pt,
              minute: typeof pt.minute === 'number' ? pt.minute : parseTimeToMinutes(pt.time),
            })),
          }))
          .sort(
            (a, b) =>
              a.window_aqi + (a.confidence_label === 'Low' ? 40 : 0) -
              (b.window_aqi + (b.confidence_label === 'Low' ? 40 : 0))
          );

        setData({ ...json, grounds });
        setLive(true);
        setSelected((current) =>
          pin
            ? 'custom_pin'
            : grounds.some((g) => g.ground_id === current)
              ? current
              : grounds[0]?.ground_id ?? ''
        );
      } catch (err) {
        if (!alive || (err instanceof DOMException && err.name === 'AbortError')) return;
        const localData = buildFallbackPayload({ city, time, duration, simulateStale: stale, pin });
        setData(localData);
        setLive(false);
        setError('Backend unavailable — using interactive local simulation. Start SAM API for live cloud data.');
        setSelected((current) =>
          pin
            ? 'custom_pin'
            : localData.grounds.some((g) => g.ground_id === current)
              ? current
              : localData.grounds[0]?.ground_id ?? ''
        );
      } finally {
        if (alive) setLoading(false);
      }
    }

    load();
    return () => {
      alive = false;
      controller.abort();
    };
  }, [city, time, duration, stale, pin, retry]);

  const grounds = data?.grounds ?? [];
  const focus = grounds.find((g) => g.ground_id === selected) ?? grounds[0];

  const chart = useMemo(() => {
    if (focus?.hourly_curve?.length) return focus.hourly_curve;
    return buildFallbackPayload({ city, time, duration, simulateStale: stale, pin }).grounds[0]?.hourly_curve ?? [];
  }, [focus, city, time, duration, stale, pin]);

  const sliderGradient = useMemo(() => {
    const aqiColor = (aqi: number) =>
      aqi <= 100 ? '#10b981' : aqi <= 175 ? '#f59e0b' : aqi <= 225 ? '#f97316' : '#ef4444';
    const stops: string[] = [];
    for (let h = 5; h <= 21; h++) {
      const pt = chart.find((p) => p.minute === h * 60);
      const color = aqiColor(pt?.aqi ?? 160);
      const pct = (((h - 5) / 16) * 100).toFixed(2);
      stops.push(`${color} ${pct}%`);
    }
    return `linear-gradient(to right, ${stops.join(', ')})`;
  }, [chart]);

  const start = parseTimeToMinutes(time);
  const end = start + duration;
  const endTime = minutesToTime(end);
  const bandEnd = Math.min(1380, end);

  const center: [number, number] = pin ? [pin[0], pin[1]] : focus ? [focus.lat, focus.lon] : [26.89, 75.8];

  const stations = useMemo(() => {
    const result = new Map<string, { station: Station; coords: [number, number] }>();
    grounds.forEach((g) =>
      g.stations_used.forEach((s) => {
        const coords =
          s.lat != null && s.lon != null ? ([s.lat, s.lon] as [number, number]) : stationCoords[s.station_id];
        if (coords && !result.has(s.station_id)) {
          result.set(s.station_id, { station: s, coords });
        }
      })
    );
    return [...result.values()];
  }, [grounds]);

  const pickPin = (lat: number, lon: number) => {
    setPin([lat, lon]);
    setSelected('custom_pin');
    setExpanded([]);
  };

  const doSearch = (e?: FormEvent) => {
    e?.preventDefault();
    const next = searchText.trim();
    if (next) {
      setCity(next);
      setPin(null);
      setSearchText('');
      setSelected('');
    }
  };

  const toggle = (id: string) => setExpanded((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Wind size={21} />
          </div>
          <div>
            <div className="brand-title">Clear Air Window</div>
            <div className="brand-sub">Spatial-Temporal Air Quality &amp; Practice Scheduler</div>
          </div>
        </div>
        <div className="header-controls">
          <div className={`api-pill ${live ? 'is-live' : 'is-demo'}`}>
            <span className="status-dot" />
            {live ? 'LIVE API' : 'LOCAL SIM'}
          </div>
          <button
            className={`toggle-wrap ${stale ? 'active' : ''}`}
            onClick={() => setStale((v) => !v)}
            aria-pressed={stale}
          >
            <span className="toggle-label">
              <Radio size={15} /> Simulate stale sensor
            </span>
            <span className="switch">
              <span />
            </span>
          </button>
        </div>
      </header>

      {stale && (
        <div className="stale-banner">
          <span className="banner-icon">
            <AlertTriangle size={17} />
          </span>
          <div>
            <strong>Stale sensor simulation active</strong>
            <span>
              A nearby monitoring station is offline for 4+ hours. Confidence scores and ground rankings will adjust to
              reflect reduced freshness.
            </span>
          </div>
        </div>
      )}

      {error && (
        <div className="demo-banner">
          <CloudFog size={16} />
          <span>{error}</span>
          <button onClick={() => setRetry((v) => v + 1)}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      <main>
        <section className="intro-row">
          <div className="hero-copy">
            <div className="eyebrow">
              <span /> {(data?.city || city).toUpperCase()} · CAMPUS &amp; CLUB CRICKET
            </div>
            <h1>
              Find your <em>clear air</em> window.
            </h1>
            <p>Choose your location and practice slot to see where the air is clearest.</p>
            <form className="search-form" onSubmit={doSearch}>
              <Search size={17} />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search any city or cricket ground…"
                aria-label="Search city or cricket ground"
              />
              <button type="submit">Search</button>
            </form>
            <div className="quick-cities">
              {quickCities.map((c) => (
                <button
                  key={c}
                  className={city.toLowerCase() === c.toLowerCase() ? 'active' : ''}
                  onClick={() => {
                    setCity(c);
                    setPin(null);
                    setSelected('');
                  }}
                >
                  {c}
                </button>
              ))}
              {pin && (
                <button
                  className="active"
                  onClick={() => {
                    setPin(null);
                    setSelected('');
                  }}
                  title="Remove custom practice pin"
                >
                  <X size={11} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />
                  Clear pin
                </button>
              )}
            </div>
          </div>
          <div className="date-chip">
            <Activity size={16} />
            <span>SESSION WINDOW</span>
            <b>
              {time} – {endTime}
            </b>
          </div>
        </section>

        <section className="panel time-panel">
          <div className="section-heading">
            <div>
              <div className="kicker">01 / PRACTICE WINDOW</div>
              <h2>Pick your time on the pitch</h2>
            </div>
            <div className="selected-time">
              <span>START TIME</span>
              <strong>{time}</strong>
            </div>
          </div>

          <div className="time-controls">
            <input
              aria-label="Practice start time slider"
              className="time-slider"
              type="range"
              min="300"
              max="1260"
              step="15"
              style={{ background: sliderGradient }}
              value={Math.min(1260, Math.max(300, start))}
              onChange={(e) => setTime(minutesToTime(Number(e.target.value)))}
            />
            <input
              aria-label="Practice start time"
              className="native-time"
              type="time"
              value={time}
              onChange={(e) => e.target.value && setTime(e.target.value)}
            />
          </div>

          <div className="session-controls">
            <div className="duration-control">
              <span>SESSION LENGTH</span>
              {[60, 120, 180].map((d) => (
                <button key={d} className={duration === d ? 'chosen' : ''} onClick={() => setDuration(d)}>
                  {d / 60} hr{d > 60 ? 's' : ''}
                </button>
              ))}
            </div>
            <div className="session-end">
              <span>END TIME</span>
              <b>
                {time} – {endTime}
              </b>
            </div>
            <button
              className="best-window"
              onClick={() => {
                const best = (focus?.best_window ?? data?.best_window ?? '14:00 - 16:00').split(' - ')[0];
                setTime(best);
              }}
            >
              <ArrowDownRight size={14} /> Jump to best window{' '}
              <b>{focus?.best_window ?? data?.best_window ?? '14:00 - 16:00'}</b>
            </button>
          </div>

          <div className="chart-heading">
            <div>
              <span className="chart-dot" /> Estimated AQI <small>· {focus?.name ?? 'Selected ground'}</small>
            </div>
            <div className="chart-hint">
              <ArrowDownRight size={14} /> Lower is cleaner
            </div>
          </div>

          <div className="chart-area">
            {loading ? (
              <div className="chart-skeleton" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart} margin={{ top: 14, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="aqiFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#36a77c" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#36a77c" stopOpacity={0.015} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#edf1ee" vertical={false} />
                  <XAxis
                    dataKey="minute"
                    type="number"
                    domain={[0, 1380]}
                    ticks={[0, 180, 360, 540, 720, 900, 1080, 1260]}
                    tickFormatter={(v: number) => minutesToTime(v)}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#89958e', fontSize: 10 }}
                    dy={9}
                  />
                  <YAxis
                    ticks={[0, 100, 200, 300]}
                    domain={[0, (dataMax: number) => Math.max(300, Math.ceil(dataMax / 50) * 50)]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#a1aaa5', fontSize: 10 }}
                  />
                  <Tooltip
                    contentStyle={{ border: '1px solid #e3eae5', borderRadius: 12 }}
                    labelFormatter={(v) => `Time: ${minutesToTime(Number(v))}`}
                    formatter={(v: number) => [`${v} AQI`, 'Estimated']}
                  />
                  <ReferenceArea
                    x1={start}
                    x2={bandEnd > start ? bandEnd : start + 15}
                    fill="#51aa7c"
                    fillOpacity={0.18}
                    stroke="#23825f"
                    strokeOpacity={0.45}
                  />
                  <ReferenceLine
                    y={50}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    strokeOpacity={0.75}
                    label={{ value: 'Good (50)', position: 'insideBottomRight', fill: '#059669', fontSize: 10, fontWeight: 600 }}
                  />
                  <ReferenceLine
                    y={100}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    strokeOpacity={0.8}
                    label={{ value: 'Moderate (100)', position: 'insideBottomRight', fill: '#d97706', fontSize: 10, fontWeight: 600 }}
                  />
                  <ReferenceLine
                    y={200}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    strokeOpacity={0.8}
                    label={{ value: 'Poor (200)', position: 'insideTopRight', fill: '#dc2626', fontSize: 10, fontWeight: 600 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="aqi"
                    stroke="#23825f"
                    strokeWidth={2.5}
                    fill="url(#aqiFill)"
                    activeDot={{ r: 5, fill: '#23825f', stroke: 'white', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="chart-foot">
            <span>24-hour forecast · practice window ({time} – {endTime}) highlighted</span>
            <span>
              <span className="dip-mark" /> Session
            </span>
          </div>
        </section>

        <div className="content-grid">
          <section className="grounds-section">
            <div className="section-heading list-heading">
              <div>
                <div className="kicker">02 / GROUND RANKINGS</div>
                <h2>Best air for your innings</h2>
              </div>
              <span className="ground-count">{grounds.length} GROUNDS</span>
            </div>

            {loading ? (
              <div className="cards-loading">
                {[1, 2, 3].map((i) => (
                  <div className="skeleton-card" key={i} />
                ))}
              </div>
            ) : (
              <div className="ground-list">
                {grounds.map((g, i) => {
                  const active = g.ground_id === focus?.ground_id;
                  const open = expanded.includes(g.ground_id);
                  const old = g.closest_age_minutes >= 180;
                  return (
                    <article
                      key={g.ground_id}
                      className={`ground-card ${active ? 'selected' : ''}`}
                      onClick={() => setSelected(g.ground_id)}
                    >
                      <div className="rank-col">
                        <div className={`rank-badge ${i === 0 ? 'top-rank' : ''}`}>{i === 0 ? '#1' : `#${i + 1}`}</div>
                        {i === 0 && <span>TOP PICK</span>}
                      </div>
                      <div className="ground-main">
                        <div className="ground-title-row">
                          <div>
                            <h3>{g.name}</h3>
                            <div className="location-line">
                              <MapPin size={12} />
                              {g.lat.toFixed(3)}° N, {g.lon.toFixed(3)}° E
                            </div>
                          </div>
                          <div className="aqi-block">
                            <strong className={sevClass(g.window_aqi)}>{g.window_aqi}</strong>
                            <span>WINDOW AQI</span>
                          </div>
                        </div>

                        <div className="card-metrics">
                          <span className={`severity ${sevClass(g.window_aqi)}`}>
                            <i />
                            {severity(g.window_aqi)}
                          </span>
                          <span className="baseline">
                            Baseline <b>{g.estimated_aqi}</b>
                          </span>
                          <span className={`confidence ${g.confidence_label.toLowerCase()}`}>
                            <ShieldCheck size={13} />
                            {g.confidence_label} · {g.confidence_pct}%
                          </span>
                        </div>

                        <div className="freshness">
                          <Crosshair size={13} />
                          <b>{g.closest_station}</b>
                          <span>·</span>
                          <span>{g.closest_distance_km.toFixed(1)} km</span>
                          <span>·</span>
                          <span className={old ? 'old-age' : ''}>{fmtAge(g.closest_age_minutes)}</span>
                        </div>

                        {(g.confidence_label === 'Low' || old) && (
                          <div className="warning-callout">
                            <AlertTriangle size={14} />
                            <span>
                              <b>Stale data warning:</b> Closest reading is{' '}
                              {fmtAge(g.closest_age_minutes).replace(' ago', ' old')}
                            </span>
                          </div>
                        )}

                        <button
                          className="breakdown-toggle"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle(g.ground_id);
                          }}
                        >
                          Sensor breakdown {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </button>

                        {open && (
                          <div className="sensor-breakdown">
                            {g.stations_used.map((s) => (
                              <div className="sensor-row" key={s.station_id}>
                                <div className="sensor-top">
                                  <span>
                                    <span className="sensor-dot" />
                                    {s.name}
                                  </span>
                                  <b>{s.weight_share}%</b>
                                </div>
                                <div className="weight-track">
                                  <i style={{ width: `${s.weight_share}%` }} />
                                </div>
                                <div className="sensor-meta">
                                  <span>{s.distance_km.toFixed(1)} km away</span>
                                  <span>{fmtAge(s.age_minutes)}</span>
                                  <span>AQI {s.raw_aqi}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="map-column">
            <div className="section-heading map-heading">
              <div>
                <div className="kicker">03 / SENSOR NETWORK</div>
                <h2>Ground &amp; station map</h2>
              </div>
              <span className="live-legend">
                <i /> {live ? 'LIVE' : 'SIM'}
              </span>
            </div>

            <div className="map-card">
              <MapContainer center={[26.89, 75.8]} zoom={11} scrollWheelZoom={false}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapFocus point={center} />
                <MapClickLayer onPick={pickPin} />
                {grounds.map((g) => (
                  <Marker
                    key={g.ground_id}
                    position={[g.lat, g.lon]}
                    icon={g.ground_id === 'custom_pin' ? customIcon : groundIcon}
                    eventHandlers={{ click: () => setSelected(g.ground_id) }}
                  >
                    <Popup>
                      <b>{g.name}</b>
                      <br />
                      {g.window_aqi} window AQI
                    </Popup>
                  </Marker>
                ))}
                {stations.map(({ station: s, coords }) => (
                  <Marker key={s.station_id} position={coords} icon={stationIcon}>
                    <Popup>
                      <b>{s.name}</b>
                      <br />
                      AQI {s.raw_aqi} · {fmtAge(s.age_minutes)}
                    </Popup>
                  </Marker>
                ))}
                {focus?.stations_used.map((s) => {
                  const coords =
                    s.lat != null && s.lon != null
                      ? ([s.lat, s.lon] as [number, number])
                      : stationCoords[s.station_id];
                  if (!coords) return null;
                  return (
                    <Polyline
                      key={s.station_id}
                      positions={[[focus.lat, focus.lon], coords]}
                      pathOptions={{ color: '#29966e', weight: 2, dashArray: '6 7', opacity: 0.8 }}
                    >
                      <LeafletTooltip sticky>
                        {s.distance_km.toFixed(1)} km · {s.weight_share}% weight
                      </LeafletTooltip>
                    </Polyline>
                  );
                })}
              </MapContainer>
              <div className="map-overlay">
                <span>
                  <i className="map-ground-dot">🏏</i> Cricket ground
                </span>
                <span>
                  <i className="map-station-dot" /> Air-quality grid
                </span>
              </div>
              <div className="map-instruction">Click the map to evaluate a custom practice pin</div>
            </div>

            <div className="map-note">
              <MapPin size={14} />
              <span>Dashed lines connect the selected ground to its contributing sensors.</span>
            </div>

            <div className="selected-ground-mini">
              <div className="mini-icon">
                <MapPin size={16} />
              </div>
              <div>
                <span>SELECTED GROUND</span>
                <b>{focus?.name ?? 'Loading…'}</b>
              </div>
              <div className="mini-aqi">
                <b>{focus?.window_aqi ?? '—'}</b>
                <span>AQI</span>
              </div>
            </div>
          </aside>
        </div>

        <footer>
          <div>
            <span className="footer-logo">
              <Wind size={15} />
            </span>
            <b>Clear Air Window</b>
            <span>Campus cricket, with a clearer view.</span>
          </div>
          <span>Air quality estimates are for scheduling guidance.</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
