import { useState, useEffect, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, BarChart, Bar, Cell } from "recharts";

// ─── MOCK DATA ──────────────────────────────────────────────────────────────

const THEMES = [
  { id: "inflation", label: "Inflation", heat: 87, trend: "hot", velocity: 42, sentiment: -0.58, sentDir: "bearish", articles: 34 },
  { id: "banking", label: "Banking Stability", heat: 82, trend: "hot", velocity: 65, sentiment: -0.72, sentDir: "bearish", articles: 18 },
  { id: "interest_rates", label: "Interest Rates", heat: 78, trend: "rising", velocity: 28, sentiment: -0.31, sentDir: "bearish", articles: 41 },
  { id: "geopolitics", label: "Geopolitical Risk", heat: 74, trend: "rising", velocity: 35, sentiment: -0.67, sentDir: "bearish", articles: 22 },
  { id: "recession", label: "Recession Risk", heat: 68, trend: "rising", velocity: 22, sentiment: -0.64, sentDir: "bearish", articles: 27 },
  { id: "china", label: "China Macro", heat: 61, trend: "stable", velocity: -5, sentiment: -0.55, sentDir: "bearish", articles: 16 },
  { id: "credit", label: "Credit Markets", heat: 58, trend: "stable", velocity: 8, sentiment: -0.48, sentDir: "bearish", articles: 14 },
  { id: "energy", label: "Energy & Commodities", heat: 55, trend: "stable", velocity: 12, sentiment: -0.32, sentDir: "neutral", articles: 19 },
  { id: "employment", label: "Employment", heat: 48, trend: "stable", velocity: -8, sentiment: -0.28, sentDir: "neutral", articles: 12 },
  { id: "equities", label: "Equity Markets", heat: 45, trend: "stable", velocity: 5, sentiment: 0.21, sentDir: "bullish", articles: 23 },
  { id: "fx", label: "Currency / FX", heat: 38, trend: "cooling", velocity: -22, sentiment: -0.18, sentDir: "neutral", articles: 9 },
  { id: "fiscal", label: "Fiscal Policy", heat: 22, trend: "cooling", velocity: -38, sentiment: -0.12, sentDir: "neutral", articles: 5 },
];

const TIME_SERIES = {
  inflation: [
    {day:"Feb 10",articles:8,sentiment:-0.42},{day:"Feb 14",articles:6,sentiment:-0.35},{day:"Feb 18",articles:11,sentiment:-0.51},
    {day:"Feb 22",articles:9,sentiment:-0.48},{day:"Feb 26",articles:14,sentiment:-0.59},{day:"Mar 01",articles:18,sentiment:-0.63},
    {day:"Mar 05",articles:22,sentiment:-0.58},{day:"Mar 10",articles:34,sentiment:-0.61},
  ],
  interest_rates: [
    {day:"Feb 10",articles:5,sentiment:-0.18},{day:"Feb 14",articles:8,sentiment:-0.22},{day:"Feb 18",articles:7,sentiment:-0.28},
    {day:"Feb 22",articles:12,sentiment:-0.31},{day:"Feb 26",articles:10,sentiment:-0.29},{day:"Mar 01",articles:15,sentiment:-0.35},
    {day:"Mar 05",articles:19,sentiment:-0.33},{day:"Mar 10",articles:27,sentiment:-0.38},
  ],
  banking: [
    {day:"Feb 10",articles:2,sentiment:-0.25},{day:"Feb 14",articles:3,sentiment:-0.28},{day:"Feb 18",articles:4,sentiment:-0.45},
    {day:"Feb 22",articles:6,sentiment:-0.58},{day:"Feb 26",articles:9,sentiment:-0.65},{day:"Mar 01",articles:12,sentiment:-0.71},
    {day:"Mar 05",articles:15,sentiment:-0.74},{day:"Mar 10",articles:18,sentiment:-0.72},
  ],
  recession: [
    {day:"Feb 10",articles:4,sentiment:-0.38},{day:"Feb 14",articles:5,sentiment:-0.42},{day:"Feb 18",articles:7,sentiment:-0.51},
    {day:"Feb 22",articles:8,sentiment:-0.55},{day:"Feb 26",articles:10,sentiment:-0.59},{day:"Mar 01",articles:13,sentiment:-0.62},
    {day:"Mar 05",articles:15,sentiment:-0.65},{day:"Mar 10",articles:19,sentiment:-0.64},
  ],
};
for (const t of THEMES) {
  if (!TIME_SERIES[t.id]) {
    TIME_SERIES[t.id] = [
      {day:"Feb 10",articles:Math.max(1,Math.round(t.articles*0.2))},
      {day:"Feb 14",articles:Math.max(1,Math.round(t.articles*0.35))},
      {day:"Feb 18",articles:Math.max(1,Math.round(t.articles*0.45))},
      {day:"Feb 22",articles:Math.max(1,Math.round(t.articles*0.55))},
      {day:"Feb 26",articles:Math.max(1,Math.round(t.articles*0.65))},
      {day:"Mar 01",articles:Math.max(1,Math.round(t.articles*0.75))},
      {day:"Mar 05",articles:Math.max(1,Math.round(t.articles*0.85))},
      {day:"Mar 10",articles:t.articles},
    ];
  }
}

const ALERTS = [
  { id:1, severity:"critical", time:"2h ago", theme:"Banking", title:"US regional bank CRE losses mount — systemic risk flags", chain:"CRE credit losses → regional bank capital concerns → lending tightening → economic drag", assets:["Credit ↓","Equities ↓","HY Spreads ↑"] },
  { id:2, severity:"high", time:"4h ago", theme:"Inflation", title:"CPI beats at 3.8%, Fed cut timeline pushed to Q4", chain:"Hot CPI → Fed hawkish repricing → short yields rise → USD strength → equity multiple compression", assets:["USD ↑","Rates ↑","Equities ↓"] },
  { id:3, severity:"high", time:"9h ago", theme:"Geopolitics", title:"Middle East conflict broadens — oil supply route threat", chain:"Supply route risk → energy spike → secondary inflation → EM current account pressure", assets:["Oil ↑","Gold ↑","EM FX ↓"] },
  { id:4, severity:"medium", time:"1d ago", theme:"FX", title:"Dollar index breaks 106 — EM currencies under pressure", chain:"USD strength → EM capital outflows → EM rate hike pressure → growth headwinds", assets:["DXY ↑","EM FX ↓","Commodities ↓"] },
  { id:5, severity:"medium", time:"2d ago", theme:"China", title:"Yuan hits 7.30 as PBOC intervention signals tested", chain:"CNY weakness → capital flight fears → Asian FX contagion → commodity demand slowdown", assets:["CNY ↓","AUD ↓","Oil ↓"] },
];

