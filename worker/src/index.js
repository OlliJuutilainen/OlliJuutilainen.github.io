import { vahti } from "./vahti.js";

const DEFAULT_ALLOWED = [
  "https://ollijuutilainen.github.io",
  "http://localhost:8080",
];

const DEFAULT_ALLOWED_SET = new Set(DEFAULT_ALLOWED);

function parseAllowedOrigins(env) {
  if (!env || typeof env.ALLOWED_ORIGINS !== "string") {
    return [];
  }

  return env.ALLOWED_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function resolveAllowedOrigins(env) {
  const extras = parseAllowedOrigins(env);
  if (!extras.length) {
    return DEFAULT_ALLOWED_SET;
  }

  return new Set([...DEFAULT_ALLOWED_SET, ...extras]);
}

function logEvent(type, extra = {}) {
  const data = Object.keys(extra).length ? ` ${JSON.stringify(extra)}` : "";
  console.log(`[loc] ${type}${data}`);
}

function appendVary(headers, value) {
  const existing = headers.get("Vary");
  if (!existing) {
    headers.set("Vary", value);
    return;
  }
  const values = existing.split(",").map((v) => v.trim().toLowerCase());
  if (!values.includes(value.toLowerCase())) {
    headers.set("Vary", `${existing}, ${value}`);
  }
}

function corsify(resp, { origin, requestHeaders, allowedOrigins = DEFAULT_ALLOWED_SET } = {}) {
  const headers = new Headers(resp.headers);
  const allowOrigin = allowedOrigins.has(origin) ? origin : "null";
  headers.set("Access-Control-Allow-Origin", allowOrigin);
  headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");

  if (requestHeaders && requestHeaders.trim()) {
    headers.set("Access-Control-Allow-Headers", requestHeaders);
  } else {
    headers.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
  }

  headers.set("Access-Control-Max-Age", "86400");

  appendVary(headers, "Origin");

  return new Response(resp.body, { status: resp.status, headers });
}

function jsonResponse(payload, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });
}

function errorResponse(error, status) {
  return jsonResponse({ error }, { status });
}

async function handleLoc(req, env) {
  const url = new URL(req.url);
  const token = (url.searchParams.get("t") || "").trim();

  if (!token) {
    logEvent("missing_token");
    return errorResponse("missing_token", 400);
  }

  if (!env.LOCATIONS || typeof env.LOCATIONS.get !== "function") {
    logEvent("kv_error", { reason: "missing_binding" });
    return errorResponse("bad_payload", 500);
  }

  let raw;
  try {
    raw = await env.LOCATIONS.get(token);
  } catch (err) {
    logEvent("kv_error", { reason: "fetch_failed" });
    return errorResponse("bad_payload", 500);
  }

  if (!raw) {
    logEvent("not_found");
    return errorResponse("not_found", 404);
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    logEvent("bad_payload");
    return errorResponse("bad_payload", 500);
  }

  if (
    !data ||
    typeof data !== "object" ||
    typeof data.iv !== "string" ||
    data.iv.trim().length === 0 ||
    typeof data.ct !== "string" ||
    data.ct.trim().length === 0
  ) {
    logEvent("invalid_fields");
    return errorResponse("invalid_fields", 500);
  }

  const versionRaw = data.v ?? 1;
  const version = Number(versionRaw);
  if (!Number.isFinite(version) || version !== 1) {
    logEvent("invalid_fields", { version: versionRaw });
    return errorResponse("invalid_fields", 500);
  }

  logEvent("200");

  return jsonResponse(
    { v: version, iv: data.iv, ct: data.ct },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// Julkinen sijainnin tallennus (POST /api/loc, oma-tusinasaa.html). Selain salaa sijainnin itse ja lähettää vain
// salatun paketin {v, iv, ct}; worker arpoo tokenin, eikä se näe avainta eikä koordinaatteja. Tallennettua ei voi
// muuttaa: worker ei tunne avainta eikä siis omistajaa, joten uusi sijainti on uusi linkki.
// Rajoitin on LuinRaja-luokka omana oliona ("loc") omilla rajoillaan. Päivärajat jakavat ilmaistason KV:n 1000
// kirjoitusta UTC-päivässä: Luin 500, uudet sijainnit 150, profiilien ja salkosutkautusten muutokset 300, 50 varalla.
// Päivärajan 429 on daily_limit (sivut kertovat, milloin raja nollautuu), osoitekohtaisen minuuttirajan rate_limited.
//
// Poikkeus: Tusina·mää-profiili (minun-tusinasaa.html). Salatussa paketissa on salkolista, valittu salko
// ja lämpötilavalinta, ja tietueessa kirjoitusavaimen SHA-256-tiiviste wh. Vain kirjoitusavaimen haltija voi muuttaa
// pakettia (PUT /api/loc?t=…). Katselulinkissä on vain t ja k, joten sillä ei voi muuttaa mitään. GET ei palauta wh:ta.
const LOC_RAJA_MAARA = 5;
const LOC_PAIVA_MAX = 150;
const LOC_CT_MAX = 1024;
const LOC_PROFIILI_CT_MAX = 8192;
const LOC_MUUTOS_MAARA = 20;
const LOC_MUUTOS_PAIVA_MAX = 300;
const B64U_RE = /^[A-Za-z0-9_-]+$/;
const LOC_TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
// Kirjoitusavain ja sen tiiviste ovat 32 tavua = 43 merkkiä.
const LOC_W_RE = /^[A-Za-z0-9_-]{43}$/;

async function kirjoitusTiiviste(w) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(w));
  return bytesToBase64Url(new Uint8Array(d));
}

function samatMerkit(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let ero = 0;
  for (let i = 0; i < a.length; i++) ero |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return ero === 0;
}

function bytesToBase64Url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function handleLocCreate(req, env, allowedOrigins) {
  // Muiden sivustojen ei pidä voida tallentaa kävijöidensä selaimilla.
  if (!allowedOrigins.has(req.headers.get("Origin") || "")) {
    logEvent("create_bad_origin");
    return errorResponse("forbidden", 403);
  }
  const ip = req.headers.get("CF-Connecting-IP") || "tuntematon";
  if (!(await luinLaskuri(env, "osoite", ip, "loc", { maara: LOC_RAJA_MAARA }))) {
    logEvent("create_rate_limited", { by: "address" });
    return errorResponse("rate_limited", 429);
  }
  let body;
  try { body = await req.json(); } catch (e) { return errorResponse("bad_payload", 400); }
  const iv = body && typeof body.iv === "string" ? body.iv : "";
  const ct = body && typeof body.ct === "string" ? body.ct : "";
  // Profiilissa on kirjoitusavaimen tiiviste wh; ilman sitä tallenne on muuttumaton yksittäinen sijainti.
  const wh = body && body.wh !== undefined ? body.wh : null;
  if (wh !== null && (typeof wh !== "string" || !LOC_W_RE.test(wh))) {
    logEvent("create_invalid_fields", { field: "wh" });
    return errorResponse("invalid_fields", 400);
  }
  // iv: 12 tavua = 16 merkkiä. ct: pienin mahdollinen paketti ({"lat":0,"lon":0} + GCM-tunniste) on 44 merkkiä.
  if (!body || body.v !== 1 || iv.length !== 16 || !B64U_RE.test(iv)
      || ct.length < 44 || ct.length > (wh ? LOC_PROFIILI_CT_MAX : LOC_CT_MAX) || !B64U_RE.test(ct)) {
    logEvent("create_invalid_fields");
    return errorResponse("invalid_fields", 400);
  }
  if (!env.LOCATIONS || typeof env.LOCATIONS.put !== "function") {
    logEvent("kv_error", { reason: "missing_binding" });
    return errorResponse("bad_payload", 500);
  }
  if (!(await luinLaskuri(env, "paiva", ip, "loc", { paivaMax: LOC_PAIVA_MAX }))) {
    logEvent("create_rate_limited", { by: "day" });
    return errorResponse("daily_limit", 429);
  }
  // Sama muoto kuin generaattorin tokeneissa: 24 satunnaistavua, 32 merkkiä, ei kaksoispistettä (ei törmää
  // luin:- ja gig:-etuliitteisiin). Metatieto erottaa julkisesti luodut omista.
  const token = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(24)));
  const metadata = { julkinen: 1, luotu: new Date().toISOString().slice(0, 10) };
  if (wh) metadata.profiili = 1;
  try {
    await env.LOCATIONS.put(token, JSON.stringify(wh ? { v: 1, iv, ct, wh } : { v: 1, iv, ct }), { metadata });
  } catch (e) {
    logEvent("kv_error", { reason: "put_failed" });
    return errorResponse("bad_payload", 500);
  }
  logEvent("created", wh ? { profiili: 1 } : {});
  return jsonResponse({ t: token }, { status: 201, headers: { "Cache-Control": "no-store" } });
}

