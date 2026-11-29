// ===== UI LOGIC (beginner-friendly) =====
const $ = id => document.getElementById(id);
const charts = {};
const fmt = n => "€" + Math.round(n).toLocaleString("en-IE");

// ---- Theme toggle: switches between light mode and night mode ----
// The theme is stored as data-theme="dark" on <html>; style.css swaps its colour variables.
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $("themeBtn").textContent = t === "dark" ? "Light mode" : "Night mode";
  Chart.defaults.color = t === "dark" ? "#E8F0EA" : "#17261E";
  Chart.defaults.borderColor = t === "dark" ? "rgba(255,255,255,.15)" : "rgba(0,0,0,.1)";
  try { localStorage.setItem("theme", t); } catch (e) {}
  if (charts.sevChart) { loadPredictions(); calcFinance(); loadRisk(); if (charts.copChart) loadDetail(); if (charts.histChart) loadContext(); } // redraw charts in the new colours
}
const isDark = () => document.documentElement.dataset.theme === "dark";
$("themeBtn").onclick = () => applyTheme(isDark() ? "light" : "dark");

function showPage() {
  let id = location.hash.slice(1) || "overview";
  if (id === "calc") id = "land"; // calculator lives below the land section
  const want = id; if (LOCKED.includes(id) && !currentUser()) id = "locked"; // login-only pages
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("show", p.id === id || (id === "land" && p.id === "calc")));
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + want));
  $("nav").classList.remove("open");
  setTimeout(() => { heroMap.invalidateSize(); landMap.invalidateSize(); riskMap.invalidateSize(); }, 50);
  window.scrollTo(0, 0);
}
$("menuBtn").onclick = () => $("nav").classList.toggle("open");
window.addEventListener("hashchange", showPage);

// ---- Maps ----
function makeMap(el) {
  const m = L.map(el).setView([53.4, -8], 6);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {attribution:"© OpenStreetMap"}).addTo(m);
  return m;
}
const heroMap = makeMap("heroMap"), landMap = makeMap("landMap");
let marker;
Object.entries(MOCK.counties).forEach(([n, c]) => L.circleMarker([c[0], c[1]], {radius:7, color:"#17432F", fillColor:"#668B5B", fillOpacity:.8}).addTo(heroMap).bindTooltip(n));

// ---- Land assessment: fills the form, then asks api.js for data ----
const fill = (id, list) => $(id).innerHTML = list.map(x => `<option>${x}</option>`).join("");
fill("county", Object.keys(MOCK.counties)); fill("cropSel", MOCK.crops); fill("liveSel", MOCK.livestock);

$("landForm").addEventListener("submit", async e => {
  e.preventDefault();
  const status = $("landStatus"); status.className = "status"; status.textContent = "Loading environmental data…";
  try {
    const d = await getEnvironment($("county").value);
    const items = [
      ["Vegetation cover", d.vegetation, "%", "How much of the land is covered by plants."],
      ["Soil index", d.soilIndex, "index (0–1)", "A summary of soil condition."],
      ["Soil moisture", d.soilMoisture, "%", "Water held in the soil."]];
    $("metrics").innerHTML = items.map(i => `<article class="card metric"><h3>${i[0]} <span class="tag meas">Measured (demo)</span></h3>
      <b>${i[1]}</b> ${i[2]}<p>${i[3]}</p><p class="note">Region: ${d.county}<br>Source: ${d.source}<br>Updated: ${d.updated}</p></article>`).join("");
    landMap.setView([d.lat, d.lng], 9);
    if (marker) marker.remove();
    marker = L.marker([d.lat, d.lng]).addTo(landMap).bindPopup(`${d.county}<br>Soil moisture ${d.soilMoisture}%`).openPopup();
    status.textContent = "";
  } catch (err) { status.className = "status err"; status.textContent = err.message; $("metrics").innerHTML = ""; }
});

// ---- Calculator: rows of crop/livestock + area/animals ----
function addRow() {
  const div = document.createElement("div"); div.className = "row";
  div.innerHTML = `<select aria-label="Type">${[...MOCK.crops, ...MOCK.livestock].map(x => `<option>${x}</option>`).join("")}</select>
    <input type="number" min="0" value="10" aria-label="Hectares or number of animals"><button class="btn2" type="button">Remove</button>`;
  div.querySelector("button").onclick = () => div.remove();
  $("rows").appendChild(div);
}
$("addRow").onclick = addRow; addRow();

