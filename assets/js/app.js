const NO_DATA = "Public data nahi mila";
const DATA_URL = "data/operations.json";

async function loadData() {
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`Could not load public data (${response.status})`);
  return response.json();
}

function sourceMarkup(entry) {
  if (!entry || entry.value === null || entry.value === undefined || entry.value === "" || !hasPublicCitation(entry)) {
    return `<strong>${NO_DATA}</strong><small>No dated, verified public figure available.</small>`;
  }
  return `<strong>${escapeHtml(entry.value)}${entry.unit ? ` ${escapeHtml(entry.unit)}` : ""}</strong><small>Reported ${escapeHtml(entry.publishedDate)} · <a href="${escapeHtml(entry.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a></small>`;
}

function hasPublicCitation(entry) {
  if (!entry || typeof entry.sourceUrl !== "string" || typeof entry.publishedDate !== "string" || !validDate(entry.publishedDate)) return false;
  try {
    const source = new URL(entry.sourceUrl);
    return source.protocol === "https:" && source.hostname.includes(".") && !source.username && !source.password;
  } catch {
    return false;
  }
}

function profileValue(entry) {
  if (!entry || typeof entry !== "object" || entry.value === null || entry.value === undefined || !hasPublicCitation(entry)) {
    return `<strong>${NO_DATA}</strong><small>No dated public source verified.</small>`;
  }
  return sourceMarkup(entry);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function renderDaily(data) {
  const metrics = data.cilDailyMetrics || {};
  const container = document.getElementById("daily-metrics");
  if (!container) return;
  container.innerHTML = [
    ["Daily production", metrics.production],
    ["Daily offtake", metrics.offtake]
  ].map(([label, entry]) => `<article class="metric-card"><span>${label}</span>${sourceMarkup(entry)}</article>`).join("");
}

function renderAreas(data) {
  const target = document.getElementById("area-facts");
  if (!target) return;
  const area = data.hasdeoArea || {};
  const fields = [
    ["Company", area.company],
    ["Area", area.area],
    ["Officially listed mines", area.mineList],
    ["Verification status", area.verification]
  ];
  target.innerHTML = fields.map(([label, value]) => `<article class="data-card"><span>${label}</span><strong>${escapeHtml(value || NO_DATA)}</strong><small>${label === "Verification status" ? "Source verification pending; no unsupported area or mine facts are asserted." : "Source-linked public information pending verification."}</small></article>`).join("");
}

function renderMine(data) {
  const factsTarget = document.getElementById("mine-facts");
  if (!factsTarget) return;
  const profile = data.hasdeoMineProfile || {};
  const fields = [
    ["Mine name", profile.mineName],
    ["Location", profile.location],
    ["Mine type", profile.mineType],
    ["Mining method", profile.miningMethod],
    ["Lease area", profile.leaseArea],
    ["Private contractor", profile.contractor]
  ];
  factsTarget.innerHTML = fields.map(([label, value]) => `<div class="fact-row"><span>${label}</span><div class="fact-value">${profileValue(value)}</div></div>`).join("");
  const operatingTarget = document.getElementById("mine-operation-facts");
  if (operatingTarget) {
    const operational = [
      ["Capacity", profile.capacity],
      ["Production", profile.production],
      ["Reported gas information", profile.reportedGas]
    ];
    operatingTarget.innerHTML = operational.map(([label, entry]) => `<article class="data-card"><span>${label}</span>${entry ? sourceMarkup(entry) : `<strong>${NO_DATA}</strong><small>No source-linked public mine figure available.</small>`}</article>`).join("");
  }
  renderHistory(profile);
}

function renderHistory(profile) {
  const target = document.getElementById("history-content");
  if (!target) return;
  const sections = [
    ["Accident history", profile.accidents],
    ["Fatality history", profile.fatalities]
  ];
  target.innerHTML = `<div class="history-grid">${sections.map(([title, records]) => {
    const verified = Array.isArray(records) ? records.filter((record) =>
      record && record.eventDate && record.description && hasPublicCitation(record)
    ) : [];
    return `<article class="history-card"><h3>${title}</h3>${verified.length
      ? `<div class="history-list">${verified.map((record) => `<div class="history-row"><div><b>${escapeHtml(record.description)}</b><small>Event date: ${escapeHtml(record.eventDate)}</small></div><small>Source dated ${escapeHtml(record.publishedDate)} · <a href="${escapeHtml(record.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a></small></div>`).join("")}</div>`
      : `<p class="history-empty">${NO_DATA}. No dated, source-linked public records are included; this does not mean no events occurred.</p>`}</article>`;
  }).join("")}</div>`;
}

function renderSafety(data) {
  const target = document.getElementById("hazard-list");
  if (!target) return;
  target.innerHTML = (data.generalSafety || []).map((item) => `<article class="hazard-card"><h2>${escapeHtml(item.hazard)}</h2><p>${escapeHtml(item.context)}</p><h3>General prevention</h3><ul>${item.prevention.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}</ul></article>`).join("");
}

function setupSearch(data) {
  const form = document.getElementById("mine-search");
  if (!form) return;
  const input = document.getElementById("search-input");
  const results = document.getElementById("search-results");
  const entries = [
    { title: "SECL · Hasdeo Area", href: "areas.html" },
    { title: "Hasdeo Area profile · mine facts pending", href: "mine.html" },
    { title: "General mine safety information", href: "safety.html" }
  ];
  const search = () => {
    const query = input.value.trim().toLowerCase();
    results.style.display = query ? "block" : "none";
    if (!query) return;
    const matches = entries.filter((entry) => entry.title.toLowerCase().includes(query));
    results.innerHTML = matches.length
      ? matches.map((entry) => `<a href="${entry.href}">${escapeHtml(entry.title)} →</a>`).join("")
      : "<p>Public data nahi mila — no matching verified public entry.</p>";
  };
  form.addEventListener("submit", (event) => { event.preventDefault(); search(); });
  input.addEventListener("input", search);
}

function setupFilters() {
  const company = document.getElementById("company-filter");
  const area = document.getElementById("area-filter");
  if (!company || !area) return;
  company.addEventListener("change", () => { area.value = company.value === "SECL" ? "hasdeo" : ""; });
  area.addEventListener("change", () => {
    if (area.value === "hasdeo") window.location.href = "mine.html";
  });
}

function setupMap(data) {
  const mapElement = document.getElementById("map");
  if (!mapElement) return;
  const coordinates = data?.hasdeoMineProfile?.coordinates;
  const coordinateSource = data?.hasdeoMineProfile?.coordinatesSource;
  if (
    !Array.isArray(coordinates)
    || coordinates.length !== 2
    || !coordinates.every(Number.isFinite)
    || coordinates[0] < -90 || coordinates[0] > 90
    || coordinates[1] < -180 || coordinates[1] > 180
    || !hasPublicCitation(coordinateSource)
  ) {
    mapElement.innerHTML = '<div class="map-unavailable"><span class="map-symbol">⌖</span><strong>Public data nahi mila</strong><small>No verified coordinates are available, so no mine location is marked.</small></div>';
    return;
  }
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
  stylesheet.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
  stylesheet.crossOrigin = "";
  document.head.appendChild(stylesheet);
  const script = document.createElement("script");
  script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
  script.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
  script.crossOrigin = "";
  script.onload = () => {
    const map = L.map(mapElement, { scrollWheelZoom: false }).setView(coordinates, 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    }).addTo(map);
    L.marker(coordinates).addTo(map);
  };
  script.onerror = () => {
    mapElement.innerHTML = '<div class="map-unavailable"><strong>Map could not be loaded</strong><small>Check your connection and reload.</small></div>';
  };
  document.head.appendChild(script);
}

