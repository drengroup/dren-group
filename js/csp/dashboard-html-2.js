/* ─────────────────────────────────────────────────────────────
   CONFIGURATION — paste GA4 Measurement IDs here once created
   ───────────────────────────────────────────────────────────── */
const SITES = [
  { name: 'dren.group',                   id: 'G-SP7W2TW1CN', color: '#c9a84c', status: 'active'  },
  { name: 'travelagencydr.com',           id: 'G-RB60X9EB2P', color: '#2dd4bf', status: 'active'  },
  { name: 'blackbeards.travel',           id: 'G-NBK1L3YGJS', color: '#e8c97a', status: 'active'  },
  { name: 'cebascuba.com',                id: 'G-6G80WFWRC6', color: '#4ade80', status: 'active'  },
  { name: 'zonasuragenciadeviaje.com',    id: 'G-NYNQYWTNLE', color: '#818cf8', status: 'active'  },
  { name: 'vythally.com',                 id: 'G-1N0H8QGXTZ', color: '#fb923c', status: 'active'  },
];

/* ─────────────────────────────────────────────────────────────
   DEMO DATA — realistic placeholder until GA4 data flows in
   ───────────────────────────────────────────────────────────── */
const DAYS = 28;
function genDays(n) {
  const labels = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    labels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
  }
  return labels;
}
function genSeries(base, variance, n) {
  return Array.from({ length: n }, () =>
    Math.max(0, Math.round(base + (Math.random() - 0.5) * variance * 2)));
}

const labels28 = genDays(28);
const labels7  = genDays(7);
const labels90 = genDays(90);

// Per-site visitor series (demo)
const siteSeriesData = {
  'dren.group':                { base: 45,  variance: 20 },
  'travelagencydr.com':        { base: 280, variance: 80 },
  'blackbeards.travel':        { base: 190, variance: 60 },
  'cebascuba.com':             { base: 120, variance: 40 },
  'zonasuragenciadeviaje.com': { base: 85,  variance: 30 },
  'vythally.com':              { base: 35,  variance: 15 },
};

/* ─────────────────────────────────────────────────────────────
   CHART DEFAULTS
   ───────────────────────────────────────────────────────────── */
Chart.defaults.color = '#9a9590';
Chart.defaults.font.family = 'Inter';
Chart.defaults.font.size = 11;
const GRID = 'rgba(255,255,255,0.05)';

/* ─────────────────────────────────────────────────────────────
   STATE
   ───────────────────────────────────────────────────────────── */
let currentRange = 28;
let visitorsChartInst, siteBreakdownInst, channelChartInst, sourceDonutInst;
const siteSparklineInsts = {};

/* ─────────────────────────────────────────────────────────────
   HELPERS
   ───────────────────────────────────────────────────────────── */
function fmt(n) {
  if (n >= 1000000) return (n/1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n/1000).toFixed(1) + 'K';
  return n.toString();
}
function getSeries(site, n) {
  const s = siteSeriesData[site];
  return genSeries(s.base, s.variance, n);
}
function getLabels(n) {
  if (n === 7)  return labels7;
  if (n === 90) return labels90;
  return labels28;
}
function sum(arr) { return arr.reduce((a, b) => a + b, 0); }

/* ─────────────────────────────────────────────────────────────
   KPI UPDATE
   ───────────────────────────────────────────────────────────── */
