const PAGES_URL = "https://ewing310.github.io/hjertestarter-optimering-placering/";
const fmt = new Intl.NumberFormat("da-DK");
const fmt1 = new Intl.NumberFormat("da-DK", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt2 = new Intl.NumberFormat("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tok = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const $ = (id) => document.getElementById(id);
const S = DATA.summary;
const CL = DATA.classes;
const classRow = (name) => S.by_og_land.find((r) => r.klasse === name);

/* ---------- Skilte ---------- */
const sign = (id) => `<svg class="sign" aria-hidden="true"><use href="#s-${id}"/></svg>`;

/* ---------- Model (samme formler som analysen) ---------- */
const MODEL = DATA.model;
const tAed = (d) => MODEL.tAlarm + (2 * MODEL.route * d) / MODEL.speed;
const surv = (t) => 1 / (1 + Math.exp(-(MODEL.valenzuela[0] - MODEL.valenzuela[1] * MODEL.tCpr - MODEL.valenzuela[2] * t)));
const tEms = (resp) => resp + MODEL.tEmsExtra;

/* ---------- Top: minutskala og plan ---------- */
const SCALE_MIN = 12;
const UP = S.effekt_opgraderinger, NEW = S.effekt_nye_efter_opgradering;
const NEW_ALL = NEW[DATA.proposals.length];
const upLives = UP.ekstra_overlevere_pr_aar_2036, newLives = NEW_ALL.ekstra_overlevere_pr_aar_2036;

function renderHeader() {
  const land = classRow(CL[2]), by = classRow(CL[0]);
  const minutes = Array.from({ length: SCALE_MIN }, (_, i) => i + 1);
  $("lede").innerHTML = `På landet går der typisk <b>${fmt.format(Math.round(land.median_tid_til_stoed_min))} minutter</b>, før et hjertestop får det første stød. I bykernerne går der ${fmt.format(Math.round(by.median_tid_til_stoed_min))}. Her er de steder, hvor en hjertestarter redder flest.`;
  $("steps").innerHTML = minutes.map((m, i) => `<span style="--s:${surv(m).toFixed(3)};--i:${i}">${Math.round(100 * surv(m))}</span>`).join("");
  $("steps").setAttribute("aria-label", `Overlevelsen falder fra ${Math.round(100 * surv(1))} af 100 ved stød efter 1 minut til ${Math.round(100 * surv(SCALE_MIN))} af 100 efter ${SCALE_MIN} minutter.`);
  $("ticks").innerHTML = minutes.map((m) => `<span>${m}</span>`).join("");
  $("reach").innerHTML = CL.map((c) => {
    const t = classRow(c).median_tid_til_stoed_min;
    return `<div style="--t:${t}"><span>${esc(c)}</span><b>${fmt1.format(t)} min</b></div>`;
  }).join("");
  $("plan").innerHTML = [
    ["up", `Opgradér ${fmt.format(UP.antal)} eksisterende`, `Hjertestartere med åbningstid eller uden adgang gøres tilgængelige hele døgnet. Det giver ${fmt1.format(upLives)} flere overlevere om året.`],
    ["new", `Opstil ${fmt.format(DATA.proposals.length)} nye i hullerne`, `De nye placeres dér, hvor opgraderingerne ikke rækker. Det giver yderligere ${fmt1.format(newLives)} overlevere om året.`],
    ["aed", `${fmt.format(Math.round(upLives + newLives))} flere overlever hvert år`, `Modellens skøn for 2036, når hele planen er gennemført. I dag forventer den ${fmt.format(Math.round(S.forventede_overlevere_pr_aar_i_dag))} overlevere om året efter hjertestop med stødbar rytme.`],
  ].map(([id, h, t]) => `<li>${sign(id)}<div><strong>${h}</strong><span>${t}</span></div></li>`).join("");
  $("act-up").textContent = fmt.format(UP.antal);
  const M = S.effekt_med_kvote["2000"].ekstra_overlevere_pr_aar_2036, F = S.effekt_uden_kvote["2000"].ekstra_overlevere_pr_aar_2036;
  $("quota-cost").textContent = `Uden det krav ville 2.000 nye hjertestartere redde ${fmt1.format(F - M)} flere om året, men langt flere af dem ville stå i byerne.`;
  $("m-aeds").textContent = fmt.format(S.hjertestartere_registreret);
  const E = DATA.emsFit.params;
  $("m-ems").textContent = `${fmt1.format(E.a)} min + ${fmt2.format(E.b)}`;
  $("m-rmse").textContent = `${fmt1.format(100 * DATA.emsFit.rmse_andel)} %-point i gennemsnit`;
  $("m-bases").textContent = fmt.format(DATA.bases.length);
  $("m-geo").textContent = fmt.format(DATA.bases.filter((b) => b.geo === "by").length);
}

/* ---------- Map ---------- */
const DK = [[54.53, 7.95], [57.78, 15.25]];
const map = L.map("map", { preferCanvas: true, minZoom: 6, maxZoom: 19, zoomSnap: 0.5, maxBounds: L.latLngBounds([[53.8, 6.5], [58.4, 16.2]]) }).fitBounds(DK);
map.attributionControl.setPrefix(false).addAttribution("© OpenStreetMap · GHSL · DST · Hjertestarterregistret");
map.createPane("ortho").style.zIndex = 250;
// Landfladen ligger under overlayPane (400), ellers dækker den farvelaget med tid til første stød
map.createPane("land").style.zIndex = 260;
const landRenderer = L.canvas({ pane: "land", padding: 0.3 });
const canvas = L.canvas({ padding: 0.3 });
const ortho = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
  pane: "ortho", maxZoom: 19, maxNativeZoom: 19, attribution: "Ortofoto © Esri, Maxar, Earthstar Geographics",
});
let orthoLoaded = false;
ortho.on("tileload", () => { if (!orthoLoaded) $("map-note").hidden = true; orthoLoaded = true; });
ortho.on("tileerror", () => {
  if (orthoLoaded) return;
  const note = $("map-note");
  note.innerHTML = `Ortofotoet kan ikke hentes i denne visning, fordi eksterne kortbilleder er blokeret. Åbn kortet på <a href="${PAGES_URL}" target="_blank" rel="noopener">GitHub Pages</a> for at se det.`;
  note.hidden = false;
});
let outlineLayer;
const popLayer = L.imageOverlay(DATA.raster.png, DATA.raster.bounds, { opacity: 0.8, interactive: false });
const timeLayer = L.imageOverlay(DATA.accessRaster.png, DATA.accessRaster.bounds, { className: "raster", opacity: 0.95, interactive: false }).addTo(map);
const aedLayer = L.layerGroup().addTo(map);
const emsLayer = L.layerGroup().addTo(map);
const siteLayer = L.layerGroup().addTo(map);
const siteMarkers = new Map();
const hoverRenderer = L.svg({ padding: 0.2 });
const hoverLayer = L.layerGroup().addTo(map);
const siteHoverLayer = L.layerGroup().addTo(map);

