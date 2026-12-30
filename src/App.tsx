import { useState, useEffect, useMemo } from 'react';
import {
  Calendar, MapPin, Share2, Copy, Check, Clock, Compass,
  Sparkles, AlertTriangle, ShieldCheck, Code, Globe, RefreshCw, Star, Sun, Moon
} from 'lucide-react';

interface LocationItem {
  id: string;
  nameHi: string;
  nameEn: string;
  stateHi: string;
  stateEn: string;
  countryHi: string;
  countryEn: string;
  lat: number;
  lon: number;
  tz: string;
}

const INTEGRATION_SNIPPET = `<!-- Drop-in Patch for https://shrisanatanam.com/vedic-astrology-&-guidance/daily-panchang -->
<script>
(function () {
  const PANCHANG_API = "https://engine.jyotisham.dgmine.in/panchang";

  // 1) Replace hardcoded DIST search with worldwide Hindi/English search API
  window.searchLocations = async function (query, limit = 25) {
    const res = await fetch(\`\${PANCHANG_API}/locations/search?q=\${encodeURIComponent(query || "")}&limit=\${limit}\`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error || "Location search failed");
    return json.data; // [{ nameHi, nameEn, stateHi, stateEn, countryHi, countryEn, lat, lon, tz }]
  };

  // 2) Replace dummy DAYS, BASE, sun(), PLIST, FEST, lagnas() with live Drik Ganita API
  window.loadDailyPanchang = async function (dateStr, loc) {
    const params = new URLSearchParams({
      date: dateStr,
      lat: String(loc.lat),
      lon: String(loc.lon),
      tz: loc.tz || "",
      name: loc.nameHi ? \`\${loc.nameHi} (\${loc.nameEn})\` : (loc.nameEn || "")
    });
    const res = await fetch(\`\${PANCHANG_API}/daily?\${params}\`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error || "Daily panchang failed");
    const d = json.data;

    // Map directly into existing single-file HTML structures (zero UI changes required):
    window.BASE = {
      date: d.meta.date,
      weekdayHi: d.meta.weekdayHi,
      ayanamsha: d.meta.ayanamsha.formatted,
      sunrise: d.sun.sunrise.standard,
      sunriseVedic: d.sun.sunrise.vedic,
      sunset: d.sun.sunset.standard,
      sunsetVedic: d.sun.sunset.vedic,
      dinKaal: d.sun.dinKaal.standard,
      dinKaalVedic: d.sun.dinKaal.vedic,
      moonrise: d.moon.moonrise ? d.moon.moonrise.standard : "नहीं",
      moonset: d.moon.moonset ? d.moon.moonset.standard : "नहीं",
      moonRashi: d.moon.moonRashi,
      moonTill: d.moon.moonRashiTill.label,
      moonNext: d.moon.moonRashiNext,
      paksha: d.moon.paksha,
      illumination: d.moon.illumination,
      vikram: d.samvat.vikram,
      vikramSamvatsar: d.samvat.vikramSamvatsar,
      shaka: d.samvat.shaka,
      kali: d.samvat.kali,
      ayan: d.samvat.ayan,
      ritu: d.samvat.ritu,
      maas: d.samvat.purnimantMaas,
      amantMaas: d.samvat.amantMaas,
      sauraMaas: d.samvat.sauraMaas,
      tithi: d.panchang.tithi,
      nakshatra: d.panchang.nakshatra,
      yoga: d.panchang.yoga,
      karan: d.panchang.karan,
      abhijit: d.muhurat.abhijit,
      rahu: d.muhurat.rahuKaal,
      yamaganda: d.muhurat.yamaganda,
      gulika: d.muhurat.gulika,
      dushtMuhurta: d.muhurat.dushtMuhurta,
      kantaka: d.muhurat.kantaka,
      yamaghanta: d.muhurat.yamaghanta,
      kulika: d.muhurat.kulika,
      kalavela: d.muhurat.kalavela,
      dishaShool: d.muhurat.dishaShool,
      doGhati: d.muhurat.doGhati,
      horaSunrise: d.hora.sunriseToSunrise,
      horaMidnight: d.hora.midnightToMidnight,
      choghadiyaDay: d.choghadiya.day,
      choghadiyaNight: d.choghadiya.night,
      tarabala: d.bal.tarabala,
      chandrabala: d.bal.chandrabala,
      shareText: d.shareText
    };
    window.PLIST = d.planets.map(p => ({
      s: p.shortHi, name: p.planetHi, r: p.rashiIndex,
      deg: p.degreeStr, lon: p.siderealLongitude, retro: p.isRetrograde
    }));
    window.FEST = d.festivals;
    window.LAGNAS = d.lagna.transitions;
    window.DAYS = [window.BASE];
    return d;
  };

  // 3) Replace weekly Rahu Kaal table
  window.loadRahuWeek = async function (dateStr, loc) {
    const res = await fetch(\`\${PANCHANG_API}/rahu-week?date=\${dateStr}&lat=\${loc.lat}&lon=\${loc.lon}&tz=\${encodeURIComponent(loc.tz || "")}\`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    return json.data;
  };

  // 4) Replace monthly PANCHAK & BHADRA arrays
  window.loadPanchak = async function (yearMonth, loc) {
    const res = await fetch(\`\${PANCHANG_API}/panchak?month=\${yearMonth}&lat=\${loc.lat}&lon=\${loc.lon}&tz=\${encodeURIComponent(loc.tz || "")}\`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    window.PANCHAK = json.data;
    return json.data;
  };

  window.loadBhadra = async function (yearMonth, loc) {
    const res = await fetch(\`\${PANCHANG_API}/bhadra?month=\${yearMonth}&lat=\${loc.lat}&lon=\${loc.lon}&tz=\${encodeURIComponent(loc.tz || "")}\`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    window.BHADRA = json.data;
    return json.data;
  };
})();
</script>`;