$("runCalc").onclick = async () => {
  const out = $("calcOut"); out.className = "status";
  const items = [...document.querySelectorAll("#rows .row")].map(r => ({type:r.children[0].value, amount:+r.children[1].value}));
  const ref = +$("refT").value, proj = +$("projT").value;
  try {
    const res = await getSensitivity(items, ref, proj);
    out.innerHTML = `<p>Temperature difference: <b>${proj - ref} °C</b></p>` +
      res.map(r => `<p>${r.type} (${r.amount}): <span class="sev ${r.level}">${r.level}</span> – score ${r.score}/100 <span class="note">${r.note || ""}</span></p>`).join("");
  } catch (err) { out.className = "status err"; out.textContent = err.message; }
};

// ---- Charts ----
const deep = () => isDark() ? "#9CC48F" : "#17432F"; // light tint of the green so charts stay readable at night
const colour = s => s >= 66 ? "#E04435" : s >= 50 ? "#668B5B" : deep();
// Bar chart options with large, readable axis titles.
const axisOpts = (x, y) => ({plugins:{legend:{display:false}}, scales:{
  x:{title:{display:true, text:x, font:{size:14, weight:"600"}}, ticks:{font:{size:13}}},
  y:{max:100, title:{display:true, text:y, font:{size:14, weight:"600"}}, ticks:{font:{size:13}}}}});
function drawChart(id, cfg) { if (charts[id]) charts[id].destroy(); charts[id] = new Chart($(id), cfg); }

async function loadPredictions() {
  const st = $("predStatus"); st.textContent = "Loading predictions…";
  try {
    const d = await getPredictions({county: $("county").value});
    $("predCards").innerHTML = d.items.map(p => `<article class="card"><h3>${p.title} <span class="sev ${p.severity}">${p.severity}</span> <span class="tag model">Model-generated</span></h3>
      <p><b>What may happen:</b> ${p.what}</p><p><b>Why:</b> ${p.why}</p>
      <p><b>Measurements involved:</b> ${p.inputs.join(", ")}</p><p><b>Vulnerable:</b> ${p.vulnerable}</p></article>`).join("");
    const scores = d.items.map(p => p.score);
    // A fresh config for each chart: Chart.js changes the object it is given, so two charts must not share one.
    const makeCfg = () => ({ type:"bar", data:{labels:d.items.map(p => p.title), datasets:[{data:scores.slice(), backgroundColor:scores.map(colour)}]}, options:axisOpts("Area affected", "Risk score (0–100, demo)") });
    drawChart("sevChart", makeCfg());
    drawChart("previewChart", makeCfg());
    drawChart("trendChart", { type:"line", data:{labels:d.trend.labels, datasets:[
      {label:"Measured (demo)", data:d.trend.measured, borderColor:"#668B5B"},
      {label:"Model-generated (demo)", data:d.trend.modelled, borderColor:"#E04435", borderDash:[6,4]}]}, options:{spanGaps:false}});
    st.textContent = "";
  } catch (err) { st.className = "status err"; st.textContent = err.message; }
}

// ---- Solutions + equipment ----
async function loadSolutions() {
  try {
    const r = await getRecommendations(), names = {before:"Before a heatwave", during:"During a heatwave", after:"After a heatwave"};
    $("recs").innerHTML = Object.keys(names).map(k => `<div class="stage"><h3>${names[k]}</h3><div class="grid3">` +
      r[k].map(a => `<article class="card"><label><input type="checkbox" class="chk"> <b>${a[0]}</b></label><p>Purpose: ${a[1]}</p><p class="note">Equipment: ${a[2]}</p></article>`).join("") + `</div></div>`).join("");
    checklistTotal = document.querySelectorAll(".chk").length;
    document.querySelectorAll(".chk").forEach(c => c.onchange = updateProgress); updateProgress();
    const eq = await getEquipment();
    $("equip").innerHTML = eq.map(e => `<article class="card"><h3>${e[0]}</h3><p>${e[1]}</p><p class="note">Addresses: ${e[2]}<br>Illustrative cost: ~${fmt(e[3])}</p></article>`).join("");
  } catch (err) { $("recs").innerHTML = `<p class="status err">${err.message}</p>`; }
}

