import "./styles.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1";
const REDIRECT_BASE = import.meta.env.VITE_REDIRECT_BASE_URL || `${API_BASE}/urls`;

const state = {
  token: localStorage.getItem("pl_token") || "",
  user: JSON.parse(localStorage.getItem("pl_user") || "null"),
  urls: [],
  selectedShortId: "",
  activeView: "dashboard",
  loading: false,
};

const $ = (selector) => document.querySelector(selector);

const request = async (path, options = {}) => {
  const headers = {
    "Content-Type": "application/json",
    ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.message || payload?.errors?.[0]?.msg || "Request failed";
    throw new Error(message);
  }
  return payload.data;
};

const formatNumber = (value) => new Intl.NumberFormat("en-IN").format(value || 0);
const formatDate = (value) => (value ? new Date(value).toLocaleString() : "Never");
const shortUrl = (shortId) => `${REDIRECT_BASE}/${shortId}`;

const saveSession = (data) => {
  state.token = data.accessToken;
  state.user = data.user;
  localStorage.setItem("pl_token", state.token);
  localStorage.setItem("pl_user", JSON.stringify(state.user));
};

const clearSession = () => {
  state.token = "";
  state.user = null;
  state.urls = [];
  localStorage.removeItem("pl_token");
  localStorage.removeItem("pl_user");
};

const toast = (message, type = "success") => {
  const node = $("#toast");
  if (!node) return;
  node.textContent = message;
  node.className = `toast show ${type}`;
  setTimeout(() => {
    node.className = "toast";
  }, 3200);
};

const aggregateByDate = (urls) => {
  const map = new Map();
  urls.forEach((url) => {
    (url.visitHistory || []).forEach((visit) => {
      const day = new Date(visit.timestamp).toISOString().slice(0, 10);
      map.set(day, (map.get(day) || 0) + 1);
    });
  });

  const today = new Date();
  const days = Array.from({ length: 10 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (9 - index));
    const key = date.toISOString().slice(0, 10);
    return { label: date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }), value: map.get(key) || 0 };
  });
  return days;
};

const aggregateByHour = (urls) => {
  const hours = Array.from({ length: 24 }, (_, hour) => ({ label: `${hour}`, value: 0 }));
  urls.forEach((url) => {
    (url.visitHistory || []).forEach((visit) => {
      const hour = new Date(visit.timestamp).getHours();
      hours[hour].value += 1;
    });
  });
  return hours;
};

const getStats = () => {
  const totalLinks = state.urls.length;
  const totalClicks = state.urls.reduce((sum, url) => sum + (url.totalClicks ?? url.visitHistory?.length ?? 0), 0);
  const topLink = [...state.urls].sort((a, b) => (b.totalClicks || 0) - (a.totalClicks || 0))[0];
  const recentClicks = state.urls
    .flatMap((url) => (url.visitHistory || []).map((visit) => ({ ...visit, shortId: url.shortId, redirectUrl: url.redirectUrl })))
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 6);

  return { totalLinks, totalClicks, topLink, recentClicks };
};

const lineChart = (points) => {
  const width = 620;
  const height = 230;
  const padding = 28;
  const max = Math.max(1, ...points.map((point) => point.value));
  const step = (width - padding * 2) / Math.max(1, points.length - 1);
  const coords = points.map((point, index) => {
    const x = padding + index * step;
    const y = height - padding - (point.value / max) * (height - padding * 2);
    return { ...point, x, y };
  });
  const path = coords.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const area = `${path} L ${width - padding} ${height - padding} L ${padding} ${height - padding} Z`;

  return `
    <svg class="line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Clicks trend">
      <defs>
        <linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#2bb3a3" stop-opacity="0.32"></stop>
          <stop offset="100%" stop-color="#2bb3a3" stop-opacity="0"></stop>
        </linearGradient>
      </defs>
      ${[0, 1, 2, 3].map((row) => `<line x1="${padding}" y1="${padding + row * 48}" x2="${width - padding}" y2="${padding + row * 48}" />`).join("")}
      <path class="chart-area" d="${area}"></path>
      <path class="chart-line" d="${path}"></path>
      ${coords.map((point) => `<circle cx="${point.x}" cy="${point.y}" r="4"><title>${point.label}: ${point.value}</title></circle>`).join("")}
    </svg>
    <div class="axis-labels">${points.map((point) => `<span>${point.label}</span>`).join("")}</div>
  `;
};