const metres = (la1, lo1, la2, lo2) => Math.hypot((lo2 - lo1) * Math.cos((la1 * Math.PI) / 180) * 111320, (la2 - la1) * 110540);

/* ---------- Rumligt opslag (grid-hash) ---------- */
const IX_DEG = 0.01, IX_LON = 0.018, IX_MIN_M = 1000;
function makeIndex(lat, lon, keep) {
  const cells = new Map();
  for (let i = 0; i < lat.length; i++) {
    if (keep && !keep(i)) continue;
    const key = Math.floor(lat[i] / IX_DEG) + ":" + Math.floor(lon[i] / IX_LON);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  return { cells, lat, lon };
}
function nearest(ix, la, lo, maxRing = 12) {
  const r0 = Math.floor(la / IX_DEG), c0 = Math.floor(lo / IX_LON);
  let best = -1, bd = Infinity;
  for (let ring = 0; ring <= maxRing; ring++) {
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
        const arr = ix.cells.get(r0 + dr + ":" + (c0 + dc));
        if (!arr) continue;
        for (const i of arr) {
          const d = metres(la, lo, ix.lat[i], ix.lon[i]);
          if (d < bd) { bd = d; best = i; }
        }
      }
    }
    if (best >= 0 && bd <= ring * IX_MIN_M) break;
  }
  return best < 0 ? null : { i: best, d: bd };
}
const aed247Ix = makeIndex(DATA.aeds.lat, DATA.aeds.lon, (i) => DATA.aeds.k[i] <= 1);
const cellIx = makeIndex(DATA.cells.lat, DATA.cells.lon);

/* ---------- Kommune under markøren ---------- */
const KOM = DATA.outlines.features.map((f) => {
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  polys.forEach((p) => p[0].forEach(([x, y]) => { b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; }));
  return { name: f.properties.kommune, polys, bbox: b, feature: f };
});
const KOM_STATS = new Map(DATA.kommuner.map((k) => [k.kommune, k]));
function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function kommuneAt(la, lo) {
  for (const k of KOM) {
    if (lo < k.bbox[0] || lo > k.bbox[2] || la < k.bbox[1] || la > k.bbox[3]) continue;
    if (k.polys.some((p) => inRing(lo, la, p[0]) && !p.slice(1).some((h) => inRing(lo, la, h)))) return k;
  }
  return null;
}

/* ---------- Info-kort der følger markøren ---------- */
const Inspector = L.Control.extend({
  onAdd() {
    const el = L.DomUtil.create("div", "inspector");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = `<div class="in-hint">Peg eller tryk på kortet for at se, hvor længe der går til første stød.</div>`;
    return el;
  },
});
const inspector = new Inspector({ position: "topright" }).addTo(map);
const Locate = L.Control.extend({
  onAdd() {
    const b = L.DomUtil.create("button", "locate");
    b.type = "button";
    b.textContent = "Vis min position";
    L.DomEvent.disableClickPropagation(b);
    b.addEventListener("click", locate);
    return b;
  },
});
new Locate({ position: "bottomleft" }).addTo(map);
let pinned = false; // en fundet position bliver stående, til brugeren selv bevæger markøren på kortet
function showNote(text) { $("map-note").textContent = text; $("map-note").hidden = !text; }
function locate() {
  const failed = "Din position kunne ikke hentes. Giv browseren adgang til placering, eller zoom ind på kortet.";
  if (!navigator.geolocation) { showNote(failed); return; }
  showNote("Finder din position …");
  navigator.geolocation.getCurrentPosition((p) => {
    showNote("");
    lastLatLng = L.latLng(p.coords.latitude, p.coords.longitude);
    if (!map.options.maxBounds.contains(lastLatLng)) { showNote("Din position ligger uden for Danmark."); return; }
    pinned = true;
    map.setView(lastLatLng, 15);
    inspect(lastLatLng);
  }, () => showNote(failed), { enableHighAccuracy: true, timeout: 10000 });
}
let hoverFrame = 0, lastLatLng = null;