function updateKPIs(n) {
  let totalVisitors = 0;
  SITES.forEach(s => { totalVisitors += sum(getSeries(s.name, n)); });
  const pageviews = Math.round(totalVisitors * 2.4);
  const bounce    = Math.round(42 + Math.random() * 8);
  const mins      = Math.floor(2 + Math.random() * 2);
  const secs      = Math.floor(Math.random() * 60);

  document.getElementById('kpi-visitors').textContent       = fmt(totalVisitors);
  document.getElementById('kpi-pageviews').textContent      = fmt(pageviews);
  document.getElementById('kpi-duration').textContent       = `${mins}:${secs.toString().padStart(2,'0')}`;
  document.getElementById('kpi-bounce').textContent         = bounce + '%';
  document.getElementById('kpi-visitors-delta').textContent = '↑ +12% vs prev period';
  document.getElementById('kpi-pageviews-delta').textContent= '↑ +8% vs prev period';
  document.getElementById('kpi-duration-delta').textContent = '→ similar to last period';
  document.getElementById('kpi-bounce-delta').textContent   = '↓ -3% vs prev period';
  document.getElementById('chart-meta').textContent         = `${n} days`;
}

/* ─────────────────────────────────────────────────────────────
   VISITORS LINE CHART
   ───────────────────────────────────────────────────────────── */
function buildVisitorsChart(n) {
  const labels = getLabels(n);
  // Total across all sites per day
  const totals = Array(n).fill(0);
  SITES.forEach(s => {
    const series = getSeries(s.name, n);
    series.forEach((v, i) => totals[i] += v);
  });

  const ctx = document.getElementById('visitorsChart');
  if (visitorsChartInst) visitorsChartInst.destroy();
  visitorsChartInst = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Total Visitors',
        data: totals,
        borderColor: '#c9a84c',
        backgroundColor: 'rgba(201,168,76,0.08)',
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        fill: true,
        tension: 0.4,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: {
        backgroundColor: '#181818',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        titleColor: '#f0ede8',
        bodyColor: '#9a9590',
        callbacks: { label: ctx => ' ' + fmt(ctx.parsed.y) + ' visitors' }
      }},
      scales: {
        x: { grid: { color: GRID }, ticks: { maxTicksLimit: 7 } },
        y: { grid: { color: GRID }, ticks: { callback: v => fmt(v) }, beginAtZero: true }
      }
    }
  });
}

/* ─────────────────────────────────────────────────────────────
   SITE BREAKDOWN DOUGHNUT
   ───────────────────────────────────────────────────────────── */
function buildSiteBreakdown(n) {
  const totals = SITES.map(s => sum(getSeries(s.name, n)));
  const ctx = document.getElementById('siteBreakdownChart');
  if (siteBreakdownInst) siteBreakdownInst.destroy();
  siteBreakdownInst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: SITES.map(s => s.name),
      datasets: [{
        data: totals,
        backgroundColor: SITES.map(s => s.color),
        borderColor: '#111111',
        borderWidth: 2,
        hoverOffset: 6,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 10, padding: 10, font: { size: 10 } } },
        tooltip: {
          backgroundColor: '#181818',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          callbacks: {
            label: ctx => {
              const total = ctx.dataset.data.reduce((a,b)=>a+b,0);
              const pct = Math.round(ctx.parsed / total * 100);
              return ` ${fmt(ctx.parsed)} visitors (${pct}%)`;
            }
          }
        }
      },
      cutout: '65%',
    }
  });
}

/* ─────────────────────────────────────────────────────────────
   CHANNEL BAR CHART
   ───────────────────────────────────────────────────────────── */
function buildChannelChart(n) {
  const channels = ['Organic Search', 'Direct', 'Social', 'Referral', 'Email', 'Paid Search'];
  const shares   = [38, 24, 18, 10, 6, 4];
  const totalV   = SITES.reduce((t, s) => t + sum(getSeries(s.name, n)), 0);
  const vals     = shares.map(p => Math.round(totalV * p / 100));
  const colors   = ['#c9a84c','#2dd4bf','#818cf8','#4ade80','#fb923c','#f87171'];

  const ctx = document.getElementById('channelChart');
  if (channelChartInst) channelChartInst.destroy();
  channelChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: channels,
      datasets: [{
        data: vals,
        backgroundColor: colors,
        borderRadius: 6,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#181818',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          callbacks: { label: ctx => ` ${fmt(ctx.parsed.x)} visitors` }
        }
      },
      scales: {
        x: { grid: { color: GRID }, ticks: { callback: v => fmt(v) } },
        y: { grid: { display: false } }
      }
    }
  });
}