const ARTICLES = [
  { id:1, title:"US CPI beats expectations at 3.8%, Fed rate cut timing questioned", source:"Reuters", time:"2h ago", urgency:0.92, sentiment:-0.6, themes:["inflation","interest_rates"], summary:"Consumer price inflation surprised to the upside in February, printing at 3.8% year-on-year against market expectations of 3.5%. Services inflation remained elevated at 5.2%, reinforcing the Fed's 'higher for longer' narrative and pushing rate cut expectations to September at the earliest.", risk:"Higher-than-expected CPI → Fed cut delayed → yields up, USD strength, equity de-rating risk" },
  { id:2, title:"US regional bank sector under pressure as CRE losses mount", source:"Financial Times", time:"5h ago", urgency:0.88, sentiment:-0.75, themes:["banking","credit"], summary:"Several US regional banks reported significant commercial real estate valuation markdowns, with office sector exposure becoming a focal point for investors. Loan-to-value ratios are deteriorating as office vacancies hit record highs in major metro areas.", risk:"CRE credit losses → bank capital pressure → credit tightening → systemic risk" },
  { id:3, title:"Federal Reserve holds rates steady, signals higher-for-longer stance", source:"Federal Reserve", time:"1d ago", urgency:0.86, sentiment:-0.3, themes:["interest_rates","inflation"], summary:"The FOMC voted unanimously to hold the federal funds rate at the 5.25-5.50% range, citing continued above-target inflation and resilient labor market conditions. Chair Powell emphasized the Committee needs greater confidence in disinflation sustainability before cutting.", risk:"Hawkish hold → rate cut expectations repriced → real yields rise → growth stocks under pressure" },
  { id:4, title:"Middle East conflict broadens — oil supply route concerns emerge", source:"Reuters", time:"9h ago", urgency:0.85, sentiment:-0.8, themes:["geopolitics","energy"], summary:"Escalating tensions in the Middle East have raised concerns about key oil shipping corridors. Tanker insurance premiums have risen sharply and several major carriers have rerouted away from the Red Sea corridor, adding 10-14 days to European delivery routes.", risk:"Supply route disruption → oil premium → inflation re-acceleration → stagflation tail risk" },
  { id:5, title:"ECB cuts rates 25bps — first move since 2019, more easing signalled", source:"ECB", time:"2d ago", urgency:0.9, sentiment:0.5, themes:["interest_rates"], summary:"The European Central Bank reduced its key interest rates by 25 basis points, marking its first rate cut since 2019. President Lagarde indicated the Governing Council is confident inflation is on track to return to target, though future moves would remain data-dependent.", risk:"ECB easing cycle begins → Euro area bonds rally → EUR weakens → equity risk appetite improves" },
  { id:6, title:"Germany enters technical recession — Q4 GDP -0.3%", source:"Financial Times", time:"3d ago", urgency:0.75, sentiment:-0.75, themes:["recession","fiscal"], summary:"Germany's economy contracted for the second consecutive quarter in Q4 2024, entering a technical recession. Weak industrial output, energy cost pressures, and declining export demand were cited as key factors. The Ifo business confidence index fell to its lowest level since 2009.", risk:"German recession → ECB faster easing pressure → EUR weakness → European industrial demand slump" },
  { id:7, title:"Global PMI composite falls to 48.7, first contraction since 2020", source:"Bloomberg", time:"4d ago", urgency:0.8, sentiment:-0.7, themes:["recession","equities"], summary:"The JPMorgan Global Composite PMI fell into contraction territory at 48.7, driven by weakness in manufacturing across Europe and Asia. New orders declined for the third consecutive month, while input cost pressures remained elevated.", risk:"Global PMI contraction → earnings revision cycle → equity de-rating, credit spread widening" },
  { id:8, title:"OPEC+ extends production cuts into Q3 — Brent jumps 4%", source:"Reuters", time:"5d ago", urgency:0.75, sentiment:-0.4, themes:["energy","inflation"], summary:"The OPEC+ alliance agreed to extend existing production cuts of 2.2 million barrels per day through the third quarter of 2025, surprising markets that had expected a partial rollback. Saudi Arabia reaffirmed its commitment to market rebalancing.", risk:"Supply restriction → oil price support → energy inflation floor → EM import pressure" },
];

const RISK_MATRIX = [
  { scenario:"US Inflation Surprise", prob:"Medium", chain:"CPI beats → Fed delay → yields ↑, USD ↑, equity P/E ↓", assets:[{name:"USD",dir:"up"},{name:"Rates",dir:"up"},{name:"Equities",dir:"down"},{name:"Gold",dir:"mixed"}] },
  { scenario:"Global Recession Signal", prob:"Medium", chain:"PMI contraction → risk-off → spreads widen, commodities ↓", assets:[{name:"USD",dir:"up"},{name:"Gold",dir:"up"},{name:"HY Credit",dir:"down"},{name:"EM",dir:"down"}] },
  { scenario:"CB Dovish Pivot", prob:"Low", chain:"Rate cut signal → yield drop → bonds ↑, growth stocks ↑", assets:[{name:"Bonds",dir:"up"},{name:"Growth EQ",dir:"up"},{name:"USD",dir:"down"},{name:"EM",dir:"up"}] },
  { scenario:"Geopolitical Shock", prob:"Low", chain:"Armed conflict → risk premium → commodities ↑, equities ↓", assets:[{name:"Oil",dir:"up"},{name:"Gold",dir:"up"},{name:"Equities",dir:"down"},{name:"EM FX",dir:"down"}] },
];