const minuteStrip = (t) => `<div class="in-min" style="--c:${rampColor(t)}">${Array.from({ length: SCALE_MIN }, (_, i) => `<i style="--f:${Math.round(100 * Math.max(0, Math.min(1, t - i)))}%"></i>`).join("")}</div>`;
function inspect(latlng) {
  const la = latlng.lat, lo = latlng.lng;
  const aed = nearest(aed247Ix, la, lo);
  const cell = nearest(cellIx, la, lo, 12);
  const C = DATA.cells;
  const inCell = cell && cell.d <= 177;
  const near = cell && cell.d <= 5000;
  const kom = kommuneAt(la, lo);
  if (!kom && !near) {
    inspector.getContainer().innerHTML = '<div class="in-hint">Peg eller tryk på land for at se, hvor længe der går til første stød.</div>';
    hoverLayer.clearLayers();
    return;
  }
  const k = near ? C.k[cell.i] : 2;
  const d = aed ? aed.d : Infinity;
  const resp = near ? C.e[cell.i] : null;
  const base = near ? DATA.bases[C.b[cell.i]] : null;
  const tA = tAed(d), tE = near ? tEms(resp) : Infinity, t = Math.min(tA, tE);
  const ks = kom ? KOM_STATS.get(kom.name) : null;
  inspector.getContainer().innerHTML = `
    <div class="in-place">${kom ? esc(kom.name) : "Ved kysten"}</div>
    <div class="in-sub in-base">${esc(CL[k])}${base ? ` · ambulance fra ${esc(base.n)}` : ""}</div>
    <div class="in-time"><b class="num">${Number.isFinite(t) ? fmt1.format(t) + " min" : "–"}</b><span class="in-sub">til første stød</span></div>
    ${Number.isFinite(t) ? minuteStrip(t) : ""}
    <div class="in-sub">${tA < tE ? "Hjertestarteren er hurtigst" : "Ambulancen er hurtigst, hjertestarteren er for langt væk"}</div>
    <dl>
      <dt>Nærmeste døgntilg. hjertestarter</dt><dd>${aed ? fmt.format(Math.round(d)) + " m" : "–"}</dd>
      <dt>Hente og vende tilbage</dt><dd>${aed ? fmt1.format(tA) + " min" : "–"}</dd>
      <dt>Ambulancens responstid</dt><dd>${near ? fmt1.format(resp) + " min" : "–"}</dd>
      <dt>Overlevelse ved stødbar rytme</dt><dd>${Number.isFinite(t) ? fmt.format(Math.round(100 * surv(t))) + " %" : "–"}</dd>
      <dt>Beboere i 250 m-felt</dt><dd>${inCell ? fmt.format(C.pop[cell.i]) + (C.pop60[cell.i] ? ` (${fmt.format(C.pop60[cell.i])} 60+)` : "") : "under 10"}</dd>
      ${ks ? `<dt>Kommunens median</dt><dd>${fmt1.format(ks.median_tid_til_stoed_min)} min</dd>` : ""}
    </dl>`;
  hoverLayer.clearLayers();
  const ink = tok("--ink");
  if (pinned) L.circleMarker(latlng, { renderer: hoverRenderer, radius: 7, color: "#fff", weight: 3, fillColor: ink, fillOpacity: 1, interactive: false }).addTo(hoverLayer);
  if (base && $("lyr-ems").checked && map.getBounds().pad(0.5).contains([base.lat, base.lon])) {
    L.polyline([[la, lo], [base.lat, base.lon]], { renderer: hoverRenderer, color: tok("--ink"), weight: 1.5, dashArray: "2 6", opacity: 0.9, interactive: false }).addTo(hoverLayer);
  }
  if (aed && d < 6000) {
    const A = DATA.aeds;
    L.polyline([[la, lo], [A.lat[aed.i], A.lon[aed.i]]], { renderer: hoverRenderer, color: tok("--aed"), weight: 2, dashArray: "5 5", interactive: false }).addTo(hoverLayer);
    L.circleMarker([A.lat[aed.i], A.lon[aed.i]], { renderer: hoverRenderer, radius: 7, color: tok("--aed"), weight: 2, fill: false, interactive: false }).addTo(hoverLayer);
  }
  if (inCell && map.getZoom() >= 11) {
    const cla = C.lat[cell.i], clo = C.lon[cell.i];
    const dLat = 125 / 110540, dLon = 125 / (111320 * Math.cos((cla * Math.PI) / 180));
    L.rectangle([[cla - dLat, clo - dLon], [cla + dLat, clo + dLon]], { renderer: hoverRenderer, color: ink, weight: 1.5, fill: false, interactive: false }).addTo(hoverLayer);
  }
  if (kom) {
    L.geoJSON(kom.feature, { renderer: hoverRenderer, interactive: false, style: { color: ink, weight: 2, opacity: 0.85, fill: false } }).addTo(hoverLayer);
  }
}
map.on("mousemove", (e) => {
  if (pinned && e.originalEvent.movementX === 0 && e.originalEvent.movementY === 0) return;
  pinned = false;
  lastLatLng = e.latlng;
  if (hoverFrame) return;
  hoverFrame = requestAnimationFrame(() => { hoverFrame = 0; inspect(lastLatLng); });
});
map.on("click", (e) => inspect(e.latlng));
map.getContainer().addEventListener("mouseleave", () => { hoverLayer.clearLayers(); });

function buildBase() {
  if (outlineLayer) outlineLayer.remove();
  const photo = $("lyr-ortho").checked;
  if (!$("lyr-kom").checked && photo) return;
  outlineLayer = L.geoJSON(DATA.outlines, {
    pane: "land", renderer: landRenderer,
    interactive: false,
    style: () => ({
      color: photo ? "#ffffff" : tok("--ink-3"), weight: photo ? 1 : 0.7, opacity: $("lyr-kom").checked ? (photo ? 0.8 : 0.55) : 0,
      fillColor: tok("--land"), fillOpacity: photo ? 0 : 1,
    }),
  }).addTo(map);
}

const AED_CAT = ["Døgnåben", "Aflåst skab, kode via 112", "Åbningstid", "Utilgængelig"];
const AED_NOTE = [
  `Kan hentes hele døgnet. Beboere 100 m væk får stød efter ca. ${fmt1.format(tAed(100))} min.`,
  "Kan hentes hele døgnet; 112 oplyser koden til skabet.",
  "Kun tilgængelig i åbningstiden og tæller derfor ikke med.",
  "Registreret, men står som utilgængelig.",
];
const aedTip = (k) => `<span class="tt-h">${AED_CAT[k]}</span><span class="tt-s">${AED_NOTE[k]}</span>`;
const inView = (lat, lon, b) => lat > b.getSouth() && lat < b.getNorth() && lon > b.getWest() && lon < b.getEast();