// Profiilin muutos (PUT /api/loc?t=…): selain salaa uuden paketin samalla avaimella k ja lähettää sen kirjoitusavaimen
// w kanssa. Worker vertaa w:n tiivistettä tietueen wh:hon; k:ta ja koordinaatteja se ei näe tässäkään.
async function handleLocUpdate(req, env, allowedOrigins) {
  if (!allowedOrigins.has(req.headers.get("Origin") || "")) {
    logEvent("update_bad_origin");
    return errorResponse("forbidden", 403);
  }
  const ip = req.headers.get("CF-Connecting-IP") || "tuntematon";
  if (!(await luinLaskuri(env, "osoite", ip, "locmuutos", { maara: LOC_MUUTOS_MAARA }))) {
    logEvent("update_rate_limited", { by: "address" });
    return errorResponse("rate_limited", 429);
  }
  const token = (new URL(req.url).searchParams.get("t") || "").trim();
  if (!LOC_TOKEN_RE.test(token)) {
    logEvent("update_invalid_fields", { field: "t" });
    return errorResponse("invalid_fields", 400);
  }
  let body;
  try { body = await req.json(); } catch (e) { return errorResponse("bad_payload", 400); }
  const iv = body && typeof body.iv === "string" ? body.iv : "";
  const ct = body && typeof body.ct === "string" ? body.ct : "";
  const w = body && typeof body.w === "string" ? body.w : "";
  if (!body || body.v !== 1 || iv.length !== 16 || !B64U_RE.test(iv)
      || ct.length < 44 || ct.length > LOC_PROFIILI_CT_MAX || !B64U_RE.test(ct) || !LOC_W_RE.test(w)) {
    logEvent("update_invalid_fields");
    return errorResponse("invalid_fields", 400);
  }
  if (!env.LOCATIONS || typeof env.LOCATIONS.getWithMetadata !== "function") {
    logEvent("kv_error", { reason: "missing_binding" });
    return errorResponse("bad_payload", 500);
  }
  let found;
  try {
    found = await env.LOCATIONS.getWithMetadata(token);
  } catch (e) {
    logEvent("kv_error", { reason: "fetch_failed" });
    return errorResponse("bad_payload", 500);
  }
  if (!found || !found.value) {
    logEvent("update_not_found");
    return errorResponse("not_found", 404);
  }
  let stored;
  try { stored = JSON.parse(found.value); } catch (e) { stored = null; }
  if (!stored || typeof stored.wh !== "string") {
    logEvent("update_not_editable");
    return errorResponse("not_editable", 403);
  }
  if (!samatMerkit(await kirjoitusTiiviste(w), stored.wh)) {
    logEvent("update_wrong_key");
    return errorResponse("wrong_key", 403);
  }
  if (!(await luinLaskuri(env, "paiva", ip, "locmuutos", { paivaMax: LOC_MUUTOS_PAIVA_MAX }))) {
    logEvent("update_rate_limited", { by: "day" });
    return errorResponse("daily_limit", 429);
  }
  const metadata = { ...(found.metadata || {}), muutettu: new Date().toISOString().slice(0, 10) };
  try {
    await env.LOCATIONS.put(token, JSON.stringify({ v: 1, iv, ct, wh: stored.wh }), { metadata });
  } catch (e) {
    logEvent("kv_error", { reason: "put_failed" });
    return errorResponse("bad_payload", 500);
  }
  logEvent("updated");
  return jsonResponse({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

// Salkosutkautus (minun-tusinasaa.html): lause on oikopolku hallintalinkkiin. Selain johtaa lauseesta PBKDF2:lla tunnuksen a,
// salausavaimen ja kirjoitusavaimen; tietueessa "avain:<a>" on hallintalinkki {t, k, w} salattuna ja kirjoitusavaimen
// tiiviste wh. Worker ei näe lausetta, hallintalinkkiä eikä koordinaatteja. Haku on rajoitettu osoitetta kohden, koska
// ihmisen keksimän lauseen voi yrittää arvata toisin kuin satunnaisen tokenin.
// GET /api/avain?a=… → {v, iv, ct}; PUT luo (kentällä wh) tai korvaa (kentällä w); DELETE (kentällä w) poistaa.
const AVAIN_HAKU_MAARA = 10;

async function handleAvain(req, env, allowedOrigins) {
  const a = (new URL(req.url).searchParams.get("a") || "").trim();
  if (!LOC_TOKEN_RE.test(a)) {
    logEvent("avain_invalid_fields", { field: "a" });
    return errorResponse("invalid_fields", 400);
  }
  if (!env.LOCATIONS || typeof env.LOCATIONS.get !== "function") {
    logEvent("kv_error", { reason: "missing_binding" });
    return errorResponse("bad_payload", 500);
  }
  const avain = "avain:" + a;
  const ip = req.headers.get("CF-Connecting-IP") || "tuntematon";
  const lue = async () => {
    const raw = await env.LOCATIONS.get(avain);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  };

  if (req.method === "GET") {
    if (!(await luinLaskuri(env, "osoite", ip, "avainhaku", { maara: AVAIN_HAKU_MAARA }))) {
      logEvent("avain_rate_limited", { by: "address" });
      return errorResponse("rate_limited", 429);
    }
    let data;
    try { data = await lue(); } catch (e) {
      logEvent("kv_error", { reason: "fetch_failed" });
      return errorResponse("bad_payload", 500);
    }
    if (!data || typeof data.iv !== "string" || typeof data.ct !== "string") {
      logEvent("avain_not_found");
      return errorResponse("not_found", 404);
    }
    return jsonResponse({ v: 1, iv: data.iv, ct: data.ct }, { headers: { "Cache-Control": "no-store" } });
  }

  if (req.method !== "PUT" && req.method !== "DELETE") return errorResponse("method_not_allowed", 405);
  if (!allowedOrigins.has(req.headers.get("Origin") || "")) {
    logEvent("avain_bad_origin");
    return errorResponse("forbidden", 403);
  }
  if (!(await luinLaskuri(env, "osoite", ip, "locmuutos", { maara: LOC_MUUTOS_MAARA }))) {
    logEvent("avain_rate_limited", { by: "address" });
    return errorResponse("rate_limited", 429);
  }
  let body;
  try { body = await req.json(); } catch (e) { return errorResponse("bad_payload", 400); }
  const w = body && typeof body.w === "string" ? body.w : "";
  let stored;
  try { stored = await lue(); } catch (e) {
    logEvent("kv_error", { reason: "fetch_failed" });
    return errorResponse("bad_payload", 500);
  }
  // Olemassa olevaa tietuetta muuttaa tai poistaa vain lauseesta johdetun kirjoitusavaimen haltija.
  if (stored) {
    if (!LOC_W_RE.test(w) || typeof stored.wh !== "string" || !samatMerkit(await kirjoitusTiiviste(w), stored.wh)) {
      logEvent("avain_wrong_key");
      return errorResponse("wrong_key", 403);
    }
  }

  if (req.method === "DELETE") {
    if (!stored) return errorResponse("not_found", 404);
    try { await env.LOCATIONS.delete(avain); } catch (e) {
      logEvent("kv_error", { reason: "delete_failed" });
      return errorResponse("bad_payload", 500);
    }
    logEvent("avain_deleted");
    return jsonResponse({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  const iv = body && typeof body.iv === "string" ? body.iv : "";
  const ct = body && typeof body.ct === "string" ? body.ct : "";
  const wh = stored ? stored.wh : (body && typeof body.wh === "string" ? body.wh : "");
  if (!body || body.v !== 1 || iv.length !== 16 || !B64U_RE.test(iv) || ct.length < 44 || ct.length > LOC_CT_MAX
      || !B64U_RE.test(ct) || !LOC_W_RE.test(wh)) {
    logEvent("avain_invalid_fields");
    return errorResponse("invalid_fields", 400);
  }
  if (!(await luinLaskuri(env, "paiva", ip, "locmuutos", { paivaMax: LOC_MUUTOS_PAIVA_MAX }))) {
    logEvent("avain_rate_limited", { by: "day" });
    return errorResponse("daily_limit", 429);
  }
  try {
    await env.LOCATIONS.put(avain, JSON.stringify({ v: 1, iv, ct, wh }),
      { metadata: { avain: 1, muutettu: new Date().toISOString().slice(0, 10) } });
  } catch (e) {
    logEvent("kv_error", { reason: "put_failed" });
    return errorResponse("bad_payload", 500);
  }
  logEvent(stored ? "avain_updated" : "avain_created");
  return jsonResponse({ ok: true }, { status: stored ? 200 : 201, headers: { "Cache-Control": "no-store" } });
}

// Keikkasoitin (soitin/): keikan tiedot ovat KV:ssä avaimella "gig:<tunnus>".
// Valinnainen sub on otsikon alle tuleva lisätieto (päivämäärä tms.).
// Etuliite pitää ne erillään sijaintitokeneista. Tunnus kulkee soittimen
// osoitteen #-osassa, joten keikkatietoja ei ole repossa eikä GitHubin palvelimilla.
const GIG_KEY_RE = /^[a-z0-9]{4,32}$/;
const TIME_RE = /^(?:\d+:)?\d{1,2}:\d{2}(?:\.\d+)?$/;

function gigSub(data) {
  return typeof data.sub === "string" && data.sub.trim() ? data.sub.trim().slice(0, 200) : "";
}

function isValidGig(data) {
  if (!data || typeof data !== "object") return false;
  if (typeof data.title !== "string") return false;
  if (typeof data.folder === "string") return FOLDER_RE.test(data.folder);
  if (typeof data.audio !== "string" || !/^https:\/\//.test(data.audio)) return false;
  if (!Array.isArray(data.tracks) || data.tracks.length === 0 || data.tracks.length > 500) return false;
  return data.tracks.every(
    (tr) => tr && typeof tr.t === "string" && TIME_RE.test(tr.t) && typeof tr.title === "string"
  );
}

async function handleGig(req, env) {
  const url = new URL(req.url);
  const key = (url.searchParams.get("k") || "").trim().toLowerCase();

  if (!GIG_KEY_RE.test(key)) {
    logEvent("gig_bad_key");
    return errorResponse("bad_key", 400);
  }

  if (!env.LOCATIONS || typeof env.LOCATIONS.get !== "function") {
    logEvent("kv_error", { reason: "missing_binding" });
    return errorResponse("bad_payload", 500);
  }

  let raw;
  try {
    raw = await env.LOCATIONS.get(`gig:${key}`);
  } catch (err) {
    logEvent("kv_error", { reason: "fetch_failed" });
    return errorResponse("bad_payload", 500);
  }

  if (!raw) {
    logEvent("gig_not_found");
    return errorResponse("not_found", 404);
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    logEvent("gig_bad_payload");
    return errorResponse("bad_payload", 500);
  }

  if (!isValidGig(data)) {
    logEvent("gig_invalid_fields");
    return errorResponse("invalid_fields", 500);
  }

  if (typeof data.folder === "string") {
    let files;
    try {
      files = await folderFiles(data.folder, env, url.origin);
    } catch (err) {
      const code = err && err.code ? err.code : "folder_error";
      logEvent("gig_folder_error", { code, detail: err && err.detail ? err.detail : String(err) });
      return errorResponse(code, folderErrorStatus(code));
    }
    logEvent("gig_200", { files: files.length });
    const sub = gigSub(data);
    return jsonResponse(
      { v: 1, title: data.title, ...(sub && { sub }), folder: data.folder, files },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  logEvent("gig_200");

  const sub = gigSub(data);
  return jsonResponse(
    {
      v: 1,
      title: data.title,
      ...(sub && { sub }),
      audio: data.audio,
      // set: uuden setin ensimmäinen kappale, name: setin oma otsikko (esim. "(+)").
      tracks: data.tracks.map((tr) => {
        const o = { t: tr.t, title: tr.title };
        if (tr.set === true) o.set = true;
        if (typeof tr.name === "string" && tr.name.trim()) o.name = tr.name.trim().slice(0, 80);
        return o;
      }),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// ---- VideoKoti (viideo/) --------------------------------------------------
// Kotivideoiden katselusivu: KV-avain "viideo:<koodi>", arvo { title, sub?, folder }.
// Koodi on ainoa lukko, joten se on pidempi kuin keikan tunnus. Kansio luetaan
// kansiokeikan funktioilla lajilla VIIDEO_KANSIO (vain .mp4). Vastaus on
// kansiokeikan muotoinen; folder on mukana koko kansion latausta varten.
const VIIDEO_KEY_RE = /^[a-z0-9]{12,32}$/;

async function handleViideo(req, env) {
  const url = new URL(req.url);
  const key = (url.searchParams.get("k") || "").trim().toLowerCase();
  if (!VIIDEO_KEY_RE.test(key)) {
    logEvent("viideo_bad_key");
    return errorResponse("bad_key", 400);
  }
  if (!env.LOCATIONS || typeof env.LOCATIONS.get !== "function") {
    logEvent("kv_error", { reason: "missing_binding" });
    return errorResponse("bad_payload", 500);
  }

  let raw;
  try {
    raw = await env.LOCATIONS.get(`viideo:${key}`);
  } catch (err) {
    logEvent("kv_error", { reason: "fetch_failed" });
    return errorResponse("bad_payload", 500);
  }
  if (!raw) {
    logEvent("viideo_not_found");
    return errorResponse("not_found", 404);
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    logEvent("viideo_bad_payload");
    return errorResponse("bad_payload", 500);
  }
  if (!data || typeof data.title !== "string" || typeof data.folder !== "string" || !FOLDER_RE.test(data.folder)) {
    logEvent("viideo_invalid_fields");
    return errorResponse("invalid_fields", 500);
  }

  let files;
  try {
    files = await folderFiles(data.folder, env, url.origin, VIIDEO_KANSIO);
  } catch (err) {
    const code = err && err.code ? err.code : "folder_error";
    logEvent("viideo_folder_error", { code, detail: err && err.detail ? err.detail : String(err) });
    return errorResponse(code, folderErrorStatus(code));
  }
  logEvent("viideo_200", { files: files.length });
  const sub = gigSub(data);
  return jsonResponse(
    { v: 1, title: data.title, ...(sub && { sub }), folder: data.folder, files },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// ---- Luinin postilaatikko ---------------------------------------------
// Latomo (luin/latomo.html) tulostaa komennon, joka tallentaa Markdown-tekstin
// avaimella "luin:<laatikko>:<tekstin tunnus>" ja metatietona lähetysajan {t}.
// Luin hakee laatikon sisällysluettelon (?l=) ja siitä vain uudet tai muuttuneet
// tekstit (?l=&id=). Laatikon koodi on salasana: se kulkee vain Luinin
// asetuksissa ja Latomon kentässä, ei repossa. Tekstit vanhenevat KV:stä
// (komennon --ttl); lukulaitteella ne säilyvät.
const LUIN_BOX_RE = /^[a-z0-9-]{8,52}$/; // 52: käyttäjän päätös 10.11.2026 (ennen 40)
const LUIN_ID_RE = /^[a-z0-9-]{1,60}$/;

// Coneelta Cännycälle (käyttäjän pyynnöt 9.11.2026): Latomo kirjoittaa tekstin laatikkoon suoraan, ilman
// Päätteen wrangler-komentoa. POST /api/luin, runko { l, id, md } (teksti) tai { l, id, m } (merkinnät). Pitkä laatikon koodi on itse avain
// (Latomon Arvo antaa noin 2^48:n joukosta arvotun virkkeen, luin/laatikkolause.js): sitä ei voi arvata, joten jokainen kirjoittaa vain omaan laatikkoonsa,
// eikä uusi käyttäjä tai laite tarvitse salaisuutta workeriin. Lyhyellä koodilla voi vain lukea; Luin, Latomo ja lisäosa
// eivät 9.11.2026 alkaen hyväksy uutta alle 24 merkin koodia (luin/posti.js), joten vain vanha lyhyt koodi on lukukoodi.
// Kirjoitukset rajataan Durable Objectin laskurilla (LuinRaja, alla). Avain, metatieto
// ja vanheneminen ovat samat kuin komennon kv:key put -kirjoituksessa.
const LUIN_TTL = 30 * 24 * 3600;
const LUIN_MD_MAX = 5 * 1024 * 1024;
const LUIN_KIRJOITUS_MIN = 24;
// Merkintäposti (käyttäjän pyyntö 9.11.2026): Luin ja Latomo lähettävät tekstin merkinnät (alleviivaukset, kirjaukset,
// kirjanmerkit, lukukohta) JSONina avaimella "luinm:<laatikko>:<tekstin tunnus>", erillään teksteistä, jotta vanha Luin ei
// lue niitä teksteiksi. Yhdistäminen tehdään selaimessa ennen lähetystä (luin/posti.js); worker vain säilyttää. Merkinnät
// ovat pieniä ja ne halutaan säilyttää pitkään, koska laite voi olla käyttämättä kuukausia.
const LUIN_MERK_TTL = 365 * 24 * 3600;
const LUIN_MERK_MAX = 1024 * 1024;

// Rajoitin (käyttäjän valinta 9.11.2026): Durable Object LuinRaja (sidonta LUIN_LASKURI, wrangler.toml) on yksi
// yhteinen laskuri kaikille pyynnöille, joten raja pitää. Ensin kokeiltiin Cloudflaren ratelimit-sidontaa (wrangler 3:n
// unsafe-muoto) ja isolaatin muistia: kumpikin päästi Macilta 25 pyyntöä minuutissa läpi. Kaksi rajaa:
// - osoitekohtainen: LUIN_RAJA_MAARA POST-pyyntöä minuutissa, myös virheelliset (roskan pommittaja pysähtyy);
// - päiväraja: LUIN_PAIVA_MAX todellista KV-kirjoitusta UTC-päivässä, vaikka osoite vaihtuisi. Ilmaistason KV antaa
//   1000 kirjoitusta päivässä (nollautuu 00 UTC); loput jäävät Keikkaloihtimelle ja muulle.
// Jos laskuri puuttuu tai ei vastaa, kirjoitus päästetään läpi (lähettäminen ei saa rikkoutua suojan takia).
// Otsake X-Luin-Raja: laskuri / ei-laskuria, ja 429:ssä syy (osoite / paiva).
const LUIN_RAJA_MAARA = 20;
const LUIN_RAJA_JAKSO = 60 * 1000;
const LUIN_PAIVA_MAX = 500;

export class LuinRaja {
  constructor(state) {
    this.state = state;
    this.osoitteet = new Map();
  }
  // Sama luokka palvelee muitakin kirjoituksia omina olioinaan (idFromName), jolloin rajat tulevat pyynnössä.
  async fetch(req) {
    const { laji, ip, maara = LUIN_RAJA_MAARA, paivaMax = LUIN_PAIVA_MAX } = await req.json();
    const nyt = Date.now();
    if (laji === "osoite") {
      const ajat = (this.osoitteet.get(ip) || []).filter((t) => nyt - t < LUIN_RAJA_JAKSO);
      const ok = ajat.length < maara;
      if (ok) ajat.push(nyt);
      this.osoitteet.set(ip, ajat);
      if (this.osoitteet.size > 5000) {
        for (const [k, v] of this.osoitteet) if (!v.length || nyt - v[v.length - 1] >= LUIN_RAJA_JAKSO) this.osoitteet.delete(k);
      }
      return Response.json({ ok });
    }
    const paiva = new Date(nyt).toISOString().slice(0, 10);
    let p = await this.state.storage.get("paiva");
    if (!p || p.d !== paiva) p = { d: paiva, n: 0 };
    if (p.n >= paivaMax) return Response.json({ ok: false, n: p.n });
    p.n++;
    await this.state.storage.put("paiva", p);
    return Response.json({ ok: true, n: p.n });
  }
}

async function luinLaskuri(env, laji, ip, olio = "luin", rajat = {}) {
  if (!env.LUIN_LASKURI) return true;
  try {
    const obj = env.LUIN_LASKURI.get(env.LUIN_LASKURI.idFromName(olio));
    const r = await obj.fetch("https://luin-raja/", { method: "POST", body: JSON.stringify({ laji, ip, ...rajat }) });
    return !!(await r.json()).ok;
  } catch (e) {
    logEvent("luin_raja_error", { laji });
    return true;
  }
}

async function handleLuinPost(req, env) {
  const vastaus = await luinKirjoita(req, env);
  const headers = new Headers(vastaus.headers);
  headers.set("X-Luin-Raja", (env.LUIN_LASKURI ? "laskuri" : "ei-laskuria") + (vastaus.pysaytti ? "; " + vastaus.pysaytti : ""));
  return new Response(vastaus.body, { status: vastaus.status, headers });
}

async function luinKirjoita(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "tuntematon";
  if (!(await luinLaskuri(env, "osoite", ip))) {
    logEvent("luin_post_rate_limited", { by: "address" });
    return Object.assign(errorResponse("rate_limited", 429), { pysaytti: "osoite" });
  }
  let body;
  try { body = await req.json(); } catch (e) { return errorResponse("bad_payload", 400); }
  const box = String((body && body.l) || "").trim().toLowerCase();
  const id = String((body && body.id) || "").trim().toLowerCase();
  const md = body && typeof body.md === "string" ? body.md : "";
  if (!LUIN_BOX_RE.test(box) || !LUIN_ID_RE.test(id)) {
    logEvent("luin_bad_key");
    return errorResponse("bad_key", 400);
  }
  if (box.length < LUIN_KIRJOITUS_MIN) {
    logEvent("luin_post_short_key");
    return errorResponse("short_key", 403);
  }
  // Merkintäpaketti on posti.js:n paketti (v: 1); muu olio korvaisi laatikon merkinnät. Teksti ja merkinnät eivät kulje samassa
  // pyynnössä (merkinnät tallentuisivat ja teksti putoaisi hiljaa).
  const merk = body && body.m && typeof body.m === "object" && !Array.isArray(body.m) && body.m.v === 1 ? JSON.stringify(body.m) : "";
  if (!merk && !md.trim() || merk && md.trim()) return errorResponse("bad_payload", 400);
  if (md.length > LUIN_MD_MAX || merk.length > LUIN_MERK_MAX) return errorResponse("too_large", 413);
  if (!env.LOCATIONS || typeof env.LOCATIONS.put !== "function") {
    logEvent("kv_error", { reason: "missing_binding" });
    return errorResponse("bad_payload", 500);
  }
  if (!(await luinLaskuri(env, "paiva", ip))) {
    logEvent("luin_post_daily_limit");
    return Object.assign(errorResponse("daily_limit", 429), { pysaytti: "paiva" });
  }
  const t = Date.now();
  // KV:n virhe (tila täynnä, avainkohtainen kirjoitusraja) on palvelimen vika eikä pyynnön: 502, ei yleistä 400:aa.
  // Ei 503: Latomo tulkitsee sen vanhaksi workeriksi.
  try {
    if (merk) await env.LOCATIONS.put(`luinm:${box}:${id}`, merk, { metadata: { t }, expirationTtl: LUIN_MERK_TTL });
    else await env.LOCATIONS.put(`luin:${box}:${id}`, md, { metadata: { t }, expirationTtl: LUIN_TTL });
  } catch (e) {
    logEvent("kv_error", { reason: "put" });
    return errorResponse("kv_error", 502);
  }
  if (merk) {
    logEvent("luin_merk_post_200", { bytes: merk.length });
    return jsonResponse({ ok: true, id, t }, { headers: { "Cache-Control": "no-store" } });
  }
  logEvent("luin_post_200", { bytes: md.length });
  return jsonResponse({ ok: true, id, t }, { headers: { "Cache-Control": "no-store" } });
}

async function handleLuin(req, env) {
  if (req.method === "POST") return handleLuinPost(req, env);
  const url = new URL(req.url);
  const box = (url.searchParams.get("l") || "").trim().toLowerCase();
  const id = (url.searchParams.get("id") || "").trim().toLowerCase();
  const m = url.searchParams.get("m") === "1";

  if (!LUIN_BOX_RE.test(box) || (id && !LUIN_ID_RE.test(id))) {
    logEvent("luin_bad_key");
    return errorResponse("bad_key", 400);
  }
  if (!env.LOCATIONS || typeof env.LOCATIONS.list !== "function") {
    logEvent("kv_error", { reason: "missing_binding" });
    return errorResponse("bad_payload", 500);
  }

  const prefix = `luin:${box}:`, mPrefix = `luinm:${box}:`;
  if (id && m) {
    const json = await env.LOCATIONS.get(mPrefix + id);
    if (json == null) {
      logEvent("luin_merk_not_found");
      return errorResponse("not_found", 404);
    }
    logEvent("luin_merk_200", { bytes: json.length });
    return new Response(json, {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (id) {
    const md = await env.LOCATIONS.get(prefix + id);
    if (md == null) {
      logEvent("luin_not_found");
      return errorResponse("not_found", 404);
    }
    logEvent("luin_200", { bytes: md.length });
    return new Response(md, {
      headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const aika = (k) => (k.metadata && Number.isFinite(Number(k.metadata.t)) ? Number(k.metadata.t) : 0);
  const [listed, mListed] = await Promise.all([
    // 1000 on KV:n suurin sivu: sama yksi listaus kumpaakin kohden, mutta yli 200 avaimen laatikko (vuoden merkinnät, roskapalaute)
    // ei enää katkea hiljaa aakkosjärjestyksen puoliväliin.
    env.LOCATIONS.list({ prefix, limit: 1000 }),
    env.LOCATIONS.list({ prefix: mPrefix, limit: 1000 }),
  ]);
  const texts = listed.keys.map((k) => ({ id: k.name.slice(prefix.length), t: aika(k) }));
  const merk = mListed.keys.map((k) => ({ id: k.name.slice(mPrefix.length), t: aika(k) }));
  logEvent("luin_list", { n: texts.length, m: merk.length });
  return jsonResponse({ v: 1, texts, merk }, { headers: { "Cache-Control": "no-store" } });
}

// Palaute (käyttäjän pyyntö 10.11.2026, luin/palaute.html): kenttinä nimi, sähköposti ja viesti (vain viesti pakollinen).
// POST /api/palaute, runko { nimi, sposti, viesti, mista, ansa }. Viesti toimitetaan kehittäjän postilaatikkoon tekstinä
// (luin:<PALAUTE_LAATIKKO>:palaute-<aika>), joten se kantautuu Luinin lukulistaan kuin Postihuilun teksti; sähköpostia ei
// tarvita. PALAUTE_LAATIKKO on workerin salaisuus (wrangler secret put), ei repossa. Ilman sitä vastaus on 503
// not_configured. Sama laskuri kuin postilla (osoitekohtainen minuuttiraja ja päiväraja). ansa on piilokenttä: botti
// täyttää sen, ihminen ei; täytetty kuitataan onnistuneeksi, mutta mitään ei tallenneta.
const PALAUTE_MAX = { nimi: 200, sposti: 200, viesti: 10000, mista: 200 };
const PALAUTE_SPOSTI_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function handlePalaute(req, env) {
  if (req.method !== "POST") return errorResponse("bad_method", 405);
  const ip = req.headers.get("CF-Connecting-IP") || "tuntematon";
  if (!(await luinLaskuri(env, "osoite", ip))) return errorResponse("rate_limited", 429);
  let body;
  try { body = await req.json(); } catch (e) { return errorResponse("bad_payload", 400); }
  const k = {};
  for (const n of Object.keys(PALAUTE_MAX)) k[n] = String((body && body[n]) || "").replace(/\r\n?/g, "\n").trim();
  if (Object.keys(PALAUTE_MAX).some((n) => k[n].length > PALAUTE_MAX[n])) return errorResponse("too_large", 413);
  if (!k.viesti) return errorResponse("no_message", 400);
  if (k.sposti && !PALAUTE_SPOSTI_RE.test(k.sposti)) return errorResponse("bad_email", 400);
  if (body && body.ansa) { logEvent("palaute_ansa"); return jsonResponse({ ok: true }, { headers: { "Cache-Control": "no-store" } }); }
  const box = String(env.PALAUTE_LAATIKKO || "").trim().toLowerCase();
  if (!LUIN_BOX_RE.test(box) || box.length < LUIN_KIRJOITUS_MIN || !env.LOCATIONS || typeof env.LOCATIONS.put !== "function") {
    logEvent("palaute_not_configured");
    return errorResponse("not_configured", 503);
  }
  if (!(await luinLaskuri(env, "paiva", ip))) return errorResponse("daily_limit", 429);
  const t = Date.now();
  // Suomen aika otsikkoon (Luinin lukulistassa näkyy otsikko); rivinvaihdot ja Markdownin otsikkomerkit pois kentistä.
  // Kellonaika aina HH:MM (käyttäjä 19.11.2026); fi-FI antaisi pisteen.
  const osat = Object.fromEntries(new Intl.DateTimeFormat("fi-FI", { timeZone: "Europe/Helsinki", day: "numeric", month: "numeric",
    year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(t)).map((o) => [o.type, o.value]));
  const aika = osat.day + "." + osat.month + "." + osat.year + " klo " + osat.hour.padStart(2, "0") + ":" + osat.minute;
  const rivi = (x) => x.replace(/\s+/g, " ").replace(/^[#>*\-+\s]+/, "");
  const md = "# Palaute: " + (rivi(k.nimi) || rivi(k.sposti) || "nimetön") + "\n\n" +
    [k.nimi && "Nimi: " + rivi(k.nimi), k.sposti && "Sähköposti: " + rivi(k.sposti), "Lähetetty " + aika,
      k.mista && "Sivulta: " + rivi(k.mista)].filter(Boolean).join("  \n") + "\n\n## Viesti\n\n" + k.viesti + "\n";
  // Satunnainen pääte: samalla millisekunnilla tullut toinen palaute korvasi ensimmäisen.
  const id = "palaute-" + t.toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  await env.LOCATIONS.put(`luin:${box}:${id}`, md, { metadata: { t }, expirationTtl: LUIN_TTL });
  logEvent("palaute_200", { bytes: md.length });
  return jsonResponse({ ok: true, t }, { headers: { "Cache-Control": "no-store" } });
}

// ---- Luinin nouto ------------------------------------------------------
// Lukemiston (luin/sivustot.html) otsikkohaun osuma avautuu lukimeen ilman Lukimeen-lisäosaa: Latomo (luin/nouto.js) hakee
// sivun tämän kautta ja leikkaa sen lisäosan leikkurilla selaimessa. Selain ei saa hakea toisen sivuston sivua itse (CORS).
// POST /api/nouto, runko on pelkkä osoite (text/plain, jolloin selain ei tee esikyselyä). Osoite kulkee rungossa eikä URL:ssa,
// jotta se ei jää pyyntölokeihin; tätä reittiä ei lokiteta. Vain luettelon palvelimet (NOUTO_LISTA, luettelon julkaisun
// tuote) ja vain tekstiä: tämä ei ole avoin välityspalvelin. Uudelleenohjauksen kohdekin tarkistetaan. Vastaus on sivun tavut
// sellaisinaan alkuperäisellä Content-Typellä (merkistö), ja X-Luin-Osoite kertoo lopullisen osoitteen. Virheet JSONina:
// not_listed 403, upstream 502 (kentässä status), challenge 502 (robottitarkistus otsakkeista, kentissä status ja tarkistus; sitä ei
// kierretä), too_large 413, not_text 415. Palvelin www.-etuliitteellä ja ilman on sama
// (www.accesstoinsight.org ohjaa paljaaseen). Ohjausketjun aikana asetetut evästeet lähetetään ketjun seuraaville pyynnöille
// kuten selain (OJS asettaa kielievästeen ja ohjaa samaan osoitteeseen); niitä ei säilytetä pyyntöjen välillä.
const NOUTO_LISTA = "https://ollijuutilainen.github.io/luin/hakemisto/palvelimet.txt";
const NOUTO_MAX = 30 * 1024 * 1024;
const NOUTO_UA = "Mozilla/5.0 (compatible; LuinNouto/1.0; +https://ollijuutilainen.github.io/luin/sivustot.html)";
const NOUTO_TEKSTI = /^(text\/|application\/(xhtml\+xml|xml|json|ld\+json|rss\+xml|atom\+xml|tei\+xml)\b)/i;
let noutoPalvelimet = null;
let noutoHaettu = 0;

async function noutoSallitut() {
  if (noutoPalvelimet && Date.now() - noutoHaettu < 600000) return noutoPalvelimet;
  try {
    const r = await fetch(NOUTO_LISTA, { cf: { cacheTtl: 600 } });
    if (!r.ok) throw new Error("lista " + r.status);
    const t = await r.text();
    noutoPalvelimet = new Set(t.split("\n").map((s) => s.trim().toLowerCase()).filter((s) => s && !s.startsWith("#")));
    noutoHaettu = Date.now();
  } catch (e) {
    if (!noutoPalvelimet) throw e;
  }
  return noutoPalvelimet;
}

function noutoSallittu(sallitut, isanta) {
  const h = isanta.toLowerCase();
  return sallitut.has(h) || sallitut.has(h.startsWith("www.") ? h.slice(4) : "www." + h);
}

function noutoEvasteet(res, purkki) {
  const h = res.headers;
  const rivit = typeof h.getSetCookie === "function" ? h.getSetCookie() : typeof h.getAll === "function" ? h.getAll("set-cookie") : [];
  for (const r of rivit) {
    const m = /^\s*([^=;\s]+)=([^;]*)/.exec(r);
    if (m) purkki.set(m[1], m[2]);
  }
}

// Robottitarkistus vastauksen otsakkeista: Cloudflare (cf-mitigated: challenge) ja AWS WAF (x-amzn-waf-action). Sivun sisällöstä
// tunnistaa luin/nouto.js (Anubis vastaa 200:lla).
function noutoTarkistus(res) {
  if ((res.headers.get("cf-mitigated") || "").toLowerCase() === "challenge") return "Cloudflare";
  if (/^(challenge|captcha)$/i.test(res.headers.get("x-amzn-waf-action") || "")) return "AWS WAF";
  return "";
}

function noutoOsoite(s) {
  let u;
  try { u = new URL(String(s || "").trim()); } catch (e) { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && u.port !== "80" && u.port !== "443")) return null;
  u.hash = "";
  return u;
}

async function handleNouto(req) {
  if (req.method !== "POST") return errorResponse("bad_method", 405);
  const alku = noutoOsoite(await req.text());
  if (!alku) return errorResponse("bad_url", 400);
  let sallitut;
  try { sallitut = await noutoSallitut(); } catch (e) { return errorResponse("no_list", 503); }
  let osoite = alku, res = null;
  const purkki = new Map();
  for (let i = 0; i < 6; i++) {
    if (!noutoSallittu(sallitut, osoite.hostname)) return errorResponse("not_listed", 403);
    const otsakkeet = { "User-Agent": NOUTO_UA, "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "fi,en;q=0.8" };
    if (purkki.size) otsakkeet.Cookie = [...purkki].map(([k, v]) => k + "=" + v).join("; ");
    try {
      res = await fetch(osoite.href, { redirect: "manual", headers: otsakkeet });
    } catch (e) {
      return jsonResponse({ error: "upstream", status: 0 }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }
    const seuraava = res.status >= 300 && res.status < 400 && res.headers.get("location");
    if (!seuraava) break;
    noutoEvasteet(res, purkki);
    osoite = noutoOsoite(new URL(seuraava, osoite).href);
    if (!osoite) return errorResponse("bad_url", 400);
    res = null;
  }
  if (!res) return errorResponse("redirects", 502);
  const tarkistus = noutoTarkistus(res);
  if (tarkistus) return jsonResponse({ error: "challenge", status: res.status, tarkistus }, { status: 502, headers: { "Cache-Control": "no-store" } });
  if (!res.ok) return jsonResponse({ error: "upstream", status: res.status }, { status: 502, headers: { "Cache-Control": "no-store" } });
  const tyyppi = res.headers.get("content-type") || "";
  if (tyyppi && !NOUTO_TEKSTI.test(tyyppi)) return errorResponse("not_text", 415);
  if (+(res.headers.get("content-length") || 0) > NOUTO_MAX) return errorResponse("too_large", 413);
  // Pituudeton vastaus katkaistaan rajalla (virhe kesken rungon).
  let n = 0;
  const raja = new TransformStream({
    transform(pala, ohjain) {
      n += pala.byteLength;
      if (n > NOUTO_MAX) ohjain.error(new Error("too_large")); else ohjain.enqueue(pala);
    },
  });
  return new Response(res.body ? res.body.pipeThrough(raja) : null, {
    status: 200,
    headers: {
      "Content-Type": tyyppi || "text/html",
      "X-Luin-Osoite": osoite.href,
      "Access-Control-Expose-Headers": "X-Luin-Osoite",
      "Cache-Control": "no-store",
    },
  });
}

// ---- Lisäominaisuus: kansio soittolistana -----------------------------
// Tavallinen keikka (audio + tracks) ei käytä mitään tämän osion koodista.
//
// Keikaksi voi tallentaa audio-linkin ja biisilistan sijaan jaetun kansion
// linkin ({ title, folder }), Dropboxista tai Google Drivesta. Kansion
// äänitiedostot ovat kappaleita nimen mukaisessa (numero)järjestyksessä, ja
// jokainen alikansio on oma settinsä. Sisältö luetaan joka kerta, kun soitin
// avataan, joten kansioon lisätty tiedosto näkyy ilman uutta tallennusta.
// Käyttöönotto: soitin/kayttoonotto.html, liite.
//
// Dropbox: salaisuudet DROPBOX_APP_KEY, DROPBOX_APP_SECRET ja
// DROPBOX_REFRESH_TOKEN. Kansion pitää olla saman Dropbox-tilin omistama,
// jolle avain on tehty. Soittimelle annetaan Dropboxin tilapäiset suorat
// linkit (voimassa neljä tuntia), joten jokainen tiedosto maksaa pyynnön.
//
// Drive: salaisuus GOOGLE_API_KEY (Google Cloud -projektin API-avain, jossa
// Drive API on päällä). Kansion pitää olla jaettu "kaikki, joilla on linkki";
// kenen Drivessa se on, ei ole väliä. Tiedostojen linkit muodostetaan
// tunnisteista, joten ne eivät vanhene eikä avain päädy soittimelle.
const DROPBOX_FOLDER_RE = /^https:\/\/(?:www\.)?dropbox\.com\/(?:scl\/fo|sh)\/[^\s]+$/;
const DRIVE_FOLDER_RE = /^https:\/\/drive\.google\.com\/drive\/folders\/([A-Za-z0-9_-]{10,})(?:\?resourcekey=([A-Za-z0-9_-]+))?$/;
const FOLDER_RE = { test: (s) => DROPBOX_FOLDER_RE.test(s) || DRIVE_FOLDER_RE.test(s) };
const AUDIO_EXT_RE = /\.(mp3|m4a|mp4|aac|wav|flac|ogg|oga|opus|webm)$/i;
// Ilmaistasolla workerilla on 50 ulkoista pyyntöä kutsua kohden. Dropboxissa
// kuluu yksi kullekin tiedostolle ja muutama avaimelle ja listaukselle.
// Sama raja Drivelle, jotta ohje on yksi; soitin myös mittaa jokaisen
// tiedoston keston avautuessaan.
const MAX_FOLDER_FILES = 44;
const MAX_SUBFOLDERS = 20;

function folderError(code, detail) {
  const err = new Error(code);
  err.code = code;
  if (detail) err.detail = String(detail).slice(0, 300);
  return err;
}

// "01 - Nimi.mp3" → "Nimi". Pelkästä numerosta koostuva nimi jää ennalleen.
function fileTitle(name) {
  const base = name.replace(/\.[^.]+$/, "").replace(/_/g, " ").trim();
  const stripped = base.replace(/^\d+\s*[-.)–—:]?\s+|^\d+\s*[-.)–—:]\s*/, "").trim();
  return stripped || base;
}

// Alikansion nimestä setin otsikko: "2 Encore" → "(Encore)", "(+)" pysyy.
// Pelkkä numero → ei omaa otsikkoa, soitin numeroi (i), (ii) …
function setTitle(name) {
  const t = fileTitle(name + ".x");
  if (/^\d*$/.test(t)) return "";
  return /^\(.+\)$/.test(t) ? t : `(${t})`;
}

const byName = (a, b) => a.name.localeCompare(b.name, "fi", { numeric: true, sensitivity: "base" });
const isAudioName = (name) => AUDIO_EXT_RE.test(name) && !name.startsWith(".");

// Kansion laji: mitkä tiedostot kelpaavat ja miten tiedoston ja alikansion nimi
// näytetään. Kansiokeikka (SOITIN_KANSIO) on oletus; VideoKoti (viideo/) käyttää
// samoja Dropbox- ja Drive-funktioita omalla lajillaan.
const SOITIN_KANSIO = {
  isName: isAudioName,
  isDriveType: (mime) => mime.startsWith("audio/"),
  fileTitle,
  setTitle,
};

// VideoKoti: vain .mp4. Alusta poistetaan 1–3-numeroinen järjestysnumero
// erottimineen ("2 Kesä" → "Kesä", "01 - Joulu" → "Joulu"), mutta vuosiluku ja
// päiväys jäävät ("1992", "1992 Joulu", "14.7.1992 Mökki"), koska sivun
// aikajana lukee ne nimestä. Alikansion nimeä ei laiteta sulkuihin.
const isMp4Name = (name) => /\.mp4$/i.test(name) && !name.startsWith(".");

function viideoName(name) {
  const t = name.trim();
  return t.replace(/^\d{1,3}(?:\s*[-.)–—:]\s*(?=\D)|\s+(?=\S))/, "").trim() || t;
}

// VideoKoti tallentaa koko kansion laitteelle (selaimen levytallennus). Sen avaimeksi tarvitaan tiedoston sisällön
// tunniste, joka ei muutu linkin vanhetessa eikä nimen vaihtuessa: Dropboxin content_hash tai Driven md5Checksum.
// size on tilan tarkistusta ja koko kansion latauspalkkia varten.
const VIIDEO_KANSIO = {
  isName: isMp4Name,
  isDriveType: () => false,
  fileTitle: (name) => viideoName(name.replace(/\.[^.]+$/, "").replace(/_/g, " ")),
  setTitle: viideoName,
  fileInfo: (file) => {
    const o = {};
    const hash = file.content_hash ? "d" + file.content_hash : file.md5Checksum ? "g" + file.md5Checksum : "";
    if (/^[a-z0-9]{8,80}$/i.test(hash)) o.key = hash;
    const size = Number(file.size);
    if (Number.isFinite(size) && size > 0) o.size = size;
    return o;
  },
};

// Yhteinen järjestys molemmille: juuren tiedostot ovat ensimmäinen setti,
// sitten alikansiot nimen mukaan. rootFiles: [{ name, ... }],
// subFolders: [{ name, files: [{ name, ... }] }]. Palauttaa kappalelistan,
// jossa tiedoston omat kentät ovat mukana (file).
function folderTracks(rootFiles, subFolders, kind = SOITIN_KANSIO) {
  const groups = [];
  if (rootFiles.length) groups.push({ name: "", files: rootFiles.slice().sort(byName) });
  subFolders
    .filter((f) => f.files.length && f.name)
    .sort(byName)
    .forEach((f) => groups.push({ name: kind.setTitle(f.name), files: f.files.slice().sort(byName) }));

  const list = [];
  groups.forEach((g, gi) => {
    g.files.forEach((file, fi) => {
      const o = { title: kind.fileTitle(file.name).slice(0, 200), file };
      if (fi === 0 && gi > 0) o.set = true;
      if (fi === 0 && g.name) o.name = g.name.slice(0, 80);
      list.push(o);
    });
  });
  if (!list.length) throw folderError("folder_empty");
  if (list.length > MAX_FOLDER_FILES) throw folderError("too_many_files", list.length);
  return list;
}

function toPlayerFiles(list, urls, kind = SOITIN_KANSIO) {
  return list.map((f, i) => {
    const o = { title: f.title, url: urls[i] };
    if (f.set) o.set = true;
    if (f.name) o.name = f.name;
    if (kind.fileInfo) Object.assign(o, kind.fileInfo(f.file));
    return o;
  });
}

function folderFiles(folderUrl, env, origin, kind = SOITIN_KANSIO) {
  return DRIVE_FOLDER_RE.test(folderUrl) ? driveFolderFiles(folderUrl, env, origin, kind)
    : dropboxFolderFiles(folderUrl, env, kind);
}

// Virhekoodi, jolla avaimet puuttuvat, on palvelimen oma vika (500); muut
// ovat ulkoisen palvelun vastauksia (502).
function folderErrorStatus(code) {
  return /_not_configured$/.test(code) ? 500 : 502;
}

// -- Dropbox --

let dropboxToken = null; // { token, exp } – säilyy saman isolaatin kutsujen yli

async function dropboxAccessToken(env) {
  if (!env.DROPBOX_APP_KEY || !env.DROPBOX_APP_SECRET || !env.DROPBOX_REFRESH_TOKEN) {
    throw folderError("dropbox_not_configured");
  }
  if (dropboxToken && dropboxToken.exp > Date.now()) return dropboxToken.token;
  const res = await fetch("https://api.dropboxapi.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: env.DROPBOX_REFRESH_TOKEN,
      client_id: env.DROPBOX_APP_KEY,
      client_secret: env.DROPBOX_APP_SECRET,
    }),
  });
  if (!res.ok) throw folderError("dropbox_auth", await res.text());
  const data = await res.json();
  if (!data || typeof data.access_token !== "string") throw folderError("dropbox_auth", "no access_token");
  // Varmuusmarginaali, ettei vanhenevaa avainta käytetä kesken kutsun.
  const ttl = Math.max(60, (Number(data.expires_in) || 14400) - 300);
  dropboxToken = { token: data.access_token, exp: Date.now() + ttl * 1000 };
  return dropboxToken.token;
}

async function dropboxRpc(token, endpoint, body) {
  const res = await fetch(`https://api.dropboxapi.com/2/${endpoint}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    if (res.status === 401) dropboxToken = null;
    const notFound = res.status === 409 && /not_found|shared_link_access_denied|shared_link_not_found/.test(text);
    throw folderError(res.status === 401 ? "dropbox_auth" : notFound ? "folder_not_found" : "dropbox_error",
      `${endpoint} ${res.status} ${text}`);
  }
  return JSON.parse(text);
}

async function dropboxFolderFiles(folderUrl, env, kind = SOITIN_KANSIO) {
  const token = await dropboxAccessToken(env);
  const meta = await dropboxRpc(token, "sharing/get_shared_link_metadata", { url: folderUrl });
  if (!meta || meta[".tag"] !== "folder") throw folderError("not_a_folder");
  // path_lower on mukana vain, jos kansio on avaimen omistajan Dropboxissa.
  const root = meta.path_lower;
  if (typeof root !== "string" || !root) throw folderError("folder_not_owned");

  const entries = [];
  let page = await dropboxRpc(token, "files/list_folder", { path: root, recursive: true, limit: 2000 });
  entries.push(...page.entries);
  for (let i = 0; page.has_more && i < 3; i++) {
    page = await dropboxRpc(token, "files/list_folder/continue", { cursor: page.cursor });
    entries.push(...page.entries);
  }

  // Syvemmät kansiot ja lajiin kuulumattomat tiedostot ohitetaan.
  const rootFiles = [];
  const subFolders = new Map(); // path_lower → { name, files }
  for (const e of entries) {
    if (typeof e.path_lower !== "string" || !e.path_lower.startsWith(root + "/")) continue;
    const parts = e.path_lower.slice(root.length + 1).split("/");
    if (e[".tag"] === "folder" && parts.length === 1) {
      const f = subFolders.get(e.path_lower) || { files: [] };
      f.name = e.name;
      subFolders.set(e.path_lower, f);
    } else if (e[".tag"] === "file" && kind.isName(e.name)) {
      if (parts.length === 1) rootFiles.push(e);
      else if (parts.length === 2) {
        const key = `${root}/${parts[0]}`;
        const f = subFolders.get(key) || { files: [] };
        f.files.push(e);
        subFolders.set(key, f);
      }
    }
  }

  const list = folderTracks(rootFiles, [...subFolders.values()], kind);
  const links = await Promise.all(list.map((f) =>
    dropboxRpc(token, "files/get_temporary_link", { path: f.file.path_lower })));
  return toPlayerFiles(list, links.map((l) => l.link), kind);
}

// Käyttöönoton tarkistus: /api/dropbox vastaa {"ok":true}, kun salaisuudet
// ovat paikallaan ja Dropbox hyväksyy ne. Mitään tiedostoja ei lueta.
async function dropboxCheck(env) {
  dropboxToken = null;
  await dropboxAccessToken(env);
}

// -- Google Drive --

const DRIVE_API = "https://www.googleapis.com/drive/v3/files";
const DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder";

// Driven virhevastaus koodiksi. Väärä avain: 400 + API_KEY_INVALID (todettu).
// Rajapinta pois päältä: 403 + SERVICE_DISABLED / accessNotConfigured.
// Kansio, jota ei ole jaettu kaikille linkin saaneille, näkyy avaimelle 404:nä.
async function driveGet(path, params, key, resourceKeys) {
  const qs = new URLSearchParams({ ...params, key, supportsAllDrives: "true" });
  const headers = resourceKeys.length ? { "X-Goog-Drive-Resource-Keys": resourceKeys.join(",") } : {};
  const res = await fetch(`${DRIVE_API}${path}?${qs}`, { headers });
  const text = await res.text();
  if (!res.ok) {
    const code = /API_KEY_INVALID|API key not valid/.test(text) ? "drive_key_invalid"
      : /SERVICE_DISABLED|accessNotConfigured|has not been used/.test(text) ? "drive_api_disabled"
      : res.status === 404 ? "folder_not_found"
      : "drive_error";
    throw folderError(code, `${path} ${res.status} ${text}`);
  }
  return JSON.parse(text);
}

async function driveChildren(folderId, key, resourceKeys) {
  const files = [];
  let pageToken = "";
  for (let i = 0; i < 3; i++) {
    const params = {
      q: `'${folderId}' in parents and trashed = false`,
      fields: "nextPageToken,files(id,name,mimeType,resourceKey,size,md5Checksum)",
      pageSize: "1000",
      includeItemsFromAllDrives: "true",
    };
    if (pageToken) params.pageToken = pageToken;
    const page = await driveGet("", params, key, resourceKeys);
    files.push(...(page.files || []));
    if (!page.nextPageToken) break;
    pageToken = page.nextPageToken;
  }
  return files;
}

// Soitin hakee Drive-tiedostot tämän workerin kautta (ks. Drive-tiedoston
// välitys), samoin kuin yhden tiedoston keikan Drive-linkin.
function driveFileUrl(file, origin) {
  return `${origin}/api/drive-file?id=${encodeURIComponent(file.id)}` +
    (file.resourceKey ? `&rk=${encodeURIComponent(file.resourceKey)}` : "");
}

const isDriveFile = (kind) => (f) => f.mimeType !== DRIVE_FOLDER_MIME &&
  (kind.isName(f.name) || (typeof f.mimeType === "string" && kind.isDriveType(f.mimeType)));

async function driveFolderFiles(folderUrl, env, origin, kind = SOITIN_KANSIO) {
  const isFile = isDriveFile(kind);
  const key = env.GOOGLE_API_KEY;
  if (!key) throw folderError("drive_not_configured");
  const m = DRIVE_FOLDER_RE.exec(folderUrl);
  const rootId = m[1];
  const rk = m[2] ? [`${rootId}/${m[2]}`] : [];

  const meta = await driveGet(`/${rootId}`, { fields: "id,name,mimeType" }, key, rk);
  if (!meta || meta.mimeType !== DRIVE_FOLDER_MIME) throw folderError("not_a_folder");

  const children = await driveChildren(rootId, key, rk);
  const rootFiles = children.filter(isFile);
  const folders = children.filter((f) => f.mimeType === DRIVE_FOLDER_MIME).sort(byName).slice(0, MAX_SUBFOLDERS);
  const subFolders = await Promise.all(folders.map(async (f) => {
    const keys = f.resourceKey ? rk.concat(`${f.id}/${f.resourceKey}`) : rk;
    const files = (await driveChildren(f.id, key, keys)).filter(isFile);
    return { name: f.name, files };
  }));

  const list = folderTracks(rootFiles, subFolders, kind);
  return toPlayerFiles(list, list.map((f) => driveFileUrl(f.file, origin)), kind);
}

// Käyttöönoton tarkistus: /api/drive. Kysytään olematonta tiedostoa: kelvollinen
// avain saa vastaukseksi 404, väärä avain 400 ja pois päältä oleva Drive API 403.
async function driveCheck(env) {
  if (!env.GOOGLE_API_KEY) throw folderError("drive_not_configured");
  try {
    await driveGet("/soitin-tarkistus-0000000000", { fields: "id" }, env.GOOGLE_API_KEY, []);
  } catch (err) {
    if (err.code !== "folder_not_found") throw err;
  }
}

async function handleFolderCheck(check, env) {
  try {
    await check(env);
    return jsonResponse({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const code = err && err.code ? err.code : "folder_error";
    logEvent("folder_check", { code, detail: err && err.detail });
    return errorResponse(code, folderErrorStatus(code));
  }
}

// ---- Drive-tiedoston välitys ------------------------------------------
// Google palauttaa Driven latauslinkistä 403:n, kun selain hakee sen toiselta
// sivustolta (otsake Sec-Fetch-Site: cross-site, mitattu 14.10.2026). Siksi
// soitin hakee Drive-äänitiedoston tämän reitin kautta: worker hakee tiedoston
// ilman selaimen otsakkeita ja välittää kelauksen (Range) sellaisenaan.
// Vain äänitiedostot kelpaavat, jottei reitti ole yleinen välityspalvelu.
// Dropbox-linkit ja tavallinen keikka eivät käytä tätä.
// VideoKodin latausnappi lisää &dl=1: vastaus tulee liitteenä (Driven oma
// Content-Disposition tiedostonimineen), jolloin selain tallentaa sen eikä toista.
// Ilman dl:ää vastaus on ennallaan.
const DRIVE_ID_RE = /^[A-Za-z0-9_-]{10,}$/;
const PASS_HEADERS = ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag"];

async function handleDriveFile(req) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";
  const rk = url.searchParams.get("rk") || "";
  const dl = url.searchParams.get("dl") === "1";
  if (!DRIVE_ID_RE.test(id) || (rk && !DRIVE_ID_RE.test(rk))) return errorResponse("bad_id", 400);

  const upstream = "https://drive.usercontent.google.com/download?id=" + encodeURIComponent(id) +
    "&export=download&confirm=t" + (rk ? "&resourcekey=" + encodeURIComponent(rk) : "");
  const headers = {};
  const range = req.headers.get("Range");
  if (range) headers.Range = range;
  const res = await fetch(upstream, { method: req.method === "HEAD" ? "HEAD" : "GET", headers });

  const type = (res.headers.get("content-type") || "").toLowerCase();
  if (!(res.status === 200 || res.status === 206 || res.status === 416)) {
    logEvent("drive_file_error", { status: res.status });
    return errorResponse(res.status === 404 ? "not_found" : "drive_file_error", res.status === 404 ? 404 : 502);
  }
  if (res.status !== 416 && !/^(audio\/|video\/mp4)/.test(type)) {
    logEvent("drive_file_type", { type });
    return errorResponse("not_audio", 415);
  }
  const out = new Headers();
  PASS_HEADERS.forEach((h) => { const v = res.headers.get(h); if (v) out.set(h, v); });
  if (dl) {
    const cd = res.headers.get("content-disposition") || "";
    out.set("Content-Disposition", /^attachment/i.test(cd) ? cd : 'attachment; filename="video.mp4"');
  }
  out.set("Cache-Control", "private, max-age=3600");
  return new Response(req.method === "HEAD" ? null : res.body, { status: res.status, headers: out });
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(vahti(env, controller.scheduledTime));
  },

  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    const acrHeaders = req.headers.get("Access-Control-Request-Headers") || "";
    const allowedOrigins = resolveAllowedOrigins(env);

    if (req.method === "OPTIONS") {
      return corsify(new Response(null, { status: 204 }), {
        origin,
        requestHeaders: acrHeaders,
        allowedOrigins,
      });
    }

    try {
      if (url.pathname === "/api/drive-file") {
        return corsify(await handleDriveFile(req), {
          origin,
          requestHeaders: acrHeaders,
          allowedOrigins,
        });
      }
      if (url.pathname === "/api/dropbox" || url.pathname === "/api/drive") {
        const check = url.pathname === "/api/drive" ? driveCheck : dropboxCheck;
        return corsify(await handleFolderCheck(check, env), {
          origin,
          requestHeaders: acrHeaders,
          allowedOrigins,
        });
      }
      if (url.pathname === "/api/viideo") {
        return corsify(await handleViideo(req, env), {
          origin,
          requestHeaders: acrHeaders,
          allowedOrigins,
        });
      }
      if (url.pathname === "/api/palaute") {
        return corsify(await handlePalaute(req, env), {
          origin,
          requestHeaders: acrHeaders,
          allowedOrigins,
        });
      }
      if (url.pathname === "/api/nouto") {
        return corsify(await handleNouto(req), {
          origin,
          requestHeaders: acrHeaders,
          allowedOrigins,
        });
      }
      if (url.pathname === "/api/luin") {
        return corsify(await handleLuin(req, env), {
          origin,
          requestHeaders: acrHeaders,
          allowedOrigins,
        });
      }
      if (url.pathname === "/api/avain") {
        return corsify(await handleAvain(req, env, allowedOrigins), {
          origin,
          requestHeaders: acrHeaders,
          allowedOrigins,
        });
      }
      if (url.pathname === "/api/loc" || url.pathname === "/api/gig") {
        const response = url.pathname === "/api/loc"
          ? (req.method === "POST" ? await handleLocCreate(req, env, allowedOrigins)
            : req.method === "PUT" ? await handleLocUpdate(req, env, allowedOrigins)
            : await handleLoc(req, env))
          : await handleGig(req, env);
        return corsify(response, {
          origin,
          requestHeaders: acrHeaders,
          allowedOrigins,
        });
      }
      return corsify(errorResponse("not_found", 404), {
        origin,
        requestHeaders: acrHeaders,
        allowedOrigins,
      });
    } catch (e) {
      return corsify(errorResponse("bad_request", 400), {
        origin,
        requestHeaders: acrHeaders,
        allowedOrigins,
      });
    }
  }
};