/* ─────────────────────────────────────────────────────────────
   SOURCE DONUT
   ───────────────────────────────────────────────────────────── */
function buildSourceDonut() {
  const sources = ['Google', 'Direct', 'Instagram', 'Facebook', 'Other'];
  const vals    = [42, 24, 16, 10, 8];
  const colors  = ['#c9a84c','#2dd4bf','#818cf8','#4ade80','#9a9590'];

  const ctx = document.getElementById('sourceDonut');
  if (sourceDonutInst) sourceDonutInst.destroy();
  sourceDonutInst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: sources,
      datasets: [{
        data: vals,
        backgroundColor: colors,
        borderColor: '#111111',
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#181818',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          callbacks: { label: ctx => ` ${ctx.parsed}%` }
        }
      },
      cutout: '60%',
    }
  });

  // Legend
  const leg = document.getElementById('donutLegend');
  leg.innerHTML = sources.map((s, i) => `
    <div class="legend-item">
      <div class="legend-label">
        <span class="legend-dot" style="background:${colors[i]}"></span>
        ${s}
      </div>
      <span class="legend-pct">${vals[i]}%</span>
    </div>
  `).join('');
}

/* ─────────────────────────────────────────────────────────────
   SITES GRID
   ───────────────────────────────────────────────────────────── */
function buildSitesGrid(n) {
  const grid = document.getElementById('sitesGrid');
  grid.innerHTML = '';

  SITES.forEach((site, idx) => {
    const series   = getSeries(site.name, n);
    const visitors = sum(series);
    const pageviews = Math.round(visitors * 2.4);
    const bounce   = Math.round(38 + Math.random() * 15);
    const change   = Math.round((Math.random() - 0.3) * 40);
    const changeCls = change >= 0 ? 'up' : 'down';
    const changeStr = change >= 0 ? `↑ +${change}%` : `↓ ${change}%`;
    const statusCls = site.id ? 'active' : 'pending';

    const card = document.createElement('div');
    card.className = 'site-card';
    card.innerHTML = `
      <div class="site-card__header">
        <span class="site-card__name">${site.name}</span>
        <span class="site-card__status ${statusCls}" title="${site.id ? 'GA4 active' : 'GA4 setup pending'}"></span>
      </div>
      <div class="site-card__metrics">
        <div>
          <div class="site-metric__label">Visitors</div>
          <div class="site-metric__value">${fmt(visitors)}</div>
          <div class="site-metric__change ${changeCls}">${changeStr}</div>
        </div>
        <div>
          <div class="site-metric__label">Page Views</div>
          <div class="site-metric__value">${fmt(pageviews)}</div>
          <div class="site-metric__change neutral">last ${n}d</div>
        </div>
        <div>
          <div class="site-metric__label">Bounce Rate</div>
          <div class="site-metric__value">${bounce}%</div>
          <div class="site-metric__change ${bounce < 50 ? 'up' : 'down'}">${bounce < 50 ? 'good' : 'high'}</div>
        </div>
        <div>
          <div class="site-metric__label">GA4 ID</div>
          <div class="site-metric__value" style="font-size:0.7rem;font-weight:500;color:${site.id ? 'var(--green)' : 'var(--amber)'}">
            ${site.id || 'Pending'}
          </div>
        </div>
      </div>
      <div class="site-card__chart">
        <canvas id="sparkline-${idx}"></canvas>
      </div>
    `;
    grid.appendChild(card);

    // Sparkline
    const sCtx = document.getElementById(`sparkline-${idx}`);
    if (siteSparklineInsts[idx]) siteSparklineInsts[idx].destroy();
    siteSparklineInsts[idx] = new Chart(sCtx, {
      type: 'line',
      data: {
        labels: getLabels(n),
        datasets: [{
          data: series,
          borderColor: site.color,
          backgroundColor: site.color + '18',
          borderWidth: 1.5,
          pointRadius: 0,
          fill: true,
          tension: 0.4,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: { display: false },
          y: { display: false }
        },
        animation: false,
      }
    });
  });
}

/* ─────────────────────────────────────────────────────────────
   TAB SWITCHING
   ───────────────────────────────────────────────────────────── */
function switchTab(name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`.tab[onclick="switchTab('${name}')"]`).classList.add('active');
  ['overview','traffic','sites'].forEach(t => {
    document.getElementById(`tab-${t}`).style.display = t === name ? '' : 'none';
  });
  if (name === 'traffic') {
    buildChannelChart(currentRange);
    buildSourceDonut();
  }
  if (name === 'sites') {
    buildSitesGrid(currentRange);
  }
}