const CROSS_THEMES = [
  {a:"inflation",b:"interest_rates",count:28},
  {a:"recession",b:"employment",count:22},
  {a:"banking",b:"credit",count:19},
  {a:"geopolitics",b:"energy",count:16},
  {a:"china",b:"fx",count:14},
  {a:"energy",b:"inflation",count:13},
  {a:"inflation",b:"equities",count:11},
  {a:"credit",b:"recession",count:9},
];

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const heatColor = (heat) => {
  if (heat >= 75) return "#ef4444";
  if (heat >= 55) return "#f97316";
  if (heat >= 35) return "#eab308";
  return "#6b7280";
};

const trendIcon = (trend) => {
  if (trend === "hot") return "🔥";
  if (trend === "rising") return "↑";
  if (trend === "cooling") return "↓";
  return "→";
};

const severityColors = { critical:"#dc2626", high:"#ea580c", medium:"#ca8a04", low:"#16a34a" };
const sentColors = { bearish:"#ef4444", bullish:"#22c55e", neutral:"#6b7280" };

// ─── COMPONENTS ──────────────────────────────────────────────────────────────

function TopBar({ activeTab, setActiveTab, stats }) {
  const tabs = ["Heatmap", "Themes", "Articles", "Alerts", "Risk Matrix", "Knowledge Graph"];
  return (
    <div style={{background:"#0a0a0f",borderBottom:"1px solid #1e1e2e",padding:"0 24px",display:"flex",alignItems:"center",gap:32,height:56,position:"sticky",top:0,zIndex:100}}>
      <div style={{display:"flex",alignItems:"center",gap:10,marginRight:16}}>
        <div style={{width:28,height:28,borderRadius:6,background:"linear-gradient(135deg,#6366f1,#8b5cf6)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:"#fff",fontFamily:"'DM Mono',monospace"}}>M</div>
        <span style={{fontFamily:"'DM Mono',monospace",fontWeight:600,fontSize:15,color:"#e2e8f0",letterSpacing:"-0.02em"}}>MacroLens</span>
      </div>
      <div style={{display:"flex",gap:4,flex:1}}>
        {tabs.map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            style={{padding:"6px 14px",borderRadius:6,border:"none",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:12,fontWeight:500,
              background: activeTab===t ? "#6366f1" : "transparent",
              color: activeTab===t ? "#fff" : "#64748b",
              transition:"all 0.15s",letterSpacing:"0.01em"
            }}>
            {t}
          </button>
        ))}
      </div>
      <div style={{display:"flex",gap:16,alignItems:"center"}}>
        <Pill label={`${stats.articles24h} articles today`} color="#6366f1" />
        <Pill label={`${stats.alerts} alerts`} color="#ef4444" />
        <div style={{width:8,height:8,borderRadius:"50%",background:"#22c55e",boxShadow:"0 0 6px #22c55e"}} />
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569"}}>LIVE</span>
      </div>
    </div>
  );
}

function Pill({ label, color }) {
  return (
    <span style={{padding:"3px 10px",borderRadius:20,background:`${color}22`,border:`1px solid ${color}44`,fontFamily:"'DM Mono',monospace",fontSize:11,color,letterSpacing:"0.03em"}}>
      {label}
    </span>
  );
}

// ── HEATMAP TAB ──────────────────────────────────────────────────────────────

function HeatmapTab({ onSelectTheme }) {
  const sorted = [...THEMES].sort((a,b) => b.heat - a.heat);
  return (
    <div style={{padding:32}}>
      <SectionHeader title="Macro Theme Heatmap" sub="Real-time heat scores across tracked macro themes. Click a theme to drill down." />
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16,marginBottom:40}}>
        {sorted.map(t => <HeatCard key={t.id} theme={t} onClick={() => onSelectTheme(t)} />)}
      </div>
      <SectionHeader title="Sentiment Matrix" sub="Theme sentiment and article volume overview" />
      <SentimentMatrix />
    </div>
  );
}

function HeatCard({ theme, onClick }) {
  const [hovered, setHovered] = useState(false);
  const color = heatColor(theme.heat);
  const series = TIME_SERIES[theme.id] || [];
  return (
    <div onClick={onClick} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered ? "#13131f" : "#0f0f1a",
        border: `1px solid ${hovered ? color+"66" : "#1e1e2e"}`,
        borderRadius:12, padding:20, cursor:"pointer",
        transition:"all 0.2s",
        boxShadow: hovered ? `0 0 24px ${color}22` : "none",
        position:"relative",overflow:"hidden"
      }}>
      <div style={{position:"absolute",top:0,left:0,width:`${theme.heat}%`,height:2,background:`linear-gradient(90deg,${color},${color}88)`,transition:"all 0.3s"}} />
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12}}>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,fontWeight:600,color:"#64748b",letterSpacing:"0.08em",textTransform:"uppercase"}}>{theme.label}</span>
        <span style={{fontSize:16}}>{trendIcon(theme.trend)}</span>
      </div>
      <div style={{display:"flex",alignItems:"baseline",gap:8,marginBottom:8}}>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:32,fontWeight:700,color,lineHeight:1}}>{theme.heat}</span>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569"}}>heat</span>
      </div>
      <div style={{height:40,marginBottom:10}}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{top:2,bottom:2}}>
            <defs><linearGradient id={`g-${theme.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={color} stopOpacity={0.3}/><stop offset="95%" stopColor={color} stopOpacity={0}/></linearGradient></defs>
            <Area type="monotone" dataKey="articles" stroke={color} strokeWidth={1.5} fill={`url(#g-${theme.id})`} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:sentColors[theme.sentDir]}}>{theme.sentDir.toUpperCase()}</span>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#475569"}}>{theme.articles} articles</span>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color: theme.velocity>0 ? "#22c55e" : "#ef4444"}}>
          {theme.velocity > 0 ? "+" : ""}{theme.velocity}% vel
        </span>
      </div>
    </div>
  );
}