// ---- Financial impact: avoided = without - with; net = avoided - equipment ----
const FIN_ROWS = [["cropLoss","Estimated crop losses"],["livestockCost","Livestock-related costs"],["irrigation","Irrigation expenses"],["recovery","Land recovery costs"]];
async function loadFinance() {
  try {
    const f = await getFinance();
    $("finTable").tBodies[0].innerHTML = FIN_ROWS.map(r => `<tr><td>${r[1]}</td><td><input type="number" data-k="${r[0]}" data-i="0" value="${f[r[0]][0]}"></td><td><input type="number" data-k="${r[0]}" data-i="1" value="${f[r[0]][1]}"></td></tr>`).join("");
    $("finEquip").value = f.equipment;
    document.querySelectorAll("#finance input").forEach(i => i.oninput = calcFinance);
    calcFinance();
  } catch (err) { $("finResult").innerHTML = `<p class="status err">${err.message}</p>`; }
}
function calcFinance() {
  let without = 0, withP = 0;
  document.querySelectorAll("#finTable input").forEach(i => (i.dataset.i === "0" ? without += +i.value : withP += +i.value));
  const avoided = without - withP, net = avoided - +$("finEquip").value;
  $("finResult").innerHTML = `<p>Losses without prevention: <b>${fmt(without)}</b></p><p>Losses with prevention: <b>${fmt(withP)}</b></p>
    <p>Potential avoided cost: <b>${fmt(avoided)}</b></p><p>Cost of preventative measures: <b>${fmt($("finEquip").value)}</b></p>
    <p class="big ${net >= 0 ? "pos" : "neg"}">Net estimated benefit: ${fmt(net)}</p><p class="note">Estimate only, not a guaranteed saving.</p>`;
  drawChart("finChart", {type:"bar", data:{labels:["Without prevention","With prevention + equipment"], datasets:[{data:[without, withP + +$("finEquip").value], backgroundColor:["#E04435", deep()]}]}, options:{plugins:{legend:{display:false}}}});
}

const TIER_COLOUR = {Low:"#668B5B", Moderate:"#F2C14E", High:"#E04435"}; // green / amber / red
const riskMap = makeMap("riskMap");
let riskLayer, riskData = {}, lastRisk = null, checklistTotal = 0;
$("scenario").innerHTML = Object.keys(MOCK.scenarios).map(x => `<option>${x}</option>`).join("");
$("scenario").onchange = loadRisk; $("county").addEventListener("change", loadRisk);

function buildGeoJSON(data) {
  return {type:"FeatureCollection", features:Object.keys(MOCK.counties).map(name => {
    const [lat, lng] = MOCK.counties[name], d = .3, h = d * .7;
    return {type:"Feature", properties:{name, score:data[name].score, tier:data[name].tier},
      geometry:{type:"Polygon", coordinates:[[[lng-d,lat-h],[lng+d,lat-h],[lng+d,lat+h],[lng-d,lat+h],[lng-d,lat-h]]]}};
  })};
}

async function loadRisk() {
  const st = $("riskStatus"); st.className = "status"; st.textContent = "Loading risk…";
  try {
    const county = $("county").value; riskData = await getRiskMap($("scenario").value);
    if (riskLayer) riskLayer.remove();
    riskLayer = L.geoJSON(buildGeoJSON(riskData), {
      style: f => ({color:"#17432F", weight:f.properties.name === county ? 4 : 1, fillColor:TIER_COLOUR[f.properties.tier], fillOpacity:.65}),
      onEachFeature: (f, l) => {
        l.bindTooltip(`${f.properties.name}: ${f.properties.score}% (${f.properties.tier})`);
        l.on("click", () => { $("county").value = f.properties.name; loadRisk(); });
      }}).addTo(riskMap);
    const r = lastRisk = riskData[county];
    $("riskScore").innerHTML = `<p>${r.county} · ${r.scenario}</p><p class="big">${r.score}%</p>
      <span class="sev ${r.tier}">${r.tier} risk</span><p class="note">Likelihood-style score. ${r.note}</p>`;
    drawChart("timeChart", {type:"line", data:{labels:r.timeline.map(t => t.label), datasets:[{label:"Heat damage likelihood % (demo)", data:r.timeline.map(t => t.likelihood), borderColor:"#E04435"}]}, options:{scales:{y:{min:0,max:100}}}});
    renderOutcome(); st.textContent = "";
  } catch (err) { st.className = "status err"; st.textContent = err.message; }
}


function updateProgress() {
  const done = document.querySelectorAll(".chk:checked").length, pct = checklistTotal ? Math.round(done / checklistTotal * 100) : 0;
  $("progress").innerHTML = `<b>${done} of ${checklistTotal} actions done (${pct}%)</b><div class="bar"><i style="width:${pct}%;background:#668B5B"></i></div>`;
  renderOutcome();
}


function renderOutcome() {
  if (!lastRisk) return;
  const frac = checklistTotal ? document.querySelectorAll(".chk:checked").length / checklistTotal : 0;
  const imp = Math.round(lastRisk.score * (1 - lastRisk.maxReduction / 100 * frac));
  $("outcome").innerHTML = `<p>If measures are ignored: <b>${lastRisk.score}%</b></p><div class="bar"><i style="width:${lastRisk.score}%;background:#E04435"></i></div>
    <p>If measures are implemented (${Math.round(frac * 100)}% of checklist done): <b>${imp}%</b></p><div class="bar"><i style="width:${imp}%;background:#668B5B"></i></div>
    <p class="note">Demo projection: ${lastRisk.score - imp} percentage points lower. Not a validated prediction.</p>`;
}