function drawAeds() {
  aedLayer.clearLayers();
  if (!$("lyr-aed").checked || map.getZoom() < 11.5) return;
  const b = map.getBounds().pad(0.2), A = DATA.aeds, z = map.getZoom();
  const colors = [tok("--aed"), tok("--aed"), tok("--upgrade"), tok("--ink-3")];
  for (let i = 0; i < A.lat.length; i++) {
    if (!inView(A.lat[i], A.lon[i], b)) continue;
    const k = A.k[i];
    if (z >= 14.5 && k <= 1) {
      L.circle([A.lat[i], A.lon[i]], { renderer: canvas, radius: 100, stroke: false, fillColor: tok("--aed"), fillOpacity: 0.12, interactive: false }).addTo(aedLayer);
    }
    L.circleMarker([A.lat[i], A.lon[i]], {
      renderer: canvas, radius: z >= 14 ? 5 : 3.5, weight: k === 1 ? 2 : 1, color: k === 1 ? colors[k] : tok("--surface"),
      fillColor: colors[k], fillOpacity: k === 1 ? 0 : 1,
    }).bindTooltip(aedTip(k), { direction: "top", offset: [0, -4], className: "tt" }).addTo(aedLayer);
  }
}

const BASE_GEO = { adresse: "", vej: "Placeret på vejen; husnummeret findes ikke i OpenStreetMap.", by: "Kun byen er offentliggjort; vist i bymidten." };
function drawBases() {
  emsLayer.clearLayers();
  if (!$("lyr-ems").checked) return;
  const size = map.getZoom() >= 10 ? 18 : 12;
  DATA.bases.forEach((b) => {
    const icon = L.divIcon({ className: "mk", html: `<span class="mk-in"><svg><use href="#s-ems"/></svg></span>`, iconSize: [size, size] });
    const note = BASE_GEO[b.geo] ? `<span class="tt-s">${BASE_GEO[b.geo]}</span>` : "";
    L.marker([b.lat, b.lon], { icon, keyboard: false, zIndexOffset: -1000 })
      .bindTooltip(`<span class="tt-h">Ambulancebase · ${esc(b.n)}</span><span class="tt-s">${esc(b.op)} · ${esc(b.type)} · Region ${esc(b.reg)}</span>${note}`, { direction: "top", offset: [0, -size / 2 - 2], className: "tt" })
      .addTo(emsLayer);
  });
}

function rampColor(t) {
  const u = Math.max(0, Math.min(1, (t - DATA.accessRaster.tmin) / (DATA.accessRaster.tmax - DATA.accessRaster.tmin)));
  const stops = [[0, [251, 213, 197]], [0.5, [232, 102, 74]], [1, [143, 29, 13]]];
  const [a, b] = u <= 0.5 ? [stops[0], stops[1]] : [stops[1], stops[2]];
  const f = (u - a[0]) / (b[0] - a[0]);
  return `rgb(${a[1].map((v, i) => Math.round(v + f * (b[1][i] - v))).join(",")})`;
}

/* ---------- Faner og liste ---------- */
const lives10 = (d) => [fmt2.format(d.g36 * 10), "liv på 10 år"];
const TABS = {
  up: {
    rows: () => DATA.conversions, mark: "dot-up", cls: "mk-up", size: 24,
    desc: "Findes allerede, men kan ikke hentes hele døgnet. Kontakt ejeren om et udendørs skab eller en opdateret registrering. By, mindre by og land er flettet efter deres andel af hjertestoppene.",
    title: (d) => d.adg === "åbningstid" ? "Har kun åbningstid" : "Står som utilgængelig",
    sub: (d) => `${d.kom} · ${fmt.format(d.pop)} beboere hurtigere`, metric: lives10,
  },
  new: {
    rows: () => DATA.proposals, mark: "dot-new", cls: "mk-new", size: 21,
    desc: "Nye døgnåbne hjertestartere, valgt ud fra de huller, opgraderingerne efterlader. By, mindre by og land er flettet efter deres andel af hjertestoppene.",
    title: (d) => d.type === "Bolig" ? (d.kl === CL[2] ? "Centralt i bebyggelsen" : "Boligområde") : d.host,
    sub: (d) => `${d.kom} · ${fmt.format(d.pop)} beboere hurtigere`, metric: lives10,
  },
  pub: {
    rows: () => PUBLIC, mark: "pub", cls: "mk-pub", size: 18,
    desc: "Stationer, centre, skoler og idrætsanlæg uden registreret hjertestarter inden for 100 m. Punktet er bygningens midte, så tjek stedet, hvis afstanden er under 150 m.",
    title: (d) => d.name, sub: (d) => `${d.cat} · ${d.by || d.kom}`,
    metric: (d) => [fmt.format(d.d) + " m", "til nærmeste"],
  },
};
const PUBLIC = DATA.public.map((d, i) => ({ ...d, r: i + 1 }));
let active = "up";

