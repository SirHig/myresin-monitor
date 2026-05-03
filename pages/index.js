import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer,
} from 'recharts';

function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const FEED_COLORS = { HDPE: '#f59e0b', LLDPE: '#3b82f6', 'Plastics Market': '#a78bfa' };

function NewsSection() {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    fetch('/api/resin-news')
      .then((r) => r.json())
      .then(({ news: n, error: e }) => {
        if (e) throw new Error(e);
        setNews(n || []);
        setLoading(false);
      })
      .catch((e) => { setError(e.message); setLoading(false); });
  }, []);

  const tabs = ['All', 'HDPE', 'LLDPE', 'Plastics Market'];
  const filtered = filter === 'All' ? news : news.filter((n) => n.feed === filter);

  return (
    <div className="bg-[#1a1a1f] border border-[#2a2a32] rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-base font-semibold text-white">Market News</h2>
        <div className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                filter === t ? 'bg-amber-500 text-black' : 'bg-[#2a2a32] text-slate-300 hover:bg-[#3a3a44]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-10">
          <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      {error && <p className="text-red-400 text-sm py-4">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <p className="text-slate-500 text-sm py-4">No news found.</p>
      )}
      {!loading && !error && (
        <ul className="divide-y divide-[#2a2a32]">
          {filtered.map((item, i) => (
            <li key={i} className="py-3 flex flex-col gap-1">
              <a
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-slate-100 hover:text-amber-400 transition-colors leading-snug"
              >
                {item.title}
              </a>
              <div className="flex items-center gap-2 text-xs">
                {item.feed && (
                  <span
                    className="px-1.5 py-0.5 rounded font-medium"
                    style={{ color: FEED_COLORS[item.feed] || '#94a3b8', background: 'rgba(255,255,255,0.05)' }}
                  >
                    {item.feed}
                  </span>
                )}
                {item.source && <span className="text-slate-500">{item.source}</span>}
                <span className="text-slate-600 ml-auto">{timeAgo(item.pubDate)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Headline grade IDs
const HEADLINE = { HDPE: 33609, LLDPE: 33592 };

// Resin accent colours
const COLORS = { HDPE: '#f59e0b', LLDPE: '#3b82f6' };

function fmt(n, d = 2) {
  if (n == null || isNaN(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[+m - 1]} ${+d}, ${y}`;
}

function ChangeChip({ value }) {
  if (value == null || isNaN(value)) return null;
  const pos = value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-sm font-semibold px-1.5 py-0.5 rounded ${pos ? 'text-emerald-400' : 'text-red-400'}`}>
      {pos ? '▲' : '▼'} {pos ? '+' : ''}{fmt(value)}¢
    </span>
  );
}

function KpiCard({ title, main, sub, accent, children }) {
  return (
    <div className="bg-[#1a1a1f] border border-[#2a2a32] rounded-xl p-5 flex flex-col gap-2">
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">{title}</p>
      <p className="text-3xl font-bold font-mono" style={{ color: accent || '#fff' }}>{main}</p>
      {sub && <p className="text-sm text-slate-400">{sub}</p>}
      {children}
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1a1a1f] border border-[#2a2a32] rounded-lg p-3 text-sm shadow-xl">
      <p className="text-slate-400 mb-1">{fmtDate(label)}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.color }} className="font-mono font-semibold">
          {fmt(p.value)}¢/lb
        </p>
      ))}
    </div>
  );
}