const LOCKED = ["solutions", "finance"];
let authMode = "login";
function updateAuthUI() {
  const u = currentUser();
  $("userName").textContent = u ? "Hi, " + u.name : "";
  $("loginBtn").hidden = $("signupBtn").hidden = !!u; $("logoutBtn").hidden = !u;
  LOCKED.forEach(id => document.querySelector(`nav a[href="#${id}"]`).classList.toggle("lock", !u));
  $("copGate").parentElement.classList.toggle("locked", !u); $("copDetail").inert = !u;
}
function openAuth(mode) {
  authMode = mode; const s = mode === "signup";
  $("authTitle").textContent = $("authSubmit").textContent = s ? "Create account" : "Log in";
  $("nameRow").hidden = !s; $("authErr").textContent = "";
  $("authSwitch").textContent = s ? "Already have an account? Log in" : "New here? Create an account";
  $("authDialog").showModal();
}
["loginBtn", "lockLogin", "gateLogin"].forEach(id => $(id).onclick = () => openAuth("login"));
["signupBtn", "lockSignup", "gateSignup"].forEach(id => $(id).onclick = () => openAuth("signup"));
$("authCancel").onclick = () => $("authDialog").close();
$("authSwitch").onclick = e => { e.preventDefault(); openAuth(authMode === "login" ? "signup" : "login"); };
$("logoutBtn").onclick = () => { logOut(); updateAuthUI(); showPage(); };
$("authForm").onsubmit = async e => {
  e.preventDefault();
  try {
    if (authMode === "signup") await signUp($("authName").value, $("authEmail").value, $("authPass").value);
    else await logIn($("authEmail").value, $("authPass").value);
    $("authDialog").close(); $("authForm").reset(); updateAuthUI(); showPage();
  } catch (err) { $("authErr").textContent = err.message; }
};


async function loadDetail() {
  try {
    const d = await getDetail(), tier = v => v < 35 ? "High" : v < 60 ? "Moderate" : "Low";
    drawChart("copChart", {type:"line", data:{labels:d.labels, datasets:[
      {label:"Vegetation cover (%)", data:d.vegetation, borderColor:"#668B5B"},
      {label:"Soil index (x100)", data:d.soilIndex, borderColor:deep()},
      {label:"Soil moisture (%)", data:d.soilMoisture, borderColor:"#E04435"}]}});
    $("copGrid").innerHTML = d.grid.map(v => `<i style="background:${TIER_COLOUR[tier(v)]}"></i>`).join("");
  } catch (err) { $("copDetail").insertAdjacentHTML("beforeend", `<p class="status err">${err.message}</p>`); }
}


async function loadContext() {
  const st = $("ctxStatus"); st.className = "status"; st.textContent = "Loading history and forecast…";
  try {
    const county = $("county").value, [h, f] = await Promise.all([getHistory(county), getForecast(county)]);
    const title = text => ({display:true, text, font:{size:14, weight:"600"}});
    drawChart("histChart", {type:"bar", data:{labels:h.years, datasets:[
      {type:"bar", label:"Soil moisture (%)", data:h.soilMoisture, backgroundColor:deep(), yAxisID:"y"},
      {type:"line", label:"Hottest day (°C)", data:h.hottest, borderColor:"#E04435", yAxisID:"y1"}]},
      options:{scales:{x:{title:title("Year")}, y:{title:title("Soil moisture (%)")}, y1:{position:"right", title:title("Hottest day (°C)"), grid:{drawOnChartArea:false}}}}});
    const top = Math.max(...f.maxTemp);
    $("fcTable").tBodies[0].innerHTML = f.maxTemp.map((t, i) => {
      const day = new Date(Date.now() + i * 864e5).toLocaleDateString("en-IE", {weekday:"short", day:"numeric", month:"short"});
      return `<tr><td>${day}</td><td>${t} °C${t === top ? " (hottest)" : ""}</td><td>${f.rain[i]}%</td></tr>`; }).join("");
    st.textContent = "";
  } catch (err) { st.className = "status err"; st.textContent = err.message; }
}
$("county").addEventListener("change", loadContext);

let saved = null; try { saved = localStorage.getItem("theme"); } catch (e) {}
applyTheme(saved === "dark" ? "dark" : "light"); // always starts in white light mode unless you chose night mode
updateAuthUI(); loadContext(); loadDetail(); showPage(); loadRisk(); loadPredictions(); loadSolutions(); loadFinance();