function popupHtml(tab, d) {
  const gm = `https://www.google.com/maps?q=${d.lat},${d.lon}`;
  if (tab === "pub") {
    return `<div class="pop"><h4>${esc(d.name)}</h4><div>${esc(d.cat)} · ${esc(d.kom)} · ${esc(d.kl)}</div><dl>
      <dt>Nærmeste hjertestarter</dt><dd>${fmt.format(d.d)} m</dd><dt>Beboere inden for 500 m</dt><dd>${fmt.format(d.pop)}</dd></dl>
      <a href="${gm}" target="_blank" rel="noopener">Åbn i Google Maps</a></div>`;
  }
  const head = tab === "new" ? `Ny hjertestarter nr. ${d.r}` : `Opgradering nr. ${d.r}`;
  const host = tab === "up" ? `Eksisterende hjertestarter, ${d.adg === "åbningstid" ? "har åbningstid" : "står som utilgængelig"}`
    : d.type === "Bolig" ? "Boligområde: udendørs skab, opgang eller fælleshus" : `${esc(d.host)} (${esc(d.type)})`;
  const rec = tab === "up" ? "Gør hjertestarteren døgntilgængelig (udendørs skab eller kode via 112) eller genaktivér registreringen."
    : "Opstil en døgnåben hjertestarter i udendørs skab, og registrér den.";
  return `<div class="pop"><h4>${head}</h4><div>${esc(d.kom)} · ${esc(d.kl)}<br>${host}${d.addr ? "<br>" + esc(d.addr) : ""}</div><dl>
    <dt>Beboere med kortere tid</dt><dd>${fmt.format(d.pop)}</dd>
    ${d.pop60 !== undefined ? `<dt>Heraf 60+</dt><dd>${fmt.format(d.pop60)}</dd>` : ""}
    ${d.n100 !== undefined ? `<dt>Nye inden for 100 m</dt><dd>${fmt.format(d.n100)}</dd>` : ""}
    <dt>Tid til stød i dag (gns.)</dt><dd>${fmt1.format(d.tb)} min</dd>
    <dt>Ambulancens responstid her</dt><dd>${fmt1.format(d.te)} min</dd>
    <dt>Ekstra overlevere på 10 år</dt><dd>${fmt2.format(d.g36 * 10)}</dd></dl>
    <div class="rec">${rec}</div><p><a href="${gm}" target="_blank" rel="noopener">Åbn i Google Maps</a></p></div>`;
}

function filteredRows() {
  const kom = $("sel-kom").value, kl = $("sel-kl").value;
  return TABS[active].rows().filter((d) => (!kom || d.kom === kom) && (!kl || d.kl === kl));
}

function siteTip(d) {
  if (active === "pub") {
    return `<span class="tt-h">${esc(d.name)}</span><span class="tt-s">${esc(d.cat)} · ${esc(d.kom)}</span>Nærmeste hjertestarter <b>${fmt.format(d.d)} m</b> · <b>${fmt.format(d.pop)}</b> beboere ≤500 m`;
  }
  const head = active === "new" ? `Opstil ny, nr. ${d.r}` : `Opgradér, nr. ${d.r}`;
  const place = active === "new" ? (d.type === "Bolig" ? "udendørs skab" : esc(d.host)) : (d.adg === "åbningstid" ? "har i dag åbningstid" : "står som utilgængelig");
  return `<span class="tt-h">${head}</span><span class="tt-s">${esc(d.kl)} · ${esc(d.kom)} · ${place}</span>` +
    `<b>${fmt.format(d.pop)}</b> beboere får kortere tid (i dag ${fmt1.format(d.tb)} min)<br>` +
    `Ambulance ca. ${fmt1.format(d.te)} min · hjertestarteren er hurtigst inden for <b>${fmt.format(d.rr)} m</b><br><b>${fmt2.format(d.g36 * 10)}</b> liv på 10 år`;
}

let hovered = null;
function highlight(r, on) {
  const m = siteMarkers.get(r);
  const li = $("list").querySelector(`li[data-r="${r}"]`);
  li?.classList.toggle("hl", on);
  if (!m) return;
  m.getElement()?.classList.toggle("hl", on);
  m.setZIndexOffset(on ? 100000 : 2000 - r);
  siteHoverLayer.clearLayers();
  if (!on || active === "pub") return;
  const d = m.options.row;
  const color = tok(active === "up" ? "--upgrade" : "--new");
  L.circle([d.lat, d.lon], { renderer: hoverRenderer, radius: d.rr, color, weight: 1.5, dashArray: "4 4", fillColor: color, fillOpacity: 0.08, interactive: false }).addTo(siteHoverLayer);
  L.circle([d.lat, d.lon], { renderer: hoverRenderer, radius: 100, color, weight: 1, fill: false, opacity: 0.6, interactive: false }).addTo(siteHoverLayer);
}
function setHovered(r) {
  if (hovered === r) return;
  if (hovered !== null) highlight(hovered, false);
  hovered = r;
  if (r !== null) highlight(r, true);
}

function drawSites() {
  siteLayer.clearLayers();
  siteMarkers.clear();
  hovered = null;
  siteHoverLayer.clearLayers();
  const t = TABS[active], size = Math.round(t.size * (map.getZoom() < 9 ? 0.55 : 1)), n = +$("sel-n").value, showNum = map.getZoom() >= 12 && active !== "pub";
  filteredRows().slice(0, n).forEach((d) => {
    const label = showNum && d.r < 1000 ? `<span>${d.r}</span>` : "";
    const icon = L.divIcon({ className: "mk", html: `<span class="mk-in ${t.cls}"><svg><use href="#s-${t.mark}"/></svg>${label}</span>`, iconSize: [size, size] });
    const m = L.marker([d.lat, d.lon], { icon, keyboard: false, zIndexOffset: 2000 - d.r, row: d })
      .bindPopup(popupHtml(active, d), { maxWidth: 310 })
      .bindTooltip(siteTip(d), { direction: "top", offset: [0, -size / 2 - 2], className: "tt", opacity: 1 });
    m.on("mouseover", () => setHovered(d.r));
    m.on("mouseout", () => setHovered(null));
    m.addTo(siteLayer);
    siteMarkers.set(d.r, m);
  });
}