function SentimentMatrix() {
  return (
    <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:24}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(12,1fr)",gap:4}}>
        {THEMES.map(t => {
          const color = heatColor(t.heat);
          const sentColor = t.sentDir==="bearish"?"#ef4444":t.sentDir==="bullish"?"#22c55e":"#6b7280";
          return (
            <div key={t.id} style={{textAlign:"center"}}>
              <div style={{fontSize:10,fontFamily:"'DM Mono',monospace",color:"#475569",marginBottom:6,writingMode:"vertical-rl",transform:"rotate(180deg)",height:60,display:"flex",alignItems:"center",justifyContent:"center"}}>{t.label}</div>
              <div style={{height:48,width:"100%",borderRadius:6,background:`${sentColor}${Math.round(Math.abs(t.sentiment)*200).toString(16).padStart(2,'0')}`,border:`1px solid ${sentColor}33`,display:"flex",alignItems:"center",justifyContent:"center"}}>
                <span style={{fontSize:10,fontFamily:"'DM Mono',monospace",color:sentColor,fontWeight:700}}>{t.sentiment.toFixed(1)}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{display:"flex",gap:20,marginTop:16,justifyContent:"center"}}>
        {[["Bearish",sentColors.bearish],["Neutral",sentColors.neutral],["Bullish",sentColors.bullish]].map(([l,c]) => (
          <div key={l} style={{display:"flex",alignItems:"center",gap:6}}>
            <div style={{width:12,height:12,borderRadius:3,background:c}} />
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#64748b"}}>{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── THEME DETAIL TAB ─────────────────────────────────────────────────────────

function ThemesTab({ selectedTheme, onBack, onSelectArticle }) {
  if (!selectedTheme) {
    return (
      <div style={{padding:32}}>
        <SectionHeader title="Macro Themes" sub="Select a theme to explore evolution, sentiment trends, and related articles." />
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16}}>
          {THEMES.map(t => (
            <ThemeListCard key={t.id} theme={t} onClick={() => onBack(t)} />
          ))}
        </div>
      </div>
    );
  }

  const theme = selectedTheme;
  const series = TIME_SERIES[theme.id] || [];
  const themeArticles = ARTICLES.filter(a => a.themes.includes(theme.id));
  const color = heatColor(theme.heat);

  return (
    <div style={{padding:32}}>
      <button onClick={() => onBack(null)}
        style={{marginBottom:20,padding:"8px 16px",borderRadius:8,border:"1px solid #1e1e2e",background:"transparent",color:"#64748b",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:12,display:"flex",alignItems:"center",gap:8}}>
        ← Back to themes
      </button>
      <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:32}}>
        <h1 style={{fontFamily:"'DM Mono',monospace",fontSize:28,fontWeight:700,color:"#e2e8f0",margin:0}}>{theme.label}</h1>
        <span style={{padding:"4px 12px",borderRadius:20,background:`${color}22`,border:`1px solid ${color}44`,fontFamily:"'DM Mono',monospace",fontSize:12,color,fontWeight:600}}>{trendIcon(theme.trend)} {theme.trend.toUpperCase()}</span>
        <Pill label={`Heat: ${theme.heat}`} color={color} />
        <Pill label={`${theme.articles} articles`} color="#6366f1" />
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,marginBottom:24}}>
        <ChartCard title="Article Volume — 30 Days">
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={series}>
              <defs><linearGradient id="vol-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={color} stopOpacity={0.4}/><stop offset="95%" stopColor={color} stopOpacity={0}/></linearGradient></defs>
              <XAxis dataKey="day" tick={{fill:"#475569",fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false} />
              <YAxis tick={{fill:"#475569",fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:8,fontFamily:"'DM Mono',monospace",fontSize:11,color:"#e2e8f0"}} />
              <Area type="monotone" dataKey="articles" stroke={color} strokeWidth={2} fill="url(#vol-grad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Sentiment Evolution">
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={series}>
              <XAxis dataKey="day" tick={{fill:"#475569",fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false} />
              <YAxis domain={[-1,1]} tick={{fill:"#475569",fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:8,fontFamily:"'DM Mono',monospace",fontSize:11,color:"#e2e8f0"}} />
              <Line type="monotone" dataKey="sentiment" stroke="#6366f1" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginBottom:32}}>
        {[
          {label:"Heat Score",value:theme.heat,unit:"/100",color},
          {label:"Velocity",value:(theme.velocity>0?"+":"")+theme.velocity+"%",unit:"",color:theme.velocity>0?"#22c55e":"#ef4444"},
          {label:"Sentiment",value:theme.sentiment.toFixed(2),unit:"",color:sentColors[theme.sentDir]},
          {label:"Urgency Index",value:(theme.heat/100*0.85).toFixed(2),unit:"",color:"#a78bfa"},
        ].map(m => (
          <div key={m.label} style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:10,padding:"16px 20px"}}>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#475569",marginBottom:8,letterSpacing:"0.06em",textTransform:"uppercase"}}>{m.label}</div>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:26,fontWeight:700,color:m.color}}>{m.value}<span style={{fontSize:13,color:"#475569"}}>{m.unit}</span></div>
          </div>
        ))}
      </div>
      <SectionHeader title="Related Articles" sub={`${themeArticles.length} articles tagged with ${theme.label}`} />
      <div style={{display:"flex",flexDirection:"column",gap:10}}>
        {(themeArticles.length ? themeArticles : ARTICLES.slice(0,3)).map(a => (
          <ArticleRow key={a.id} article={a} onClick={() => onSelectArticle(a)} />
        ))}
      </div>
    </div>
  );
}