// North Indian Diamond Chart house center coordinates (viewBox 0 0 240 240)
const HOUSE_COORDS: Record<number, { numX: number; numY: number; pX: number; pY: number }> = {
  1:  { numX: 120, numY: 50,  pX: 120, pY: 72 },
  2:  { numX: 60,  numY: 22,  pX: 60,  pY: 42 },
  3:  { numX: 24,  numY: 55,  pX: 30,  pY: 75 },
  4:  { numX: 52,  numY: 120, pX: 64,  pY: 120 },
  5:  { numX: 24,  numY: 185, pX: 30,  pY: 168 },
  6:  { numX: 60,  numY: 222, pX: 60,  pY: 202 },
  7:  { numX: 120, numY: 194, pX: 120, pY: 170 },
  8:  { numX: 180, numY: 222, pX: 180, pY: 202 },
  9:  { numX: 216, numY: 185, pX: 206, pY: 168 },
  10: { numX: 188, numY: 120, pX: 176, pY: 120 },
  11: { numX: 216, numY: 55,  pX: 206, pY: 75 },
  12: { numX: 180, numY: 22,  pX: 180, pY: 42 }
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'muhurat' | 'hora' | 'lagna' | 'panchak' | 'bhadra' | 'rahu' | 'api' | 'code'>('dashboard');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [selectedLoc, setSelectedLoc] = useState<LocationItem>({
    id: 'morena',
    nameHi: 'मुरैना',
    nameEn: 'Morena',
    stateHi: 'मध्य प्रदेश',
    stateEn: 'Madhya Pradesh',
    countryHi: 'भारत',
    countryEn: 'India',
    lat: 26.50,
    lon: 78.00,
    tz: 'Asia/Kolkata'
  });

  const [panchangData, setPanchangData] = useState<any>(null);
  const [rahuWeek, setRahuWeek] = useState<any[]>([]);
  const [panchakData, setPanchakData] = useState<any[]>([]);
  const [bhadraData, setBhadraData] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [horaMode, setHoraMode] = useState<'sunriseToSunrise' | 'midnightToMidnight'>('sunriseToSunrise');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/panchang/locations/search?q=${encodeURIComponent(searchQuery)}&limit=15`, { signal: controller.signal })
      .then(res => res.json())
      .then(json => { if (json.success) setLocations(json.data); })
      .catch(() => {});
    return () => controller.abort();
  }, [searchQuery]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      date,
      lat: String(selectedLoc.lat),
      lon: String(selectedLoc.lon),
      tz: selectedLoc.tz,
      name: `${selectedLoc.nameHi} (${selectedLoc.nameEn})`
    });
    fetch(`/panchang/daily?${params}`)
      .then(res => res.json())
      .then(json => {
        if (json.success) setPanchangData(json.data);
        else setError(json.error || 'Failed to compute Panchang');
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, [date, selectedLoc]);

  useEffect(() => {
    const month = date.slice(0, 7);
    const q = `lat=${selectedLoc.lat}&lon=${selectedLoc.lon}&tz=${encodeURIComponent(selectedLoc.tz)}`;
    fetch(`/panchang/panchak?month=${month}&${q}`)
      .then(r => r.json()).then(j => { if (j.success) setPanchakData(j.data); }).catch(() => {});
    fetch(`/panchang/bhadra?month=${month}&${q}`)
      .then(r => r.json()).then(j => { if (j.success) setBhadraData(j.data); }).catch(() => {});
    fetch(`/panchang/rahu-week?date=${date}&${q}`)
      .then(r => r.json()).then(j => { if (j.success) setRahuWeek(j.data); }).catch(() => {});
  }, [date, selectedLoc]);

  const planetsByHouse = useMemo(() => {
    const map: Record<number, { rashiNum: number; planets: string[] }> = {};
    if (!panchangData?.lagna || !panchangData?.planets) return map;
    const lagnaIdx = panchangData.lagna.lagnaIndex as number;
    for (let h = 1; h <= 12; h++) {
      const rIdx = (lagnaIdx + h - 1) % 12;
      map[h] = { rashiNum: rIdx + 1, planets: [] };
    }
    for (const p of panchangData.planets) {
      const h = ((p.rashiIndex - lagnaIdx + 12) % 12) + 1;
      map[h].planets.push(`${p.shortHi}${p.isRetrograde && p.planetEn !== 'Rahu' && p.planetEn !== 'Ketu' ? '(व)' : ''}`);
    }
    return map;
  }, [panchangData]);

  const handleCopyShare = () => {
    if (panchangData?.shareText) {
      navigator.clipboard.writeText(panchangData.shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(INTEGRATION_SNIPPET);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 via-orange-50/30 to-amber-100/50 text-stone-900 font-sans">
      <header className="bg-gradient-to-r from-orange-900 via-amber-900 to-stone-950 text-amber-100 shadow-xl border-b-4 border-amber-500">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-2xl shadow-inner">
              <Sun className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-wide text-amber-200">श्री सनातनम् दृक् पंचांग इंजन</h1>
              <p className="text-xs text-amber-300/80">Drik Ganita • Lahiri Chitrapaksha Ayanamsha • True Nodes • Dual Time System</p>
            </div>
          </div>

          <div className="text-xs text-amber-200/90 bg-black/30 px-3 py-1.5 rounded-lg border border-amber-500/30 font-mono">
            engine.jyotisham.dgmine.in/panchang
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-4 flex overflow-x-auto gap-1.5 border-t border-amber-700/50 pt-2">
          {[
            { id: 'dashboard', label: 'दैनिक पंचांग', icon: Calendar },
            { id: 'muhurat', label: 'मुहूर्त व चौघड़िया', icon: Clock },
            { id: 'hora', label: 'होरा (24+24)', icon: Sparkles },
            { id: 'lagna', label: 'लग्न व कुंडली', icon: Compass },
            { id: 'rahu', label: 'साप्ताहिक राहुकाल', icon: AlertTriangle },
            { id: 'panchak', label: 'मासिक पंचक', icon: Moon },
            { id: 'bhadra', label: 'मासिक भद्रा', icon: ShieldCheck },
            { id: 'api', label: 'REST API Docs', icon: Globe },
            { id: 'code', label: 'HTML Patch', icon: Code }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-lg text-xs md:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-50 text-amber-950 font-bold border-t-2 border-amber-400 shadow-sm'
                    : 'text-amber-200 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Controls */}
        <div className="bg-white rounded-2xl p-4 shadow-md border border-amber-200/70 flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200">
              <Calendar className="w-4 h-4 text-amber-700" />
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="bg-transparent font-semibold text-sm text-stone-800 focus:outline-none cursor-pointer"
              />
            </div>

            <div className="relative">
              <div className="flex items-center gap-2 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200 w-72">
                <MapPin className="w-4 h-4 text-amber-700 shrink-0" />
                <input
                  type="text"
                  placeholder="मुरैना, इंदौर, काशी, New York, London..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="bg-transparent text-sm font-medium w-full focus:outline-none"
                />
              </div>

              {searchQuery && locations.length > 0 && (
                <div className="absolute z-50 mt-1 w-full bg-white rounded-xl shadow-2xl border border-amber-200 max-h-64 overflow-y-auto">
                  {locations.map(loc => (
                    <button
                      key={loc.id}
                      onClick={() => {
                        setSelectedLoc(loc);
                        setSearchQuery('');
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-amber-50 flex items-center justify-between border-b border-stone-100 text-xs cursor-pointer"
                    >
                      <span className="font-bold text-stone-900">{loc.nameHi} ({loc.nameEn})</span>
                      <span className="text-stone-500">{loc.countryEn} • {loc.tz}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="text-xs font-semibold text-amber-950 bg-amber-100/80 px-3.5 py-2 rounded-xl border border-amber-300">
            {selectedLoc.nameHi} ({selectedLoc.nameEn}) • {selectedLoc.lat.toFixed(2)}°, {selectedLoc.lon.toFixed(2)}° • {selectedLoc.tz}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-300 text-red-900 p-4 rounded-xl text-sm font-medium">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <RefreshCw className="w-9 h-9 text-amber-700 animate-spin" />
            <p className="text-amber-900 font-medium text-sm">दृक् गणित गणना जारी है...</p>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && panchangData && (
              <div className="space-y-6">
                {/* Summary Strip */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-gradient-to-br from-amber-800 to-amber-950 text-amber-50 p-5 rounded-2xl shadow-lg border border-amber-500/40">
                    <div className="flex justify-between text-xs text-amber-300 mb-2">
                      <span>सूर्योदय / सूर्यास्त</span>
                      <span>{panchangData.meta.ayanamsha.formatted}</span>
                    </div>
                    <div className="text-2xl font-bold">{panchangData.sun.sunrise.standard}</div>
                    <div className="text-xs text-amber-200 mt-0.5">वैदिक: {panchangData.sun.sunrise.vedic} | दिनमान: {panchangData.sun.dinKaal.standard}</div>
                    <div className="mt-3 pt-3 border-t border-amber-700/60 flex justify-between text-xs">
                      <span>सूर्यास्त: <strong>{panchangData.sun.sunset.standard}</strong></span>
                      <span>सूर्य राशि: <strong>{panchangData.sun.suryaRashi} ({panchangData.sun.degreeStr})</strong></span>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-orange-800 to-amber-900 text-amber-50 p-5 rounded-2xl shadow-lg border border-amber-500/40">
                    <div className="flex justify-between text-xs text-amber-200 mb-2">
                      <span>चन्द्र स्थिति</span>
                      <span>{panchangData.moon.paksha} पक्ष • {panchangData.moon.illumination}</span>
                    </div>
                    <div className="text-2xl font-bold">{panchangData.moon.moonRashi} राशि</div>
                    <div className="text-xs text-amber-200 mt-0.5">
                      {panchangData.moon.moonRashiChangedToday
                        ? `${panchangData.moon.moonRashiTill.label} तक, बाद में ${panchangData.moon.moonRashiNext}`
                        : `संपूर्ण दिन (${panchangData.moon.degreeStr})`}
                    </div>
                    <div className="mt-3 pt-3 border-t border-amber-700/60 flex justify-between text-xs">
                      <span>चन्द्रोदय: <strong>{panchangData.moon.moonrise ? panchangData.moon.moonrise.standard : 'नहीं'}</strong></span>
                      <span>चन्द्रास्त: <strong>{panchangData.moon.moonset ? panchangData.moon.moonset.standard : 'नहीं'}</strong></span>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-stone-900 to-amber-950 text-amber-50 p-5 rounded-2xl shadow-lg border border-amber-500/40">
                    <div className="flex justify-between text-xs text-amber-300 mb-2">
                      <span>संवत्सर व मास</span>
                      <span>{panchangData.meta.weekdayHi}</span>
                    </div>
                    <div className="text-2xl font-bold">{panchangData.samvat.purnimantMaas} मास</div>
                    <div className="text-xs text-amber-200 mt-0.5">अमांत: {panchangData.samvat.amantMaas} • सौर: {panchangData.samvat.sauraMaas}</div>
                    <div className="mt-3 pt-3 border-t border-stone-700 flex justify-between text-xs">
                      <span>विक्रम {panchangData.samvat.vikram} ({panchangData.samvat.vikramSamvatsar})</span>
                      <span>{panchangData.samvat.ayan} • {panchangData.samvat.ritu}</span>
                    </div>
                  </div>
                </div>

                {/* Panchang 4 Angas with ALL transitions */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      title: 'तिथि (Tithi)',
                      icon: Sparkles,
                      items: panchangData.panchang.tithi.map((t: any) => ({
                        main: t.fullNameHi,
                        sub: `${t.start.label} से ${t.end.label}`,
                        vedic: `${t.end.vedic} तक`
                      }))
                    },
                    {
                      title: 'नक्षत्र (Nakshatra)',
                      icon: Star,
                      items: panchangData.panchang.nakshatra.map((n: any) => ({
                        main: `${n.nameHi} (चरण ${n.pada})`,
                        sub: `${n.start.label} से ${n.end.label}`,
                        vedic: `स्वामी: ${n.lordHi} • ${n.end.vedic}`
                      }))
                    },
                    {
                      title: 'योग (Yoga)',
                      icon: Compass,
                      items: panchangData.panchang.yoga.map((y: any) => ({
                        main: y.nameHi,
                        sub: `${y.start.label} से ${y.end.label}`,
                        vedic: `${y.end.vedic} तक`
                      }))
                    },
                    {
                      title: 'करण (Karan)',
                      icon: ShieldCheck,
                      items: panchangData.panchang.karan.map((k: any) => ({
                        main: k.nameHi,
                        sub: `${k.start.label} से ${k.end.label}`,
                        vedic: `${k.end.vedic} तक`,
                        badge: k.isBhadra ? 'भद्रा' : undefined
                      }))
                    }
                  ].map((card, i) => {
                    const Icon = card.icon;
                    return (
                      <div key={i} className="bg-white p-4 rounded-2xl shadow-sm border border-amber-200 space-y-3">
                        <div className="flex items-center gap-2 text-amber-900 font-bold text-sm border-b border-amber-100 pb-2">
                          <Icon className="w-4 h-4 text-amber-600" />
                          <span>{card.title}</span>
                        </div>
                        <div className="space-y-2.5">
                          {card.items.map((it: any, j: number) => (
                            <div key={j} className={j > 0 ? 'pt-2 border-t border-dashed border-amber-200' : ''}>
                              <div className="font-bold text-stone-900 text-sm flex items-center gap-2">
                                <span>{it.main}</span>
                                {it.badge && <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-bold">{it.badge}</span>}
                              </div>
                              <div className="text-[11px] text-stone-600 mt-0.5">{it.sub}</div>
                              <div className="text-[10px] text-amber-800">{it.vedic}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Festivals + Tarabala & Chandrabala */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-amber-200 space-y-3">
                    <h3 className="font-bold text-amber-900 text-sm border-b pb-2">व्रत एवं त्योहार (Festivals & Vrata)</h3>
                    {panchangData.festivals.length === 0 ? (
                      <p className="text-xs text-stone-500">इस तिथि पर कोई प्रमुख निर्धारित व्रत/त्योहार नहीं है।</p>
                    ) : (
                      <div className="space-y-2">
                        {panchangData.festivals.map((f: any, idx: number) => (
                          <div key={idx} className="bg-amber-50 p-3 rounded-xl border border-amber-200">
                            <div className="font-bold text-sm text-amber-950">{f.nameHi}</div>
                            <div className="text-xs text-stone-600">{f.descriptionHi}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-amber-200 space-y-3">
                    <h3 className="font-bold text-amber-900 text-sm border-b pb-2">ताराबल एवं चन्द्रबल</h3>
                    <div>
                      <div className="text-xs font-semibold text-stone-600 mb-1.5">शुभ ताराबल नक्षत्र:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {panchangData.bal.tarabala.map((t: any) => (
                          <span key={t.index} className="text-[11px] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-amber-950">{t.nameHi}</span>
                        ))}
                      </div>
                    </div>
                    <div className="pt-2">
                      <div className="text-xs font-semibold text-stone-600 mb-1.5">शुभ चन्द्रबल राशियाँ:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {panchangData.bal.chandrabala.map((c: any) => (
                          <span key={c.rashiIndex} className="text-[11px] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-emerald-950">{c.nameHi}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* WhatsApp Share Box */}
                <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white p-5 rounded-2xl shadow-lg flex flex-col md:flex-row items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold flex items-center gap-2 text-sm">
                      <Share2 className="w-4 h-4 text-emerald-300" /> व्हाट्सएप / टेलीग्राम शेयर संदेश
                    </h3>
                    <p className="text-xs text-emerald-200 mt-0.5">दुष्टमुहूर्त, कंटक, यमघण्ट, कुलिक, कालवेला, राहुकाल, ताराबल, चन्द्रबल सहित पूर्ण हिंदी संदेश</p>
                  </div>
                  <button
                    onClick={handleCopyShare}
                    className="flex items-center gap-2 bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-bold px-5 py-2.5 rounded-xl text-sm cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'कॉपी हो गया' : 'संदेश कॉपी करें'}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'muhurat' && panchangData && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { label: 'अभिजीत मुहूर्त', v: panchangData.muhurat.abhijit, cls: 'bg-emerald-50 border-emerald-200 text-emerald-950' },
                    { label: 'राहु काल', v: panchangData.muhurat.rahuKaal, cls: 'bg-red-50 border-red-200 text-red-950' },
                    { label: 'यमगण्ड', v: panchangData.muhurat.yamaganda, cls: 'bg-amber-50 border-amber-200 text-amber-950' },
                    { label: 'गुलिक काल', v: panchangData.muhurat.gulika, cls: 'bg-stone-50 border-stone-200 text-stone-900' },
                    { label: 'कंटक', v: panchangData.muhurat.kantaka, cls: 'bg-orange-50 border-orange-200 text-orange-950' },
                    { label: 'यमघण्ट', v: panchangData.muhurat.yamaghanta, cls: 'bg-orange-50 border-orange-200 text-orange-950' },
                    { label: 'कुलिक', v: panchangData.muhurat.kulika, cls: 'bg-orange-50 border-orange-200 text-orange-950' },
                    { label: 'कालवेला / अर्द्धयाम', v: panchangData.muhurat.kalavela, cls: 'bg-orange-50 border-orange-200 text-orange-950' }
                  ].map((m, i) => (
                    <div key={i} className={`p-4 rounded-xl border flex justify-between items-center ${m.cls}`}>
                      <div>
                        <div className="font-bold text-sm">{m.label}</div>
                        <div className="text-[11px] opacity-80">{m.v.start.vedic} – {m.v.end.vedic}</div>
                      </div>
                      <div className="font-mono font-bold text-xs md:text-sm text-right">
                        {m.v.start.standard} – {m.v.end.standard}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Choghadiya Day & Night */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {[
                    { title: 'दिन का चौघड़िया (Day Choghadiya)', rows: panchangData.choghadiya.day },
                    { title: 'रात्रि का चौघड़िया (Night Choghadiya)', rows: panchangData.choghadiya.night }
                  ].map((block, bi) => (
                    <div key={bi} className="bg-white rounded-2xl p-5 shadow-sm border border-amber-200">
                      <h3 className="font-bold text-amber-900 mb-3 text-sm border-b pb-2">{block.title}</h3>
                      <div className="space-y-2">
                        {block.rows.map((c: any) => (
                          <div key={c.number} className={`p-2.5 rounded-lg border text-xs flex justify-between items-center ${
                            c.quality === 'good' ? 'bg-emerald-50/70 border-emerald-200' :
                            c.quality === 'neutral' ? 'bg-amber-50/70 border-amber-200' :
                            'bg-red-50/70 border-red-200'
                          }`}>
                            <div>
                              <span className="font-bold text-stone-900">{c.nameHi}</span>
                              <span className="text-stone-600 ml-2">{c.meaningHi}</span>
                            </div>
                            <div className="font-mono text-right whitespace-nowrap ml-2">
                              <div>{c.start.standard} – {c.end.label}</div>
                              <div className="text-[10px] text-amber-800">{c.start.vedic}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Do Ghati 30 Muhurtas */}
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-amber-200">
                  <h3 className="font-bold text-amber-900 mb-3 text-sm border-b pb-2">30 दो घटी मुहूर्त (15 दिन + 15 रात्रि)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {panchangData.muhurat.doGhati.map((m: any) => (
                      <div key={m.number} className={`p-2.5 rounded-lg border text-xs flex justify-between items-center ${m.ok ? 'bg-emerald-50/60 border-emerald-200' : 'bg-red-50/60 border-red-200'}`}>
                        <div>
                          <span className="font-bold">{m.number}. {m.nameHi}</span>
                          <span className="text-[10px] text-stone-500 ml-1">({m.period === 'day' ? 'दिन' : 'रात्रि'})</span>
                        </div>
                        <span className="font-mono text-[11px]">{m.start.standard}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'hora' && panchangData && (
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-amber-200 space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-3 border-b pb-3">
                  <h3 className="font-bold text-amber-900 text-base">होरा चक्र (24 Planetary Horas)</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setHoraMode('sunriseToSunrise')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${horaMode === 'sunriseToSunrise' ? 'bg-amber-800 text-white' : 'bg-amber-100 text-amber-900'}`}
                    >
                      सूर्योदय से सूर्योदय (24)
                    </button>
                    <button
                      onClick={() => setHoraMode('midnightToMidnight')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${horaMode === 'midnightToMidnight' ? 'bg-amber-800 text-white' : 'bg-amber-100 text-amber-900'}`}
                    >
                      मध्यरात्रि से मध्यरात्रि (24)
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {panchangData.hora[horaMode].map((h: any) => (
                    <div key={h.number} className={`p-3 rounded-xl border text-xs ${h.quality === 'good' ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'}`}>
                      <div className="flex justify-between font-bold text-stone-900">
                        <span>{h.number}. {h.lordHi} ({h.lordEn})</span>
                        <span>{h.period === 'day' ? 'दिन' : 'रात्रि'}</span>
                      </div>
                      <div className="font-mono text-[11px] text-stone-700 mt-1">{h.start.label} – {h.end.label}</div>
                      <div className="text-[10px] text-amber-900">{h.start.vedic}</div>
                      <div className="text-[11px] text-stone-600 mt-1">{h.purposeHi}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'lagna' && panchangData && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-amber-200 flex flex-col items-center">
                  <h3 className="font-bold text-amber-900 border-b pb-2 w-full mb-4 text-sm">
                    उत्तर भारतीय लग्न कुंडली (सूर्योदय लग्न: {panchangData.lagna.currentLagnaRashi})
                  </h3>
                  <div className="w-72 h-72 bg-amber-50/50 border-2 border-amber-900 rounded-xl p-1">
                    <svg viewBox="0 0 240 240" className="w-full h-full">
                      <rect x="4" y="4" width="232" height="232" fill="none" stroke="#78350f" strokeWidth="2" />
                      <line x1="4" y1="4" x2="236" y2="236" stroke="#78350f" strokeWidth="1.5" />
                      <line x1="236" y1="4" x2="4" y2="236" stroke="#78350f" strokeWidth="1.5" />
                      <line x1="120" y1="4" x2="236" y2="120" stroke="#78350f" strokeWidth="1.5" />
                      <line x1="236" y1="120" x2="120" y2="236" stroke="#78350f" strokeWidth="1.5" />
                      <line x1="120" y1="236" x2="4" y2="120" stroke="#78350f" strokeWidth="1.5" />
                      <line x1="4" y1="120" x2="120" y2="4" stroke="#78350f" strokeWidth="1.5" />
                      {Object.entries(HOUSE_COORDS).map(([hStr, c]) => {
                        const h = Number(hStr);
                        const cell = planetsByHouse[h];
                        if (!cell) return null;
                        return (
                          <g key={h}>
                            <text x={c.numX} y={c.numY} textAnchor="middle" className="text-[10px] font-bold fill-amber-800">{cell.rashiNum}</text>
                            <text x={c.pX} y={c.pY} textAnchor="middle" className="text-[10px] font-bold fill-stone-900">
                              {cell.planets.join(' ')}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                  <div className="w-full mt-4 grid grid-cols-3 gap-2 text-[11px]">
                    {panchangData.planets.map((p: any) => (
                      <div key={p.planetEn} className="bg-amber-50 p-2 rounded border border-amber-200 text-center">
                        <div className="font-bold text-amber-950">
                          {p.planetHi} ({p.shortHi}) {p.isRetrograde ? 'वक्री' : ''}
                        </div>
                        <div className="text-stone-700">{p.rashiHi} {p.degreeStr}</div>
                        <div className="text-[10px] text-stone-500">{p.nakshatraHi} (च.{p.pada})</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-amber-200">
                  <h3 className="font-bold text-amber-900 border-b pb-2 mb-3 text-sm">लग्न सारणी (सूर्योदय से अगले सूर्योदय तक)</h3>
                  <div className="space-y-2 max-h-[500px] overflow-y-auto">
                    {panchangData.lagna.transitions.map((lg: any, i: number) => (
                      <div key={i} className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs flex justify-between items-center">
                        <div>
                          <span className="font-bold text-amber-950">{lg.rashiHi} ({lg.rashiEn})</span>
                          <span className="text-stone-600 ml-2">{lg.nature} • स्वामी: {lg.swami} • {lg.tatva}</span>
                        </div>
                        <div className="font-mono text-right">
                          <div>{lg.start.label} – {lg.end.label}</div>
                          <div className="text-[10px] text-amber-800">{lg.start.vedic}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'rahu' && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-amber-200 space-y-3">
                <h3 className="font-bold text-amber-900 border-b pb-2 text-base">साप्ताहिक राहु काल (रविवार से शनिवार)</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-amber-100 text-amber-950">
                        <th className="p-2.5 border border-amber-200">दिनांक / वार</th>
                        <th className="p-2.5 border border-amber-200">सूर्योदय / सूर्यास्त</th>
                        <th className="p-2.5 border border-amber-200">राहु काल (Standard)</th>
                        <th className="p-2.5 border border-amber-200">राहु काल (Vedic)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rahuWeek.map((r: any) => (
                        <tr key={r.date} className="hover:bg-amber-50/60">
                          <td className="p-2.5 border border-amber-200 font-semibold">{r.date} ({r.weekdayHi})</td>
                          <td className="p-2.5 border border-amber-200 font-mono">{r.sunrise.standard} – {r.sunset.standard}</td>
                          <td className="p-2.5 border border-amber-200 font-mono font-bold text-red-800">{r.rahuKaal.start.standard} – {r.rahuKaal.end.standard}</td>
                          <td className="p-2.5 border border-amber-200 text-amber-900">{r.rahuKaal.start.vedic} – {r.rahuKaal.end.vedic}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'panchak' && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-amber-200 space-y-4">
                <h3 className="text-base font-bold text-amber-900 border-b pb-2">मासिक पंचक विचार (चन्द्रमा 300°–360° • {date.slice(0, 7)})</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {panchakData.map((item, idx) => (
                    <div key={idx} className="bg-amber-50/70 p-4 rounded-xl border border-amber-300 space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-amber-950 text-base">{item.type}</span>
                        <span className="bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-semibold">{item.durationHours} घंटे</span>
                      </div>
                      <div><strong>प्रारंभ:</strong> {item.startDate} ({item.startWeekdayHi}) • {item.start.standard} ({item.start.vedic})</div>
                      <div><strong>समाप्ति:</strong> {item.endDate} ({item.endWeekdayHi}) • {item.end.standard} ({item.end.vedic})</div>
                      <p className="text-stone-700 bg-white p-2 rounded border border-amber-200">{item.descriptionHi}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'bhadra' && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-amber-200 space-y-4">
                <h3 className="text-base font-bold text-amber-900 border-b pb-2">मासिक भद्रा विचार (विष्टि करण • {date.slice(0, 7)})</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {bhadraData.map((item, idx) => (
                    <div key={idx} className={`p-4 rounded-xl border text-xs space-y-1.5 ${item.isAuspicious ? 'bg-emerald-50/60 border-emerald-200' : 'bg-red-50/60 border-red-200'}`}>
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-sm">वास: {item.vaas} ({item.moonRashiHi})</span>
                        <span className={`px-2 py-0.5 rounded font-bold ${item.isAuspicious ? 'bg-emerald-200 text-emerald-900' : 'bg-red-200 text-red-900'}`}>
                          {item.isAuspicious ? 'शुभ' : 'अशुभ (वर्जित)'}
                        </span>
                      </div>
                      <div><strong>{item.tithiHi}</strong> • {item.durationHours} घंटे</div>
                      <div><strong>प्रारंभ:</strong> {item.date} ({item.weekdayHi}) {item.start.standard} | {item.start.vedic}</div>
                      <div><strong>समाप्ति:</strong> {item.endDate} ({item.endWeekdayHi}) {item.end.standard} | {item.end.vedic}</div>
                      <p className="text-stone-700 pt-1">{item.noteHi}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'api' && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-amber-200 space-y-4 text-xs">
                <h3 className="text-base font-bold text-amber-900 border-b pb-2">REST API Endpoints</h3>
                {[
                  ['GET /panchang/health', 'Status, ephemeris version, ayanamsha method, UTC & IST time'],
                  ['GET /panchang/locations/search?q=मुरैना&limit=25', 'Hindi (Devanagari) & English worldwide fuzzy search + Nominatim fallback'],
                  ['GET /panchang/daily?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata', 'Full Drik Ganita daily Panchang, Hora (24+24), Choghadiya (8+8), Do Ghati (30), Lagna, 9 Planets, Bal, Festivals, shareText'],
                  ['GET /panchang/rahu-week?date=2026-12-30&lat=26.50&lon=78.00&tz=Asia/Kolkata', 'Sunday–Saturday Rahu Kaal, Yamaganda & Gulika (Dual Time)'],
                  ['GET /panchang/panchak?month=2026-12&lat=26.50&lon=78.00&tz=Asia/Kolkata', 'Monthly Moon 300°–360° Panchak scan with weekday type'],
                  ['GET /panchang/bhadra?month=2026-12&lat=26.50&lon=78.00&tz=Asia/Kolkata', 'Monthly Vishti Karan (Bhadra) scan with Bhadra Vaas']
                ].map(([ep, desc]) => (
                  <div key={ep} className="bg-amber-50 p-3.5 rounded-xl border border-amber-200">
                    <code className="font-mono font-bold text-amber-950 block">{ep}</code>
                    <p className="text-stone-700 mt-1">{desc}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'code' && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-amber-200 space-y-3">
                <div className="flex justify-between items-center border-b pb-2">
                  <h3 className="text-base font-bold text-amber-900">Drop-in HTML Patch for shrisanatanam.com</h3>
                  <button
                    onClick={handleCopyCode}
                    className="flex items-center gap-1.5 bg-amber-800 hover:bg-amber-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCode ? 'Copied' : 'Copy Patch'}
                  </button>
                </div>
                <pre className="bg-stone-950 text-amber-200 p-4 rounded-xl text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {INTEGRATION_SNIPPET}
                </pre>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