function renderList() {
  const t = TABS[active];
  $("tab-desc").textContent = t.desc;
  const rows = filteredRows().slice(0, 300);
  $("list").innerHTML = rows.length ? rows.map((d) => {
    const [v, u] = t.metric(d);
    return `<li data-r="${d.r}"><button type="button" data-r="${d.r}"><span class="rank">${d.r}</span><span style="min-width:0"><span class="item-t">${esc(t.title(d))}</span><span class="item-s">${esc(t.sub(d))}</span></span><span class="item-m">${v}<small>${u}</small></span></button></li>`;
  }).join("") : `<li class="empty">Planen har ingen forslag af denne type her. Vælg en anden fane, eller vis hele landet.</li>`;
}

$("list").addEventListener("pointerover", (e) => {
  const li = e.target.closest("li[data-r]");
  setHovered(li ? +li.dataset.r : null);
});
$("list").addEventListener("pointerleave", () => setHovered(null));
$("list").addEventListener("focusin", (e) => {
  const li = e.target.closest("li[data-r]");
  if (li) setHovered(+li.dataset.r);
});

$("list").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-r]");
  if (!btn) return;
  const r = +btn.dataset.r;
  const rows = filteredRows();
  const d = rows.find((x) => x.r === r);
  if (!d) return;
  if (rows.indexOf(d) >= +$("sel-n").value) { $("sel-n").value = "2000"; drawSites(); }
  map.flyTo([d.lat, d.lon], 16, { duration: 0.8 });
  map.once("moveend", () => siteMarkers.get(r)?.openPopup());
  $("map").scrollIntoView({ behavior: "smooth", block: "center" });
});