function setupNavigation() {
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".site-nav");
  if (!toggle || !nav) return;
  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    nav.classList.toggle("open", !expanded);
  });
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function validateProposal(data) {
  const fields = new Set([
    "mineName", "location", "coordinates", "mineType", "miningMethod",
    "leaseArea", "contractor", "capacity", "production", "reportedGas",
    "accidents", "fatalities"
  ]);
  const numericFields = new Set(["leaseArea", "capacity", "production"]);
  const allowedKeys = new Set(["scope", "field", "value", "unit", "sourceUrl", "publishedDate"]);
  if (!data || !Array.isArray(data.records) || data.records.length < 1 || data.records.length > 30) {
    throw new Error("JSON must contain 1–30 records in a records array.");
  }
  return data.records.map((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new Error(`Record ${index + 1} must be a JSON object.`);
    }
    if (Object.keys(record).some((key) => !allowedKeys.has(key))) {
      throw new Error(`Record ${index + 1} contains an unsupported field.`);
    }
    if (record.scope !== "Hasdeo Area") {
      throw new Error(`Record ${index + 1} must use the current scope "Hasdeo Area".`);
    }
    if (!fields.has(record.field)) {
      throw new Error(`Record ${index + 1} uses an unsupported data field.`);
    }
    if (typeof record.value !== "string" || !record.value.trim() || record.value.length > 1000) {
      throw new Error(`Record ${index + 1} needs a non-empty text value (maximum 1,000 characters).`);
    }
    if (numericFields.has(record.field) && (typeof record.unit !== "string" || !record.unit.trim())) {
      throw new Error(`Record ${index + 1} needs a unit for ${record.field}.`);
    }
    if (record.unit !== null && typeof record.unit !== "string") {
      throw new Error(`Record ${index + 1} has an invalid unit.`);
    }
    if (typeof record.sourceUrl !== "string" || record.sourceUrl.length > 2048) {
      throw new Error(`Record ${index + 1} needs a valid public source URL.`);
    }
    let source;
    try { source = new URL(record.sourceUrl); } catch { throw new Error(`Record ${index + 1} has an invalid source URL.`); }
    if (source.protocol !== "https:" || !source.hostname.includes(".") || source.username || source.password) {
      throw new Error(`Record ${index + 1} source must be a public HTTPS URL.`);
    }
    if (typeof record.publishedDate !== "string" || !validDate(record.publishedDate)) {
      throw new Error(`Record ${index + 1} needs a valid publishedDate in YYYY-MM-DD format.`);
    }
    return {
      scope: record.scope,
      field: record.field,
      value: record.value.trim(),
      unit: record.unit?.trim() || null,
      sourceUrl: source.href,
      publishedDate: record.publishedDate
    };
  });
}

