// ===== API LAYER =====
// Endpoint names and JSON shapes are NOT agreed yet – change them here only.
const API_CONFIG = {
  useMock: true,                 // set to false when the backend is ready
  baseUrl: "http://localhost:8000",
  timeoutMs: 8000,
  endpoints: {
    environment:"/environment", predictions:"/predictions", sensitivity:"/sensitivity",
    recommendations:"/recommendations", riskMap:"/risk-map", signUp:"/auth/sign-up", logIn:"/auth/log-in", copernicusDetail:"/copernicus-detail", detail:"/detail", signup:"/signup", login:"/login", equipment:"/equipment", finance:"/finance"
  }
};

// Generic fetch with timeout and clear error messages.
async function apiRequest(name, payload) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), API_CONFIG.timeoutMs);
  try {
    const res = await fetch(API_CONFIG.baseUrl + API_CONFIG.endpoints[name], {
      method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify(payload || {}), signal: ctl.signal });
    if (!res.ok) throw new Error(`Server replied ${res.status}`);
    return await res.json();
  } catch (e) {
    throw new Error(e.name === "AbortError" ? "The server took too long to respond." : "Data unavailable: " + e.message);
  } finally { clearTimeout(timer); }
}
const wait = ms => new Promise(r => setTimeout(r, ms));

async function getEnvironment(county) {
  if (!API_CONFIG.useMock) return apiRequest("environment", {county});
  await wait(400);
  const c = MOCK.counties[county]; if (!c) throw new Error("No data for that county.");
  return {county, lat:c[0], lng:c[1], source:MOCK.source, updated:MOCK.updated,
    vegetation:c[2], soilIndex:c[3], soilMoisture:c[4]};
}
async function getPredictions(payload) {
  if (!API_CONFIG.useMock) return apiRequest("predictions", payload);
  await wait(300); return {items:MOCK.predictions, trend:MOCK.trend};
}
async function getSensitivity(items, ref, proj) {
  if (!API_CONFIG.useMock) return apiRequest("sensitivity", {items, ref, proj});
  await wait(200); return items.map(i => MOCK.mockSensitivity(i.type, i.amount, ref, proj));
}
// Returns {CountyName: {score, tier, timeline, maxReduction}} for every county.
async function getRiskMap(scenario) {
  if (!API_CONFIG.useMock) return apiRequest("riskMap", {scenario});
  await wait(250);
  const out = {}; Object.keys(MOCK.counties).forEach(n => out[n] = MOCK.mockRisk(n, scenario)); return out;
}
async function getRecommendations() { if (!API_CONFIG.useMock) return apiRequest("recommendations"); return MOCK.recommendations; }
async function getEquipment() { if (!API_CONFIG.useMock) return apiRequest("equipment"); return MOCK.equipment; }
async function getFinance() { if (!API_CONFIG.useMock) return apiRequest("finance"); return MOCK.finance; }

async function getDetail() { if (!API_CONFIG.useMock) return apiRequest("detail"); await wait(200); return MOCK.detail; }

// ===== DEMO ACCOUNTS =====

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
async function hashText(t) {
  try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  catch (e) { return btoa(t); }
}
const currentUser = () => store.get("demoSession");
async function signUp(name, email, password) {
  if (!API_CONFIG.useMock) { const u = await apiRequest("signup", {name, email, password}); store.set("demoSession", u); return u; }
  email = email.trim().toLowerCase(); name = name.trim();
  if (!name || !email.includes("@")) throw new Error("Enter your name and a valid email.");
  if (password.length < 6) throw new Error("Password must be at least 6 characters.");
  const users = store.get("demoUsers") || {};
  if (users[email]) throw new Error("An account with that email already exists. Try logging in.");
  users[email] = {name, hash: await hashText(password)}; store.set("demoUsers", users);
  const u = {name, email}; store.set("demoSession", u); return u;
}
async function logIn(email, password) {
  if (!API_CONFIG.useMock) { const u = await apiRequest("login", {email, password}); store.set("demoSession", u); return u; }
  email = email.trim().toLowerCase();
  const rec = (store.get("demoUsers") || {})[email];
  if (!rec || rec.hash !== await hashText(password)) throw new Error("Email or password is incorrect.");
  const u = {name: rec.name, email}; store.set("demoSession", u); return u;
}
const logOut = () => store.del("demoSession");



Object.assign(API_CONFIG.endpoints, {history: "/history", forecast: "/forecast"});
async function getHistory(county) {
  if (!API_CONFIG.useMock) return apiRequest("history", {county});
  await wait(200); return MOCK.history(county);
}
async function getForecast(county) {
  if (!API_CONFIG.useMock) return apiRequest("forecast", {county});
  await wait(200); return MOCK.forecast(county);
}