function ThemeListCard({ theme, onClick }) {
  const color = heatColor(theme.heat);
  return (
    <div onClick={onClick}
      style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:10,padding:20,cursor:"pointer",transition:"all 0.15s",display:"flex",flexDirection:"column",gap:10}}
      onMouseEnter={e => { e.currentTarget.style.borderColor = color+"66"; e.currentTarget.style.boxShadow = `0 0 16px ${color}18`; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = "#1e1e2e"; e.currentTarget.style.boxShadow = "none"; }}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:13,fontWeight:600,color:"#e2e8f0"}}>{theme.label}</span>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:18,fontWeight:700,color}}>{theme.heat}</span>
      </div>
      <div style={{height:3,borderRadius:2,background:"#1e1e2e",overflow:"hidden"}}>
        <div style={{height:"100%",width:`${theme.heat}%`,background:`linear-gradient(90deg,${color},${color}88)`,transition:"width 0.3s"}} />
      </div>
      <div style={{display:"flex",justifyContent:"space-between"}}>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color}}>{trendIcon(theme.trend)} {theme.trend}</span>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:sentColors[theme.sentDir]}}>{theme.sentDir}</span>
      </div>
    </div>
  );
}

// ── ARTICLES TAB ─────────────────────────────────────────────────────────────

function ArticlesTab({ onSelectArticle }) {
  const [filter, setFilter] = useState("all");
  const [minUrgency, setMinUrgency] = useState(0);
  const filtered = ARTICLES.filter(a =>
    (filter === "all" || a.themes.includes(filter)) &&
    a.urgency >= minUrgency
  );
  return (
    <div style={{padding:32}}>
      <SectionHeader title="Article Explorer" sub="Browse, filter and explore source articles with AI-extracted context." />
      <div style={{display:"flex",gap:12,marginBottom:24,flexWrap:"wrap"}}>
        {["all","inflation","interest_rates","banking","geopolitics","recession","energy"].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            style={{padding:"6px 14px",borderRadius:20,border:`1px solid ${filter===f?"#6366f1":"#1e1e2e"}`,background:filter===f?"#6366f1":"transparent",
              color:filter===f?"#fff":"#64748b",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:11,transition:"all 0.15s"}}>
            {f === "all" ? "All Themes" : f.replace("_"," ")}
          </button>
        ))}
        <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:10}}>
          <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569"}}>Min urgency: {minUrgency.toFixed(1)}</span>
          <input type="range" min="0" max="0.9" step="0.1" value={minUrgency} onChange={e => setMinUrgency(+e.target.value)}
            style={{accentColor:"#6366f1",width:100}} />
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:12}}>
        {filtered.map(a => <ArticleCard key={a.id} article={a} onClick={() => onSelectArticle(a)} />)}
      </div>
    </div>
  );
}

function ArticleCard({ article, onClick }) {
  const sentColor = sentColors[article.sentiment < -0.2 ? "bearish" : article.sentiment > 0.2 ? "bullish" : "neutral"];
  return (
    <div onClick={onClick}
      style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:20,cursor:"pointer",transition:"all 0.15s"}}
      onMouseEnter={e => { e.currentTarget.style.borderColor="#6366f166"; e.currentTarget.style.background="#13131f"; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor="#1e1e2e"; e.currentTarget.style.background="#0f0f1a"; }}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
        <div style={{flex:1,paddingRight:20}}>
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:14,fontWeight:600,color:"#e2e8f0",marginBottom:6,lineHeight:1.4}}>{article.title}</div>
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:"#64748b",lineHeight:1.5}}>{article.summary.slice(0,180)}...</div>
        </div>
        <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8,minWidth:120}}>
          <UrgencyBar value={article.urgency} />
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:sentColor}}>SENTIMENT {article.sentiment.toFixed(2)}</div>
        </div>
      </div>
      <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#6366f1",background:"#6366f111",padding:"2px 8px",borderRadius:4}}>{article.source}</span>
        <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#475569"}}>{article.time}</span>
        {article.themes.map(t => <span key={t} style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#8b5cf6",background:"#8b5cf611",padding:"2px 8px",borderRadius:4}}>{t.replace("_"," ")}</span>)}
        {article.risk && <span style={{marginLeft:"auto",fontFamily:"'DM Mono',monospace",fontSize:10,color:"#f97316"}}>⚠ Risk chain →</span>}
      </div>
    </div>
  );
}

function ArticleRow({ article, onClick }) {
  return (
    <div onClick={onClick}
      style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:8,padding:"14px 18px",cursor:"pointer",display:"flex",alignItems:"center",gap:16,transition:"all 0.15s"}}
      onMouseEnter={e => { e.currentTarget.style.borderColor="#6366f166"; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor="#1e1e2e"; }}>
      <UrgencyBar value={article.urgency} vertical />
      <div style={{flex:1}}>
        <div style={{fontFamily:"'DM Mono',monospace",fontSize:13,fontWeight:600,color:"#e2e8f0",marginBottom:4}}>{article.title}</div>
        <div style={{display:"flex",gap:8}}>
          <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#6366f1"}}>{article.source}</span>
          <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#475569"}}>{article.time}</span>
        </div>
      </div>
    </div>
  );
}

function UrgencyBar({ value, vertical }) {
  const color = value >= 0.8 ? "#ef4444" : value >= 0.6 ? "#f97316" : "#eab308";
  if (vertical) return (
    <div style={{width:3,height:40,borderRadius:2,background:"#1e1e2e",overflow:"hidden",flexShrink:0}}>
      <div style={{height:`${value*100}%`,background:color,marginTop:`${(1-value)*100}%`,borderRadius:2}} />
    </div>
  );
  return (
    <div style={{display:"flex",alignItems:"center",gap:6}}>
      <div style={{width:56,height:4,borderRadius:2,background:"#1e1e2e",overflow:"hidden"}}>
        <div style={{height:"100%",width:`${value*100}%`,background:color,borderRadius:2}} />
      </div>
      <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color}}>{(value*100).toFixed(0)}%</span>
    </div>
  );
}

// ── ARTICLE DETAIL ────────────────────────────────────────────────────────────