function setupContribution() {
  const input = document.getElementById("proposal-file");
  if (!input) return;
  const status = document.getElementById("upload-status");
  const preview = document.getElementById("proposal-preview");
  const actions = document.getElementById("proposal-actions");
  const template = {
    records: [{
      scope: "Hasdeo Area",
      field: "mineName",
      value: "",
      unit: null,
      sourceUrl: "",
      publishedDate: ""
    }]
  };
  let proposal = null;
  const download = (data, filename) => {
    const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  document.getElementById("download-template").addEventListener("click", () => download(template, "hasdeo-public-data-template.json"));
  document.getElementById("download-proposal").addEventListener("click", () => {
    if (proposal) download({ records: proposal }, "hasdeo-public-data-proposal.json");
  });
  input.addEventListener("change", async () => {
    proposal = null;
    preview.hidden = true;
    actions.hidden = true;
    status.className = "upload-status";
    const file = input.files?.[0];
    if (!file) {
      status.textContent = "No file selected.";
      return;
    }
    if (file.size > 100 * 1024) {
      status.textContent = "File exceeds the 100 KB limit.";
      status.classList.add("error");
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      proposal = validateProposal(parsed);
      preview.innerHTML = `<table><thead><tr><th>Field</th><th>Value</th><th>Source / date</th></tr></thead><tbody>${proposal.map((record) => `<tr><td>${escapeHtml(record.field)}</td><td>${escapeHtml(record.value)}${record.unit ? ` ${escapeHtml(record.unit)}` : ""}</td><td><a href="${escapeHtml(record.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(new URL(record.sourceUrl).hostname)} ↗</a><br>${escapeHtml(record.publishedDate)}</td></tr>`).join("")}</tbody></table>`;
      preview.hidden = false;
      actions.hidden = false;
      status.textContent = `${proposal.length} record${proposal.length === 1 ? "" : "s"} validated for human review.`;
      status.classList.add("success");
    } catch (error) {
      status.textContent = error instanceof SyntaxError ? "Invalid JSON. Download the template and try again." : error.message;
      status.classList.add("error");
    }
  });
}

async function init() {
  setupNavigation();
  setupFilters();
  setupContribution();
  try {
    const data = await loadData();
    renderDaily(data);
    renderAreas(data);
    renderMine(data);
    renderSafety(data);
    setupSearch(data);
    setupMap(data);
  } catch (error) {
    console.error(error);
    setupMap();
  }
}

init();