/* ─────────────────────────────────────────────────────────────
   RANGE SWITCHING
   ───────────────────────────────────────────────────────────── */
function updateRange(val) {
  currentRange = parseInt(val);
  const active = document.querySelector('.tab.active').getAttribute('onclick').match(/'(\w+)'/)[1];
  renderAll(active);
}
function renderAll(tab) {
  updateKPIs(currentRange);
  buildVisitorsChart(currentRange);
  buildSiteBreakdown(currentRange);
  if (tab === 'traffic') { buildChannelChart(currentRange); buildSourceDonut(); }
  if (tab === 'sites')   { buildSitesGrid(currentRange); }
}

/* ─────────────────────────────────────────────────────────────
   INIT
   ───────────────────────────────────────────────────────────── */
/* ─────────────────────────────────────────────────────────────
   AUTH — credentials stored as SHA-256 hash (never plaintext)
   To update password: run SHA256("analytics@dren.group:NEWPASSWORD")
   and replace HASH below.
   ───────────────────────────────────────────────────────────── */
const AUTH = {
  email: 'analytics@dren.group',
  hash: '0eb88a2c1b157b2ae1fc443c0c02f08b657a2e4c75a86c3d8fed01db5a38ea70',
};

async function sha256(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,'0')).join('');
}

async function attemptLogin() {
  const email = document.getElementById('emailInput').value.trim().toLowerCase();
  const pass  = document.getElementById('passInput').value;
  const err   = document.getElementById('loginError');

  if (!email || !pass) { err.textContent = 'Enter email and password.'; return; }

  const hash = await sha256(email + ':' + pass);

  if (email === AUTH.email && hash === AUTH.hash) {
    sessionStorage.setItem('dg_dash_auth', '1');
    sessionStorage.setItem('dg_dash_user', email);
    showDashboard();
  } else {
    err.textContent = 'Incorrect email or password.';
    document.getElementById('passInput').value = '';
  }
}

function logout() {
  sessionStorage.removeItem('dg_dash_auth');
  sessionStorage.removeItem('dg_dash_user');
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('dashboardScreen').style.display = 'none';
  document.getElementById('passInput').value = '';
  document.getElementById('loginError').textContent = '';
}

function showDashboard() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('dashboardScreen').style.display = 'block';
  initDashboard();
}

function initDashboard() {
  // Check if all GA4 IDs are configured
  const allConfigured = SITES.every(s => s.id);
  if (allConfigured) document.getElementById('setupNotice').classList.add('hidden');

  // Set last updated time
  const now = new Date();
  document.getElementById('lastUpdated').textContent =
    'Refreshed ' + now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  updateKPIs(currentRange);
  buildVisitorsChart(currentRange);
  buildSiteBreakdown(currentRange);
}

document.addEventListener('DOMContentLoaded', () => {
  // Allow Enter key on password field
  document.getElementById('passInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') attemptLogin();
  });
  document.getElementById('emailInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('passInput').focus();
  });
  // Check if already logged in this session
  if (sessionStorage.getItem('dg_dash_auth') === '1') {
    showDashboard();
  }
});
