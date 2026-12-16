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
    sessionStorage.setItem('syntax_auth', '1');
    sessionStorage.setItem('syntax_user', email);
    showDashboard();
  } else {
    err.textContent = 'Incorrect email or password.';
    document.getElementById('passInput').value = '';
  }
}

function logout() {
  sessionStorage.removeItem('syntax_auth');
  sessionStorage.removeItem('syntax_user');
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('dashboardScreen').style.display = 'none';
  document.getElementById('passInput').value = '';
  document.getElementById('loginError').textContent = '';
}

function showDashboard() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('dashboardScreen').style.display = 'block';
  document.getElementById('topbarUser').textContent = sessionStorage.getItem('syntax_user') || AUTH.email;
  showView('all', document.querySelector('.sidebar__item.active'));
}

// Allow Enter key on password field
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('passInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') attemptLogin();
  });
  document.getElementById('emailInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('passInput').focus();
  });
  // Check if already logged in this session
  if (sessionStorage.getItem('syntax_auth') === '1') showDashboard();
});

/* ─────────────────────────────────────────────────────────────
   LOOKER STUDIO EMBED URLs
   Paste your Looker Studio report embed URLs here once created.
   Instructions: looker.studio → Create → Report → Share → Embed
   ───────────────────────────────────────────────────────────── */
const EMBEDS = {
  all:  '', // All-sites overview report
  tadr: '', // travelagencydr.com report
  bb:   '', // blackbeards.travel report
  ceba: '', // cebascuba.com report
  zona: '', // zonasuragenciadeviaje.com report
  vyth: '', // vythally.com report
  dren: '', // dren.group report
};

const GA4_IDS = {
  all:  'Multiple',
  tadr: 'G-RB60X9EB2P',
  bb:   'G-NBK1L3YGJS',
  ceba: 'G-6G80WFWRC6',
  zona: 'G-NYNQYWTNLE',
  vyth: 'G-1N0H8QGXTZ',
  dren: 'G-SP7W2TW1CN',
};

const VIEW_META = {
  all:  { title: 'All Sites Overview',          domain: 'All 7 properties combined'           },
  tadr: { title: 'Travel Agency DR',            domain: 'travelagencydr.com'                  },
  bb:   { title: 'BlackBeards Travel',          domain: 'blackbeards.travel'                  },
  ceba: { title: 'CEBA Scuba',                  domain: 'cebascuba.com'                       },
  zona: { title: 'Zona Sur Agencia de Viaje',   domain: 'zonasuragenciadeviaje.com'           },
  vyth: { title: 'Vythally',                    domain: 'vythally.com'                        },
  dren: { title: 'Dren Group',                  domain: 'dren.group'                          },
};

/* ─────────────────────────────────────────────────────────────
   LOOKER STUDIO SETUP INSTRUCTIONS (shown until URL is set)
   ───────────────────────────────────────────────────────────── */
const SETUP_STEPS = [
  { n:1, text: 'Go to <strong><a href="https://lookerstudio.google.com" target="_blank" style="color:var(--gold)">lookerstudio.google.com</a></strong> — sign in as <strong>analytics@dren.group</strong>' },
  { n:2, text: 'Click <strong>Create → Report</strong>. Add data source: choose <strong>Google Analytics</strong> → select the property for this site.' },
  { n:3, text: 'Build the report: drag in Visitors, Sessions, Traffic Source, Top Pages, and Events charts. Style as needed.' },
  { n:4, text: 'Click <strong>Share → Embed report</strong>. Copy the embed URL (starts with <code style="color:var(--teal);font-size:0.78rem">https://lookerstudio.google.com/embed/reporting/...</code>)' },
  { n:5, text: 'Give the embed URL to Claude and it will be added to this dashboard instantly.' },
];

function showView(key, btn) {
  // Update sidebar active state
  document.querySelectorAll('.sidebar__item').forEach(el => el.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const meta   = VIEW_META[key];
  const embedUrl = EMBEDS[key];
  const ga4id  = GA4_IDS[key];
  const content = document.getElementById('mainContent');

  const embedSection = embedUrl
    ? `<div class="embed-container">
         <iframe src="${embedUrl}"
                 height="800"
                 allowfullscreen
                 sandbox="allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox">
         </iframe>
       </div>`
    : `<div class="setup-card">
         <div class="setup-card__icon">📊</div>
         <div class="setup-card__title">Connect Looker Studio</div>
         <div class="setup-card__desc">
           Looker Studio is Google's free analytics reporting tool. It connects directly to your GA4 data
           and renders live charts — visitors, traffic sources, top pages, conversions, and more.
           Once you create a report and paste the embed URL, it appears here automatically.
         </div>
         <div class="setup-steps">
           ${SETUP_STEPS.map(s => `
             <div class="setup-step">
               <div class="setup-step__num">${s.n}</div>
               <div class="setup-step__text">${s.text}</div>
             </div>`).join('')}
         </div>
         <a class="setup-link" href="https://lookerstudio.google.com" target="_blank">Open Looker Studio →</a>
       </div>`;

  content.innerHTML = `
    <div class="content__header">
      <div class="content__title">${meta.title}</div>
      <div class="content__meta">${meta.domain} &nbsp;·&nbsp; GA4: <span style="color:var(--teal);font-family:'JetBrains Mono',monospace;font-size:0.78rem">${ga4id}</span></div>
    </div>

    <div class="stats-row">
      <div class="stat-card">
        <div class="stat-card__label">Status</div>
        <div class="stat-card__value" style="font-size:1.1rem;color:var(--green)">● Tracking</div>
        <div class="stat-card__sub">GA4 active on site</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">Looker Studio</div>
        <div class="stat-card__value" style="font-size:1.1rem;color:${embedUrl ? 'var(--green)' : 'var(--amber)'}">
          ${embedUrl ? '● Connected' : '● Setup needed'}
        </div>
        <div class="stat-card__sub">${embedUrl ? 'Report embedded' : 'Paste embed URL to activate'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">Data latency</div>
        <div class="stat-card__value" style="font-size:1.1rem">24–48h</div>
        <div class="stat-card__sub">GA4 standard delay</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__label">Measurement ID</div>
        <div class="stat-card__value" style="font-size:0.85rem;font-family:'JetBrains Mono',monospace;color:var(--teal)">${ga4id}</div>
        <div class="stat-card__sub">Deployed on site</div>
      </div>
    </div>

    ${embedSection}
  `;
}