/* ---------- Kommunens plan: opsummering, regneark og delbart link ---------- */
const sum = (rows, key) => rows.reduce((a, d) => a + d[key], 0);
const inArea = (d) => (!$("sel-kom").value || d.kom === $("sel-kom").value) && (!$("sel-kl").value || d.kl === $("sel-kl").value);
const planRows = () => ({ up: DATA.conversions.filter(inArea), neu: DATA.proposals.filter(inArea) });
function renderPlan() {
  const { up, neu } = planRows();
  const lives = 10 * (sum(up, "g36") + sum(neu, "g36"));
  $("kplan").innerHTML = `<b>${lives >= 100 ? fmt.format(Math.round(lives)) : fmt1.format(lives)} flere overlever på 10 år</b><span>${fmt.format(up.length)} opgraderinger og ${fmt.format(neu.length)} nye</span>`;
  $("csv").disabled = !(up.length + neu.length);
}
function downloadPlan() {
  const { up, neu } = planRows();
  const dec = (v, n) => v.toFixed(n).replace(".", ",");
  const row = (type, sted, adr, d) => [type, d.r, d.kom, d.kl, sted, adr, dec(d.g36 * 10, 2), d.pop, dec(d.tb, 1), dec(d.te, 1), `https://www.google.com/maps?q=${d.lat},${d.lon}`];
  const rows = [
    ["Tiltag", "Prioritet", "Kommune", "Område", "Sted", "Adresse", "Ekstra overlevere på 10 år", "Beboere med kortere tid", "Minutter til stød i dag", "Ambulancens responstid (min)", "Kort"],
    ...up.map((d) => row("Opgradér", `${TABS.up.title(d)} (id ${d.id})`, "", d)),
    ...neu.map((d) => row("Opstil ny", TABS.new.title(d), d.addr, d)),
  ];
  // Celler der begynder med =, +, - eller @ kan ellers blive kørt som formler i Excel
  const cell = (v) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `hjertestarterplan-${($("sel-kom").value || "hele-landet").toLowerCase()}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("csv").addEventListener("click", downloadPlan);
function writeHash() {
  const p = new URLSearchParams();
  if ($("sel-kom").value) p.set("kommune", $("sel-kom").value);
  if (active !== "up") p.set("vis", active);
  try { history.replaceState(null, "", p.size ? "#" + p : location.pathname + location.search); } catch (e) { console.warn("Linket kunne ikke opdateres", e); }
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1)), kom = p.get("kommune");
  if (kom && KOM_STATS.has(kom)) { $("sel-kom").value = kom; zoomToKommune(kom); }
  return Object.hasOwn(TABS, p.get("vis") ?? "") ? p.get("vis") : "up";
}

function setTab(name) {
  active = name;
  document.querySelectorAll(".tab").forEach((b) => b.setAttribute("aria-selected", String(b.id === "tab-" + name)));
  writeHash();
  renderPlan();
  renderList();
  drawSites();
}
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => setTab(b.id.slice(4))));

function zoomToKommune(kom) {
  if (!kom) { map.fitBounds(DK); return; }
  const f = DATA.outlines.features.find((x) => x.properties.kommune === kom);
  if (f) map.fitBounds(L.geoJSON(f).getBounds(), { padding: [20, 20] });
}
$("sel-kom").addEventListener("change", () => { writeHash(); renderPlan(); renderList(); drawSites(); zoomToKommune($("sel-kom").value); });
$("sel-kl").addEventListener("change", () => { renderPlan(); renderList(); drawSites(); });
$("sel-n").addEventListener("change", drawSites);
$("lyr-pop").addEventListener("change", (e) => (e.target.checked ? popLayer.addTo(map) : popLayer.remove()));
$("lyr-time").addEventListener("change", (e) => (e.target.checked ? timeLayer.addTo(map) : timeLayer.remove()));
$("lyr-kom").addEventListener("change", buildBase);
$("lyr-aed").addEventListener("change", drawAeds);
$("lyr-ems").addEventListener("change", () => { drawBases(); if (lastLatLng) inspect(lastLatLng); });
$("lyr-ortho").addEventListener("change", (e) => {
  if (e.target.checked) { ortho.addTo(map); } else { ortho.remove(); $("map-note").hidden = true; }
  buildBase();
});
let lastZoomBand = null, lastEmsBand = null;
map.on("moveend", () => {
  drawAeds();
  const zoom = map.getZoom(), band = (zoom >= 9) + (zoom >= 12);
  map.getContainer().classList.toggle("close", zoom >= 11);
  if (band !== lastZoomBand) { lastZoomBand = band; drawSites(); }
  const emsBand = map.getZoom() >= 10;
  if (emsBand !== lastEmsBand) { lastEmsBand = emsBand; drawBases(); }
});

/* ---------- By og land ---------- */
function renderFairness() {
  const share = CL.map((c) => classRow(c).andel_af_hjertestop_pct);
  const fair = NEW["500"].fordeling, old = S.gammel_metode_fordeling["500"] || {};
  const rows = [
    ["Her sker hjertestoppene i 2036", share],
    ["De første 500 nye placeringer", CL.map((c) => (100 * fair[c]) / 500)],
    ["Hvis man kun talte beboere inden for 100 m", CL.map((c) => (100 * (old[c] || 0)) / 500)],
  ];
  $("mix").innerHTML = `<div class="key">${CL.map((c, i) => `<span><i style="background:var(--cls${i})"></i>${esc(c)}</span>`).join("")}</div>` +
    rows.map(([label, vals]) => `<div class="mix-row"><span>${label}</span><div class="mix-bar" role="img" aria-label="${label}: ${CL.map((c, i) => `${c} ${fmt.format(Math.round(vals[i]))} %`).join(", ")}">${
      vals.map((v, i) => v > 0 ? `<i style="width:${v}%;background:var(--cls${i})" title="${CL[i]}: ${fmt1.format(v)} %"></i>` : "").join("")
    }</div><div class="mix-vals">${vals.map((v, i) => `<span>${esc(CL[i])} ${fmt.format(Math.round(v))} %</span>`).join("")}</div></div>`).join("");
  const metrics = [
    ["Indbyggere", (r) => fmt.format(Math.round(r.befolkning / 1000)) + " t."],
    ["Andel af hjertestop 2036", (r) => fmt1.format(r.andel_af_hjertestop_pct) + " %"],
    ["Median afstand til døgntilg. hjertestarter", (r) => fmt.format(Math.round(r.median_afstand_m)) + " m"],
    ["Bor ≤100 m fra en", (r) => fmt1.format(r.daekning_100m_pct) + " %"],
    ["Bor ≤500 m fra en", (r) => fmt1.format(r.daekning_500m_pct) + " %"],
    ["Median responstid, ambulance", (r) => fmt1.format(r.median_ambulance_responstid_min) + " min"],
    ["Median tid til første stød", (r) => fmt1.format(r.median_tid_til_stoed_min) + " min"],
    ["Overlevelse ved stødbar rytme", (r) => fmt1.format(r.overlevelse_stoedbar_pct) + " %"],
  ];
  $("class-table").innerHTML = `<thead><tr><th></th>${CL.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${
    metrics.map(([label, f]) => `<tr><td>${label}</td>${CL.map((c, i) => `<td>${f(classRow(c), i)}</td>`).join("")}</tr>`).join("")
  }</tbody>`;
}

/* ---------- Effect curve ---------- */
function renderCurve() {
  const host = $("curve");
  const W = 640, H = 280, m = { l: 46, r: 16, t: 14, b: 34 };
  const y1 = DATA.curve.map((v) => v + upLives), y2 = DATA.curveNewOnly, n = y1.length;
  const ymax = Math.ceil(Math.max(...y1, ...y2) / 5) * 5;
  const sx = (i) => m.l + (i / n) * (W - m.l - m.r), sy = (v) => H - m.b - (v / ymax) * (H - m.t - m.b);
  const path = (arr, start) => "M" + sx(0) + "," + sy(start) + arr.map((v, i) => `L${sx(i + 1).toFixed(1)},${sy(v).toFixed(1)}`).join("");
  const yt = []; for (let v = 0; v <= ymax; v += 5) yt.push(v);
  const xt = [0, 250, 500, 1000, 1500, 2000];
  const marks = [500, 1000, 2000];
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Kumulerede ekstra overlevere pr. år som funktion af antal nye hjertestartere">
    ${yt.map((v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(v)}" y2="${sy(v)}" stroke="var(--rule)" stroke-width="1"/><text x="${m.l - 8}" y="${sy(v) + 4}" text-anchor="end">${v}</text>`).join("")}
    ${xt.map((v) => `<text x="${sx(v)}" y="${H - m.b + 18}" text-anchor="middle">${fmt.format(v)}</text>`).join("")}
    <text x="${W - m.r}" y="${H - 2}" text-anchor="end">antal nye hjertestartere</text>
    <path d="${path(y2, 0)}" fill="none" stroke="var(--ink-3)" stroke-width="2" stroke-dasharray="5 4"/>
    <path d="${path(y1, upLives)}" fill="none" stroke="var(--new)" stroke-width="3"/>
    ${marks.map((k) => `<circle cx="${sx(k)}" cy="${sy(y1[k - 1])}" r="4.5" fill="var(--new)" stroke="var(--surface)" stroke-width="2"/><text class="lbl" x="${sx(k) - 6}" y="${sy(y1[k - 1]) - 10}" text-anchor="end">+${fmt1.format(y1[k - 1])}</text>`).join("")}
    <line id="cx" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink-3)" stroke-width="1" visibility="hidden"/>
    <rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent" id="hit"/>
  </svg><div class="tip" id="tip" hidden></div>`;
  const svg = host.querySelector("svg"), tip = $("tip"), cx = svg.querySelector("#cx");
  svg.querySelector("#hit").addEventListener("pointermove", (e) => {
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    const i = Math.max(1, Math.min(n, Math.round(((p.x - m.l) / (W - m.l - m.r)) * n)));
    cx.setAttribute("x1", sx(i)); cx.setAttribute("x2", sx(i)); cx.setAttribute("visibility", "visible");
    tip.hidden = false;
    tip.innerHTML = `<div><b>${fmt.format(i)}</b> nye hjertestartere</div><div><b>${fmt1.format(y1[i - 1])}</b> flere overlevere/år med opgraderinger</div><div><b>${fmt1.format(y2[i - 1])}</b> uden opgraderinger</div><div><b>${fmt.format(DATA.curvePop[i - 1])}</b> beboere får kortere tid af de nye</div>`;
    const box = host.getBoundingClientRect();
    tip.style.left = Math.max(0, Math.min(e.clientX - box.left + 14, box.width - tip.offsetWidth - 4)) + "px";
    tip.style.top = Math.max(0, e.clientY - box.top - 80) + "px";
  });
  svg.querySelector("#hit").addEventListener("pointerleave", () => { tip.hidden = true; cx.setAttribute("visibility", "hidden"); });
}

function renderMilestones() {
  const M = NEW;
  $("milestones").innerHTML = `<thead><tr><th>Nye</th>${CL.map((c) => `<th>${esc(c)}</th>`).join("")}<th>Overlevere/år</th></tr></thead><tbody>${
    Object.entries(M).map(([n, v]) => `<tr><td>${fmt.format(+n)}</td>${CL.map((c) => `<td>${fmt.format(v.fordeling[c])}</td>`).join("")}<td>+${fmt1.format(upLives + v.ekstra_overlevere_pr_aar_2036)}</td></tr>`).join("")
  }</tbody>`;
}

/* ---------- Municipality table ---------- */
const planLives = new Map();
[...DATA.conversions, ...DATA.proposals].forEach((d) => planLives.set(d.kom, (planLives.get(d.kom) ?? 0) + 10 * d.g36));
const KROWS = DATA.kommuner.map((k) => ({ ...k, plan: planLives.get(k.kommune) ?? 0 }));
const ARROW = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1 2.5h8L5 8.5z" fill="currentColor"/></svg>';
const KCOLS = [
  ["kommune", "Kommune", (k) => esc(k.kommune)],
  ["befolkning", "Indbyggere", (k) => fmt.format(Math.round(k.befolkning))],
  ["andel_land_pct", "Andel på landet", (k) => fmt.format(Math.round(k.andel_land_pct)) + " %"],
  ["median_tid_til_stoed_min", "Median tid til stød", (k) => `<span class="${k.median_tid_til_stoed_min >= 10 ? "slow" : ""}">${fmt1.format(k.median_tid_til_stoed_min)} min</span>`],
  ["plan", "Planen redder på 10 år", (k) => fmt1.format(k.plan)],
  ["median_ambulance_responstid_min", "Ambulance (median)", (k) => fmt1.format(k.median_ambulance_responstid_min) + " min"],
  ["daekning_100m_pct", "≤100 m", (k) => fmt1.format(k.daekning_100m_pct) + " %"],
  ["daekning_500m_pct", "≤500 m", (k) => `<span class="bar"><span><i style="width:${k.daekning_500m_pct}%"></i></span>${fmt.format(Math.round(k.daekning_500m_pct))} %</span>`],
  ["døgntilgængelige", "Døgntilg. hjertestartere", (k) => fmt.format(k["døgntilgængelige"])],
  ["vaekst_60plus", "Vækst 60+ til 2036", (k) => `${k.vaekst_60plus >= 1 ? "+" : ""}${fmt1.format((k.vaekst_60plus - 1) * 100)} %`],
];
let ksort = { key: "median_tid_til_stoed_min", dir: -1 };
function renderKommuner() {
  const rows = [...KROWS].sort((a, b) => {
    const x = a[ksort.key], y = b[ksort.key];
    return (typeof x === "string" ? x.localeCompare(y, "da") : x - y) * ksort.dir;
  });
  $("kom-table").innerHTML = `<thead><tr>${KCOLS.map(([k, label]) => `<th scope="col" aria-sort="${ksort.key === k ? (ksort.dir < 0 ? "descending" : "ascending") : "none"}"><button type="button" data-k="${k}">${label}${ksort.key === k ? ARROW : ""}</button></th>`).join("")}</tr></thead>
  <tbody>${rows.map((k) => `<tr>${KCOLS.map(([, , f], i) => i === 0 ? `<td><a href="#desk-h" data-kom="${esc(k.kommune)}">${f(k)}</a></td>` : `<td>${f(k)}</td>`).join("")}</tr>`).join("")}</tbody>`;
}
$("kom-table").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-k]");
  if (b) { const k = b.dataset.k; ksort = { key: k, dir: ksort.key === k ? -ksort.dir : (k === "kommune" ? 1 : -1) }; renderKommuner(); return; }
  const a = e.target.closest("a[data-kom]");
  if (a) { e.preventDefault(); $("sel-kom").value = a.dataset.kom; $("sel-kom").dispatchEvent(new Event("change")); $("desk-h").scrollIntoView({ behavior: "smooth" }); }
});

/* ---------- Boot ---------- */
function boot() {
  renderHeader();
  [...DATA.kommuner].map((k) => k.kommune).sort((a, b) => a.localeCompare(b, "da")).forEach((k) => {
    const o = document.createElement("option"); o.value = k; o.textContent = k; $("sel-kom").appendChild(o);
  });
  CL.forEach((c) => { const o = document.createElement("option"); o.value = c; o.textContent = c; $("sel-kl").appendChild(o); });
  buildBase();
  setTab(readHash());
  renderFairness();
  renderCurve();
  renderMilestones();
  renderKommuner();
  drawAeds();
  drawBases();
}
boot();
const retheme = () => { buildBase(); drawAeds(); if (lastLatLng) inspect(lastLatLng); };
window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", retheme);
new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