function ChartPanel({ title, history, color, loading }) {
  const [range, setRange] = useState('2y');
  const [sliderStart, setSliderStart] = useState(0);
  const [sliderEnd, setSliderEnd] = useState(0);

  const RANGES = [
    { label: 'YTD', key: 'ytd' },
    { label: '1Y', key: '1y' },
    { label: '2Y', key: '2y' },
    { label: '5Y', key: '5y' },
    { label: 'Max', key: 'max' },
    { label: 'Custom', key: 'custom' },
  ];

  useEffect(() => {
    setSliderStart(0);
    setSliderEnd(Math.max(0, history.length - 1));
  }, [range, history.length]);

  const filtered = useMemo(() => {
    if (!history.length) return [];
    const now = new Date();
    const cutoff = (years) => {
      const d = new Date(now);
      d.setFullYear(d.getFullYear() - years);
      return d.toISOString().split('T')[0];
    };
    if (range === 'ytd') return history.filter((d) => d.date >= `${new Date().getFullYear()}-01-01`);
    if (range === '1y') return history.filter((d) => d.date >= cutoff(1));
    if (range === '2y') return history.filter((d) => d.date >= cutoff(2));
    if (range === '5y') return history.filter((d) => d.date >= cutoff(5));
    if (range === 'custom') return history.slice(sliderStart, sliderEnd + 1);
    return history; // max
  }, [history, range, sliderStart, sliderEnd]);

  const xFmt = (val) => {
    if (!val) return '';
    const d = new Date(val + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  };

  const yDomain = useMemo(() => {
    if (!filtered.length) return ['auto', 'auto'];
    const vals = filtered.map((d) => d.avg).filter(Boolean);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = (max - min) * 0.1 || 5;
    return [Math.floor(min - pad), Math.ceil(max + pad)];
  }, [filtered]);

  return (
    <div className="bg-[#1a1a1f] border border-[#2a2a32] rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-base font-semibold text-white">{title}</h2>
        <div className="flex flex-wrap gap-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                range === r.key ? 'bg-amber-500 text-black' : 'bg-[#2a2a32] text-slate-300 hover:bg-[#3a3a44]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {range === 'custom' && history.length > 1 && (
        <div className="mb-4 space-y-2 px-1">
          <div className="flex justify-between text-xs text-slate-400">
            <span>{fmtDate(history[sliderStart]?.date)}</span>
            <span>{fmtDate(history[sliderEnd]?.date)}</span>
          </div>
          <input type="range" min={0} max={history.length - 1} value={sliderStart}
            onChange={(e) => { const v = +e.target.value; if (v < sliderEnd) setSliderStart(v); }}
            className="w-full accent-amber-500" />
          <input type="range" min={0} max={history.length - 1} value={sliderEnd}
            onChange={(e) => { const v = +e.target.value; if (v > sliderStart) setSliderEnd(v); }}
            className="w-full accent-amber-500" />
          <p className="text-xs text-slate-500 text-center">{filtered.length} weeks</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: color, borderTopColor: 'transparent' }} />
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={filtered} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2a2a32" />
            <XAxis
              dataKey="date"
              tickFormatter={xFmt}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              interval={Math.max(0, Math.floor(filtered.length / 8) - 1)}
              stroke="#2a2a32"
            />
            <YAxis domain={yDomain} tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#2a2a32"
              tickFormatter={(v) => `${v}¢`} width={50} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="linear" dataKey="avg" stroke={color} dot={false} strokeWidth={2}
              activeDot={{ r: 4, fill: color }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

export default function Home() {
  const [grades, setGrades] = useState({ HDPE: [], LLDPE: [] });
  const [fetchedAt, setFetchedAt] = useState(null);
  const [initLoading, setInitLoading] = useState(true);
  const [error, setError] = useState(null);

  // Selected grade IDs for charts
  const [selectedHDPE, setSelectedHDPE] = useState(HEADLINE.HDPE);
  const [selectedLLDPE, setSelectedLLDPE] = useState(HEADLINE.LLDPE);

  // History cache: { [gradeId]: [{date,avg,low,high,change}] }
  const [histCache, setHistCache] = useState({});
  const [histLoading, setHistLoading] = useState({});

  // Load grades + current prices on mount
  useEffect(() => {
    fetch('/api/resin-data')
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(({ grades: g, fetchedAt: fa }) => {
        setGrades(g);
        setFetchedAt(fa);
        setInitLoading(false);
      })
      .catch((e) => { setError(e.message); setInitLoading(false); });
  }, []);

  const loadHistory = useCallback((id) => {
    if (histCache[id] || histLoading[id]) return;
    setHistLoading((prev) => ({ ...prev, [id]: true }));
    fetch(`/api/resin-data?gradeId=${id}`)
      .then((r) => r.json())
      .then(({ history }) => {
        setHistCache((prev) => ({ ...prev, [id]: history }));
        setHistLoading((prev) => ({ ...prev, [id]: false }));
      })
      .catch(() => setHistLoading((prev) => ({ ...prev, [id]: false })));
  }, [histCache, histLoading]);

  // Load headline histories on mount once grades are ready
  useEffect(() => {
    if (!initLoading) {
      loadHistory(HEADLINE.HDPE);
      loadHistory(HEADLINE.LLDPE);
    }
  }, [initLoading]); // eslint-disable-line

  // Load history when selection changes
  useEffect(() => { if (selectedHDPE) loadHistory(selectedHDPE); }, [selectedHDPE]); // eslint-disable-line
  useEffect(() => { if (selectedLLDPE) loadHistory(selectedLLDPE); }, [selectedLLDPE]); // eslint-disable-line

  const kpi = (resinKey, selectedId) => {
    const gradeList = grades[resinKey] || [];
    const grade = gradeList.find((g) => g.id === selectedId) || gradeList[0];
    if (!grade) return null;
    const hist = histCache[selectedId] || [];
    const ytdData = hist.filter((d) => d.date >= `${new Date().getFullYear()}-01-01`);
    return {
      current: grade.current,
      change: grade.change,
      date: grade.date,
      ytdHigh: ytdData.length ? Math.max(...ytdData.map((d) => d.avg)) : null,
      ytdLow: ytdData.length ? Math.min(...ytdData.map((d) => d.avg)) : null,
      ytdFirst: ytdData[0]?.avg || null,
      ytdChangePct: ytdData.length > 1
        ? ((grade.current - ytdData[0].avg) / ytdData[0].avg) * 100 : null,
    };
  };

  const hdpeKpi = kpi('HDPE', selectedHDPE);
  const lldpeKpi = kpi('LLDPE', selectedLLDPE);

  const lastUpdated = fetchedAt
    ? new Date(fetchedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })
    : null;

  const GradeSelect = ({ resinKey, value, onChange, color }) => (
    <select
      value={value}
      onChange={(e) => onChange(+e.target.value)}
      className="bg-[#0f0f11] border border-[#2a2a32] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-500"
      style={{ accentColor: color }}
    >
      {(grades[resinKey] || []).map((g) => (
        <option key={g.id} value={g.id}>{g.name}</option>
      ))}
    </select>
  );

  return (
    <div className="min-h-screen bg-[#0f0f11] text-white">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">
              <span className="text-amber-500">Resin</span> Price Monitor
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              HDPE &amp; LLDPE · North America · Source: Plastics News · ¢/lb
            </p>
          </div>
          {lastUpdated && (
            <p className="text-xs text-slate-500 mt-1">
              Last updated: <span className="text-slate-300">{lastUpdated}</span>
            </p>
          )}
        </div>

        {initLoading && (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-slate-400 text-sm">Fetching resin prices…</p>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-950 border border-red-800 rounded-xl p-5">
            <p className="text-red-300 font-semibold">Failed to load data</p>
            <p className="text-red-400 text-sm mt-1">{error}</p>
          </div>
        )}

        {!initLoading && !error && (
          <>
            {/* Grade selectors */}
            <div className="flex flex-wrap gap-6 items-center">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: COLORS.HDPE }}>HDPE</span>
                <GradeSelect resinKey="HDPE" value={selectedHDPE} onChange={setSelectedHDPE} color={COLORS.HDPE} />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: COLORS.LLDPE }}>LLDPE</span>
                <GradeSelect resinKey="LLDPE" value={selectedLLDPE} onChange={setSelectedLLDPE} color={COLORS.LLDPE} />
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {hdpeKpi && (
                <>
                  <KpiCard title="HDPE Current" main={`${fmt(hdpeKpi.current)}¢`} sub={hdpeKpi.date} accent={COLORS.HDPE}>
                    <ChangeChip value={hdpeKpi.change} />
                  </KpiCard>
                  <KpiCard title="HDPE YTD" accent={COLORS.HDPE}
                    main={hdpeKpi.ytdChangePct != null ? `${hdpeKpi.ytdChangePct >= 0 ? '+' : ''}${fmt(hdpeKpi.ytdChangePct)}%` : '—'}
                    sub={hdpeKpi.ytdHigh != null ? `H: ${fmt(hdpeKpi.ytdHigh)}¢  ·  L: ${fmt(hdpeKpi.ytdLow)}¢` : 'No YTD data'}
                  />
                </>
              )}
              {lldpeKpi && (
                <>
                  <KpiCard title="LLDPE Current" main={`${fmt(lldpeKpi.current)}¢`} sub={lldpeKpi.date} accent={COLORS.LLDPE}>
                    <ChangeChip value={lldpeKpi.change} />
                  </KpiCard>
                  <KpiCard title="LLDPE YTD" accent={COLORS.LLDPE}
                    main={lldpeKpi.ytdChangePct != null ? `${lldpeKpi.ytdChangePct >= 0 ? '+' : ''}${fmt(lldpeKpi.ytdChangePct)}%` : '—'}
                    sub={lldpeKpi.ytdHigh != null ? `H: ${fmt(lldpeKpi.ytdHigh)}¢  ·  L: ${fmt(lldpeKpi.ytdLow)}¢` : 'No YTD data'}
                  />
                </>
              )}
            </div>

            {/* Charts */}
            <ChartPanel
              title={`HDPE — ${(grades.HDPE || []).find((g) => g.id === selectedHDPE)?.name || ''} (¢/lb)`}
              history={histCache[selectedHDPE] || []}
              color={COLORS.HDPE}
              loading={!!histLoading[selectedHDPE]}
            />
            <ChartPanel
              title={`LLDPE — ${(grades.LLDPE || []).find((g) => g.id === selectedLLDPE)?.name || ''} (¢/lb)`}
              history={histCache[selectedLLDPE] || []}
              color={COLORS.LLDPE}
              loading={!!histLoading[selectedLLDPE]}
            />
            <NewsSection />
          </>
        )}

        <footer className="border-t border-[#2a2a32] pt-4 pb-2 text-xs text-slate-500 flex flex-wrap justify-between gap-2">
          <span>Source: Plastics News · North America commodity thermoplastics · V2 (mid-range volume) pricing · ¢/lb</span>
          <span>Resin Price Monitor</span>
        </footer>

      </div>
    </div>
  );
}