const barChart = (points) => {
  const max = Math.max(1, ...points.map((point) => point.value));
  return `
    <div class="bar-chart">
      ${points.map((point) => `
        <button class="bar" style="--h:${Math.max(4, (point.value / max) * 100)}%" title="${point.label}:00 - ${point.value} clicks">
          <span></span>
        </button>
      `).join("")}
    </div>
    <div class="hour-labels"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
  `;
};

const renderShell = () => {
  $("#app").innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <a class="brand" href="#" data-view="dashboard">
          <span class="brand-mark">P</span>
          <span><strong>PulseLink</strong><small>URL intelligence</small></span>
        </a>
        <nav>
          <a class="active" href="#" data-view="dashboard">Dashboard</a>
          <a href="#" data-view="links">Links</a>
          <a href="#" data-view="activity">Activity</a>
        </nav>
        <div class="profile-chip">
          <span>${state.user?.username?.slice(0, 1)?.toUpperCase() || "U"}</span>
          <div><strong>${state.user?.username || "User"}</strong><small>${state.user?.email || ""}</small></div>
        </div>
      </aside>
      <main>
        <header class="topbar">
          <div>
            <p class="eyebrow">Live analytics workspace</p>
            <h1>Short links with signal, not guesswork.</h1>
          </div>
          <button id="logoutBtn" class="ghost-btn">Sign out</button>
        </header>
        <section class="composer">
          <div>
            <label for="urlInput">Destination URL</label>
            <form id="shortenForm">
              <input id="urlInput" type="url" placeholder="https://example.com/campaign" required />
              <button class="primary-btn" type="submit">Create short link</button>
            </form>
          </div>
        </section>
        <section id="dashboardStats" class="stats-grid page-view" data-page="dashboard"></section>
        <section class="dashboard-filter page-view" data-page="dashboard">
          <label for="dashboardLinkSelect">Analytics scope</label>
          <select id="dashboardLinkSelect"></select>
        </section>
        <section class="content-grid page-view" data-page="dashboard">
          <div class="panel wide">
            <div class="panel-head"><div><p class="eyebrow">Clicks</p><h2>10 day trend</h2></div><span id="trendScope" class="scope-pill"></span></div>
            <div id="trendChart"></div>
          </div>
          <div class="panel">
            <div class="panel-head"><div><p class="eyebrow">Timing</p><h2>Hourly spread</h2></div><span id="hourScope" class="scope-pill"></span></div>
            <div id="hourChart"></div>
          </div>
        </section>
        <section class="page-view single-view" data-page="links">
          <div class="panel">
            <div class="panel-head"><div><p class="eyebrow">Inventory</p><h2>Your links</h2></div><select id="linkSelect"></select></div>
            <div class="table-wrap"><table><thead><tr><th>Short link</th><th>Destination</th><th>Clicks</th><th>Last click</th><th></th></tr></thead><tbody id="linkRows"></tbody></table></div>
          </div>
        </section>
        <section class="page-view single-view" data-page="activity">
          <div class="panel">
            <div class="panel-head"><div><p class="eyebrow">Latest</p><h2>Click feed</h2></div></div>
            <div id="activityFeed" class="activity-feed"></div>
          </div>
        </section>
      </main>
      <div id="toast" class="toast"></div>
    </div>
  `;
};

const renderDashboard = () => {
  const stats = getStats();
  const selected = state.selectedShortId ? state.urls.find((url) => url.shortId === state.selectedShortId) : null;

  $("#dashboardStats").innerHTML = `
    <article class="stat-card"><small>Total clicks</small><strong>${formatNumber(stats.totalClicks)}</strong><span>Across every tracked redirect</span></article>
    <article class="stat-card"><small>Active links</small><strong>${formatNumber(stats.totalLinks)}</strong><span>Created in this workspace</span></article>
    <article class="stat-card"><small>Top performer</small><strong>${stats.topLink?.shortId || "None"}</strong><span>${stats.topLink ? `${stats.topLink.totalClicks || 0} clicks` : "Create your first link"}</span></article>
    <article class="stat-card accent"><small>Selected</small><strong>${selected?.shortId || "All links"}</strong><span>${selected ? selected.redirectUrl : "Portfolio-wide analytics"}</span></article>
  `;

  $("#trendChart").innerHTML = lineChart(aggregateByDate(selected ? [selected] : state.urls));
  $("#hourChart").innerHTML = barChart(aggregateByHour(selected ? [selected] : state.urls));
  const selectorOptions = `<option value="">All links</option>${state.urls.map((url) => `<option value="${url.shortId}" ${state.selectedShortId === url.shortId ? "selected" : ""}>${url.shortId}</option>`).join("")}`;
  $("#dashboardLinkSelect").innerHTML = selectorOptions;
  $("#linkSelect").innerHTML = selectorOptions;
  const scopeText = selected ? selected.shortId : "All links";
  $("#trendScope").textContent = scopeText;
  $("#hourScope").textContent = scopeText;
  $("#linkRows").innerHTML = state.urls.length
    ? state.urls.map((url) => `
      <tr>
        <td><a href="${shortUrl(url.shortId)}" target="_blank" rel="noreferrer">${url.shortId}</a></td>
        <td class="truncate">${url.redirectUrl}</td>
        <td>${formatNumber(url.totalClicks || 0)}</td>
        <td>${formatDate(url.lastClickedAt)}</td>
        <td class="actions"><button data-copy="${shortUrl(url.shortId)}">Copy</button><button data-open="${shortUrl(url.shortId)}">Open</button></td>
      </tr>
    `).join("")
    : `<tr><td colspan="5" class="empty">Create a link to start tracking clicks.</td></tr>`;

  $("#activityFeed").innerHTML = stats.recentClicks.length
    ? stats.recentClicks.map((item) => `<div class="activity-item"><strong>${item.shortId}</strong><span>${formatDate(item.timestamp)}</span><small>${item.redirectUrl}</small></div>`).join("")
    : `<div class="empty-state">No clicks yet. Open one of your short links to generate the first event.</div>`;

  setView(state.activeView, false);
};

const setView = (view, shouldScroll = true) => {
  state.activeView = view;
  document.querySelectorAll("[data-view]").forEach((link) => {
    link.classList.toggle("active", link.dataset.view === view);
  });
  document.querySelectorAll("[data-page]").forEach((page) => {
    page.classList.toggle("hidden", page.dataset.page !== view);
  });
  if (shouldScroll) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
};

const loadUrls = async () => {
  state.loading = true;
  try {
    state.urls = await request("/urls");
    renderDashboard();
    bindDynamicEvents();
  } catch (error) {
    toast(error.message, "error");
    if (error.message.toLowerCase().includes("token") || error.message.toLowerCase().includes("unauthorized")) {
      clearSession();
      renderAuth();
    }
  } finally {
    state.loading = false;
  }
};

const bindAppEvents = () => {
  $("#logoutBtn").addEventListener("click", async () => {
    try {
      await request("/users/logout", { method: "POST", body: JSON.stringify({}) });
    } catch (_) {
      // Local logout should still happen when the server session is already gone.
    }
    clearSession();
    renderAuth();
  });

  document.querySelectorAll("[data-view]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      setView(link.dataset.view);
    });
  });

  $("#shortenForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = $("#urlInput");
    try {
      const created = await request("/urls", {
        method: "POST",
        body: JSON.stringify({ originalUrl: input.value.trim() }),
      });
      input.value = "";
      state.selectedShortId = created.shortId;
      toast("Short link created");
      await loadUrls();
    } catch (error) {
      toast(error.message, "error");
    }
  });

  const handleLinkSelection = (event) => {
    state.selectedShortId = event.target.value;
    renderDashboard();
    bindDynamicEvents();
  };

  $("#dashboardLinkSelect").addEventListener("change", handleLinkSelection);
  $("#linkSelect").addEventListener("change", handleLinkSelection);

  bindDynamicEvents();
};

const bindDynamicEvents = () => {
  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      await navigator.clipboard.writeText(button.dataset.copy);
      toast("Short link copied");
    });
  });
  document.querySelectorAll("[data-open]").forEach((button) => {
    button.addEventListener("click", () => window.open(button.dataset.open, "_blank", "noopener,noreferrer"));
  });
};

const renderAuth = () => {
  $("#app").innerHTML = `
    <main class="auth-page">
      <section class="auth-visual">
        <div class="visual-grid">
          <div class="metric-tile tall"><small>CTR-ready</small><strong>Analytics</strong><span>Daily trends, hourly peaks, recent clicks.</span></div>
          <div class="metric-tile"><small>Redirects</small><strong>Fast</strong></div>
          <div class="metric-tile"><small>Stack</small><strong>Node + Mongo</strong></div>
        </div>
      </section>
      <section class="auth-card">
        <div class="auth-head">
          <span class="brand-mark">P</span>
          <div><p class="eyebrow">PulseLink</p><h1>Manage every short link from one sharp dashboard.</h1></div>
        </div>
        <div class="tabs"><button class="active" data-tab="login">Login</button><button data-tab="register">Register</button></div>
        <form id="loginForm" class="auth-form">
          <label>Email or username<input name="identity" required placeholder="you@example.com" /></label>
          <label>Password<input name="password" type="password" required placeholder="********" /></label>
          <button class="primary-btn" type="submit">Enter dashboard</button>
        </form>
        <form id="registerForm" class="auth-form hidden">
          <label>Full name<input name="fullName" required placeholder="Vansh Agrawal" /></label>
          <label>Username<input name="username" required placeholder="vansh" /></label>
          <label>Email<input name="email" type="email" required placeholder="you@example.com" /></label>
          <label>Password<input name="password" type="password" required minlength="6" placeholder="Minimum 6 characters" /></label>
          <button class="primary-btn" type="submit">Create account</button>
        </form>
        <p class="helper">For a quick demo, set <code>SKIP_EMAIL_VERIFICATION=true</code> in the backend env before registering.</p>
      </section>
      <div id="toast" class="toast"></div>
    </main>
  `;

  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-tab]").forEach((node) => node.classList.remove("active"));
      button.classList.add("active");
      $("#loginForm").classList.toggle("hidden", button.dataset.tab !== "login");
      $("#registerForm").classList.toggle("hidden", button.dataset.tab !== "register");
    });
  });

  $("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const identity = form.get("identity").trim();
    const body = identity.includes("@")
      ? { email: identity, password: form.get("password") }
      : { username: identity.toLowerCase(), password: form.get("password") };
    try {
      const data = await request("/users/login", { method: "POST", body: JSON.stringify(body) });
      saveSession(data);
      renderShell();
      bindAppEvents();
      await loadUrls();
    } catch (error) {
      toast(error.message, "error");
    }
  });

  $("#registerForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      fullName: form.get("fullName").trim(),
      username: form.get("username").trim().toLowerCase(),
      email: form.get("email").trim(),
      password: form.get("password"),
    };
    try {
      await request("/users/register", { method: "POST", body: JSON.stringify(body) });
      toast("Account created. Login now, or verify email if enabled.");
      document.querySelector('[data-tab="login"]').click();
    } catch (error) {
      toast(error.message, "error");
    }
  });
};

const start = async () => {
  if (!state.token) {
    renderAuth();
    return;
  }

  renderShell();
  bindAppEvents();
  await loadUrls();
};

start();