function ArticleDetail({ article, onBack }) {
  const sentColor = sentColors[article.sentiment < -0.2 ? "bearish" : article.sentiment > 0.2 ? "bullish" : "neutral"];
  return (
    <div style={{padding:32,maxWidth:860}}>
      <button onClick={onBack}
        style={{marginBottom:20,padding:"8px 16px",borderRadius:8,border:"1px solid #1e1e2e",background:"transparent",color:"#64748b",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:12}}>
        ← Back
      </button>
      <div style={{display:"flex",gap:12,marginBottom:16,flexWrap:"wrap"}}>
        <Pill label={article.source} color="#6366f1" />
        <Pill label={article.time} color="#475569" />
        {article.themes.map(t => <Pill key={t} label={t.replace("_"," ")} color="#8b5cf6" />)}
        <Pill label={`Urgency ${(article.urgency*100).toFixed(0)}%`} color={article.urgency>=0.8?"#ef4444":"#f97316"} />
      </div>
      <h1 style={{fontFamily:"'DM Mono',monospace",fontSize:22,fontWeight:700,color:"#e2e8f0",lineHeight:1.4,marginBottom:20}}>{article.title}</h1>
      <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:24,marginBottom:20}}>
        <div style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569",letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:12}}>AI Summary</div>
        <p style={{fontFamily:"'DM Mono',monospace",fontSize:13,color:"#94a3b8",lineHeight:1.7,margin:0}}>{article.summary}</p>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:20}}>
        <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:20}}>
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569",letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:10}}>Sentiment Analysis</div>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <div style={{flex:1,height:6,borderRadius:3,background:"#1e1e2e",overflow:"hidden"}}>
              <div style={{height:"100%",width:`${(article.sentiment+1)/2*100}%`,background:sentColor,borderRadius:3}} />
            </div>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:16,fontWeight:700,color:sentColor}}>{article.sentiment.toFixed(2)}</span>
          </div>
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:sentColor,marginTop:6,textTransform:"uppercase"}}>{article.sentiment<-0.2?"BEARISH":article.sentiment>0.2?"BULLISH":"NEUTRAL"}</div>
        </div>
        <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:20}}>
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569",letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:10}}>Urgency Score</div>
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:32,fontWeight:700,color:article.urgency>=0.8?"#ef4444":"#f97316"}}>{(article.urgency*100).toFixed(0)}<span style={{fontSize:14,color:"#475569"}}>/100</span></div>
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569",marginTop:4}}>{article.urgency>=0.8?"HIGH MARKET IMPACT":"MODERATE IMPACT"}</div>
        </div>
      </div>
      {article.risk && (
        <div style={{background:"#1a0f0a",border:"1px solid #ef444444",borderRadius:12,padding:24}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
            <span style={{fontSize:18}}>⚠️</span>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#ef4444",letterSpacing:"0.08em",textTransform:"uppercase",fontWeight:600}}>AI Risk Chain Analysis</span>
          </div>
          <p style={{fontFamily:"'DM Mono',monospace",fontSize:13,color:"#fca5a5",lineHeight:1.7,margin:0}}>{article.risk}</p>
        </div>
      )}
    </div>
  );
}

// ── ALERTS TAB ───────────────────────────────────────────────────────────────

function AlertsTab({ onSelectArticle }) {
  const [severityFilter, setSeverityFilter] = useState("all");
  const filtered = ALERTS.filter(a => severityFilter==="all" || a.severity===severityFilter);
  return (
    <div style={{padding:32}}>
      <SectionHeader title="Risk Alerts" sub="AI-generated risk chain alerts triggered by high-urgency market developments." />
      <div style={{display:"flex",gap:10,marginBottom:24}}>
        {["all","critical","high","medium"].map(s => (
          <button key={s} onClick={() => setSeverityFilter(s)}
            style={{padding:"6px 14px",borderRadius:20,border:`1px solid ${severityFilter===s?(severityColors[s]||"#6366f1"):"#1e1e2e"}`,
              background:severityFilter===s?(severityColors[s]||"#6366f1")+"22":"transparent",
              color:severityFilter===s?(severityColors[s]||"#6366f1"):"#64748b",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:11,transition:"all 0.15s"}}>
            {s === "all" ? "All" : s.toUpperCase()}
          </button>
        ))}
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:14}}>
        {filtered.map(alert => <AlertCard key={alert.id} alert={alert} />)}
      </div>
    </div>
  );
}

function AlertCard({ alert }) {
  const [expanded, setExpanded] = useState(false);
  const color = severityColors[alert.severity] || "#6b7280";
  return (
    <div style={{background:"#0f0f1a",border:`1px solid ${color}33`,borderLeft:`3px solid ${color}`,borderRadius:12,padding:20,transition:"all 0.15s"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
        <div style={{flex:1}}>
          <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:8}}>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,fontWeight:700,color,background:`${color}22`,padding:"2px 8px",borderRadius:4,letterSpacing:"0.06em"}}>{alert.severity.toUpperCase()}</span>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#8b5cf6",background:"#8b5cf611",padding:"2px 8px",borderRadius:4}}>{alert.theme}</span>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#475569"}}>{alert.time}</span>
          </div>
          <div style={{fontFamily:"'DM Mono',monospace",fontSize:14,fontWeight:600,color:"#e2e8f0",marginBottom:6}}>{alert.title}</div>
        </div>
        <button onClick={() => setExpanded(!expanded)}
          style={{padding:"4px 10px",borderRadius:6,border:"1px solid #1e1e2e",background:"transparent",color:"#64748b",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:11}}>
          {expanded ? "Less" : "More"}
        </button>
      </div>
      {expanded && (
        <>
          <div style={{background:"#1a0f0a",borderRadius:8,padding:14,marginBottom:12}}>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#f97316",marginBottom:6,letterSpacing:"0.06em"}}>RISK CHAIN</div>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:"#fca5a5",lineHeight:1.6}}>{alert.chain}</div>
          </div>
          <div style={{display:"flex",gap:8}}>
            {alert.assets.map(a => (
              <span key={a} style={{fontFamily:"'DM Mono',monospace",fontSize:11,padding:"4px 10px",borderRadius:6,
                background: a.includes("↑")?"#16a34a22":a.includes("↓")?"#dc262622":"#6b728022",
                border:`1px solid ${a.includes("↑")?"#16a34a44":a.includes("↓")?"#dc262644":"#6b728044"}`,
                color:a.includes("↑")?"#22c55e":a.includes("↓")?"#ef4444":"#9ca3af"}}>
                {a}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── RISK MATRIX TAB ───────────────────────────────────────────────────────────

function RiskMatrixTab() {
  return (
    <div style={{padding:32}}>
      <SectionHeader title="Macro Risk Matrix" sub="Forward-looking scenario analysis with asset class implications." />
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20,marginBottom:40}}>
        {RISK_MATRIX.map((r,i) => (
          <div key={i} style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:24}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
              <h3 style={{fontFamily:"'DM Mono',monospace",fontSize:15,fontWeight:700,color:"#e2e8f0",margin:0}}>{r.scenario}</h3>
              <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,padding:"3px 10px",borderRadius:20,
                background:r.prob==="High"?"#ef444422":r.prob==="Medium"?"#f9731622":"#16a34a22",
                border:`1px solid ${r.prob==="High"?"#ef444444":r.prob==="Medium"?"#f9731644":"#16a34a44"}`,
                color:r.prob==="High"?"#ef4444":r.prob==="Medium"?"#f97316":"#22c55e"}}>
                {r.prob}
              </span>
            </div>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:"#64748b",marginBottom:16,lineHeight:1.6}}>{r.chain}</div>
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              {r.assets.map(a => (
                <span key={a.name} style={{fontFamily:"'DM Mono',monospace",fontSize:11,padding:"4px 10px",borderRadius:6,
                  background:a.dir==="up"?"#16a34a22":a.dir==="down"?"#dc262622":"#6b728022",
                  border:`1px solid ${a.dir==="up"?"#16a34a44":a.dir==="down"?"#dc262644":"#6b728044"}`,
                  color:a.dir==="up"?"#22c55e":a.dir==="down"?"#ef4444":"#9ca3af"}}>
                  {a.name} {a.dir==="up"?"↑":a.dir==="down"?"↓":"~"}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <SectionHeader title="Cross-Theme Correlation" sub="Co-occurrence of themes across articles reveals macro linkages." />
      <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:24}}>
        {CROSS_THEMES.map((link,i) => (
          <div key={i} style={{display:"flex",alignItems:"center",gap:16,padding:"10px 0",borderBottom:"1px solid #1e1e2e8c"}}>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:"#8b5cf6",minWidth:130}}>{link.a.replace("_"," ")}</span>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#475569"}}>↔</span>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:"#8b5cf6",minWidth:130}}>{link.b.replace("_"," ")}</span>
            <div style={{flex:1,height:4,borderRadius:2,background:"#1e1e2e",overflow:"hidden"}}>
              <div style={{height:"100%",width:`${link.count/28*100}%`,background:"linear-gradient(90deg,#6366f1,#8b5cf6)",borderRadius:2}} />
            </div>
            <span style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:"#e2e8f0",minWidth:40,textAlign:"right"}}>{link.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── KNOWLEDGE GRAPH TAB ───────────────────────────────────────────────────────

function KnowledgeGraphTab() {
  const canvasRef = useRef(null);
  const [hovered, setHovered] = useState(null);

  const nodes = [
    // Themes (center ring)
    {id:"inflation",label:"Inflation",type:"theme",x:400,y:160,heat:87},
    {id:"interest_rates",label:"Interest\nRates",type:"theme",x:580,y:220,heat:78},
    {id:"banking",label:"Banking",type:"theme",x:640,y:380,heat:82},
    {id:"recession",label:"Recession",type:"theme",x:560,y:520,heat:68},
    {id:"geopolitics",label:"Geopolitics",type:"theme",x:380,y:560,heat:74},
    {id:"energy",label:"Energy",type:"theme",x:210,y:480,heat:55},
    {id:"china",label:"China",type:"theme",x:160,y:320,heat:61},
    {id:"credit",label:"Credit",type:"theme",x:230,y:180,heat:58},
    // Central banks
    {id:"fed",label:"Fed",type:"central_bank",x:420,y:320},
    {id:"ecb",label:"ECB",type:"central_bank",x:510,y:310},
    // Countries
    {id:"us",label:"USA",type:"country",x:390,y:250},
    {id:"eu",label:"EU",type:"country",x:490,y:240},
    {id:"cn",label:"China",type:"country",x:280,y:290},
    // Asset classes
    {id:"bonds",label:"Bonds",type:"asset",x:450,y:400},
    {id:"equities",label:"Equities",type:"asset",x:360,y:430},
    {id:"commodities",label:"Commodities",type:"asset",x:300,y:390},
  ];

  const edges = [
    {source:"inflation",target:"interest_rates"},{source:"inflation",target:"fed"},
    {source:"interest_rates",target:"bonds"},{source:"interest_rates",target:"equities"},
    {source:"banking",target:"credit"},{source:"banking",target:"bonds"},
    {source:"recession",target:"credit"},{source:"recession",target:"equities"},
    {source:"geopolitics",target:"energy"},{source:"geopolitics",target:"commodities"},
    {source:"china",target:"commodities"},{source:"china",target:"cn"},
    {source:"fed",target:"us"},{source:"ecb",target:"eu"},
    {source:"energy",target:"inflation"},{source:"credit",target:"recession"},
  ];

  const typeColors = {theme:"#6366f1",central_bank:"#f59e0b",country:"#22c55e",asset:"#8b5cf6"};

  const getNode = (id) => nodes.find(n => n.id === id);

  return (
    <div style={{padding:32}}>
      <SectionHeader title="Knowledge Graph" sub="Interconnected view of macro themes, entities, and asset class linkages." />
      <div style={{display:"grid",gridTemplateColumns:"1fr 260px",gap:20}}>
        <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,overflow:"hidden",position:"relative",height:620}}>
          <svg width="800" height="620" style={{display:"block"}}>
            <defs>
              <filter id="glow"><feGaussianBlur stdDeviation="2" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            </defs>
            {edges.map((e,i) => {
              const s = getNode(e.source), t = getNode(e.target);
              if (!s || !t) return null;
              return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="#1e1e2e" strokeWidth={1.5} />;
            })}
            {nodes.map(n => {
              const color = typeColors[n.type] || "#6b7280";
              const r = n.type === "theme" ? 28 : 18;
              const isHov = hovered === n.id;
              return (
                <g key={n.id} onMouseEnter={() => setHovered(n.id)} onMouseLeave={() => setHovered(null)} style={{cursor:"pointer"}}>
                  <circle cx={n.x} cy={n.y} r={r+4} fill={`${color}11`} opacity={isHov?1:0} />
                  <circle cx={n.x} cy={n.y} r={r} fill={`${color}22`} stroke={color} strokeWidth={isHov?2:1}
                    filter={isHov?"url(#glow)":""} />
                  {n.heat && (
                    <circle cx={n.x} cy={n.y} r={r * n.heat/100} fill={`${color}33`} />
                  )}
                  <text x={n.x} y={n.y+4} textAnchor="middle" fill={color}
                    fontSize={n.type==="theme"?9:8} fontFamily="'DM Mono',monospace" fontWeight="600">
                    {n.label.split("\n").map((line,i) => (
                      <tspan key={i} x={n.x} dy={i===0?0:10}>{line}</tspan>
                    ))}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:20}}>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569",marginBottom:14,letterSpacing:"0.06em",textTransform:"uppercase"}}>Legend</div>
            {[["theme","Macro Theme"],["central_bank","Central Bank"],["country","Country"],["asset","Asset Class"]].map(([type,label]) => (
              <div key={type} style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
                <div style={{width:12,height:12,borderRadius:"50%",background:typeColors[type],border:`2px solid ${typeColors[type]}`}} />
                <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#94a3b8"}}>{label}</span>
              </div>
            ))}
          </div>
          <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:20,flex:1}}>
            <div style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569",marginBottom:14,letterSpacing:"0.06em",textTransform:"uppercase"}}>Graph Stats</div>
            {[["Nodes","16"],["Edges",edges.length.toString()],["Theme Clusters","8"],["Cross-Links","12"]].map(([l,v]) => (
              <div key={l} style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                <span style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569"}}>{l}</span>
                <span style={{fontFamily:"'DM Mono',monospace",fontSize:12,fontWeight:700,color:"#e2e8f0"}}>{v}</span>
              </div>
            ))}
          </div>
          {CROSS_THEMES.slice(0,4).map(link => (
            <div key={`${link.a}-${link.b}`} style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:8,padding:"10px 14px",display:"flex",alignItems:"center",gap:10}}>
              <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#8b5cf6"}}>{link.a.replace("_"," ")}</span>
              <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#475569",flex:1,textAlign:"center"}}>↔</span>
              <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,color:"#8b5cf6"}}>{link.b.replace("_"," ")}</span>
              <span style={{fontFamily:"'DM Mono',monospace",fontSize:10,fontWeight:700,color:"#6366f1"}}>{link.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── SHARED ────────────────────────────────────────────────────────────────────

function SectionHeader({ title, sub }) {
  return (
    <div style={{marginBottom:24}}>
      <h2 style={{fontFamily:"'DM Mono',monospace",fontSize:18,fontWeight:700,color:"#e2e8f0",margin:"0 0 6px 0",letterSpacing:"-0.02em"}}>{title}</h2>
      {sub && <p style={{fontFamily:"'DM Mono',monospace",fontSize:12,color:"#475569",margin:0}}>{sub}</p>}
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <div style={{background:"#0f0f1a",border:"1px solid #1e1e2e",borderRadius:12,padding:20}}>
      <div style={{fontFamily:"'DM Mono',monospace",fontSize:11,color:"#475569",letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:16}}>{title}</div>
      {children}
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

export default function MacroLens() {
  const [activeTab, setActiveTab] = useState("Heatmap");
  const [selectedTheme, setSelectedTheme] = useState(null);
  const [selectedArticle, setSelectedArticle] = useState(null);

  const stats = { articles24h: 127, alerts: 3, totalArticles: 2847 };

  const handleSelectTheme = (theme) => {
    setSelectedTheme(theme);
    setActiveTab("Themes");
  };

  const handleSelectArticle = (article) => {
    setSelectedArticle(article);
  };

  return (
    <div style={{minHeight:"100vh",background:"#07070f",color:"#e2e8f0"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:ital,wght@0,300;0,400;0,500;1,300&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; } 
        ::-webkit-scrollbar-track { background: #07070f; } 
        ::-webkit-scrollbar-thumb { background: #1e1e2e; border-radius: 3px; }
        body { font-family: 'DM Mono', monospace; }
      `}</style>
      <TopBar activeTab={activeTab} setActiveTab={(t) => { setActiveTab(t); setSelectedArticle(null); if(t !== "Themes") setSelectedTheme(null); }} stats={stats} />
      <div style={{maxWidth:1280,margin:"0 auto"}}>
        {selectedArticle ? (
          <ArticleDetail article={selectedArticle} onBack={() => setSelectedArticle(null)} />
        ) : (
          <>
            {activeTab === "Heatmap" && <HeatmapTab onSelectTheme={handleSelectTheme} />}
            {activeTab === "Themes" && <ThemesTab selectedTheme={selectedTheme} onBack={setSelectedTheme} onSelectArticle={handleSelectArticle} />}
            {activeTab === "Articles" && <ArticlesTab onSelectArticle={handleSelectArticle} />}
            {activeTab === "Alerts" && <AlertsTab onSelectArticle={handleSelectArticle} />}
            {activeTab === "Risk Matrix" && <RiskMatrixTab />}
            {activeTab === "Knowledge Graph" && <KnowledgeGraphTab />}
          </>
        )}
      </div>
    </div>
  );
}
