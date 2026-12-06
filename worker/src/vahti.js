// Ilmaistason vahti: ajastettu ajo (wrangler.toml [triggers]) lukee edellisen UTC-vuorokauden käytön Cloudflaren
// GraphQL-analytiikasta koko tililtä (kaikki workerit) ja kirjaa Todoistiin tehtävän, kun jokin ilmaistason päiväraja
// on vähintään OSUUS täynnä. Ilmaistasolla raja ei laskuta vaan katkaisee toiminnon UTC-vuorokauden loppuun, joten tehtävä
// on ennakkovaroitus. Avoin vahtitehtävä päivitetään eikä uutta tehdä. Salaisuudet hallintapaneelissa (ei repoon):
// VAHTI_CF_TOKEN (API-token, oikeus Account Analytics: Read), VAHTI_TILI (tilin tunnus) ja VAHTI_TODOIST (Todoistin API-token).
// Ensimmäinen onnistunut ajo kirjaa kerran kuittaustehtävän, koska tavallisena päivänä vahti on hiljaa eikä hiljaisuudesta
// erota puuttuvaa salaisuutta. Kuittaus muistetaan KV-avaimella KUITATTU (yksi luenta ajoa kohden, yksi kirjoitus kerran).

export const OSUUS = 0.5;
export const TUNNUS = "Cloudflare-vahti";
export const KUITATTU = "vahti:kuitattu";

// Ilmaistason päivärajat (Cloudflaren hinnoittelusivut). Postihuilun laatikon haku tekee kaksi KV-listausta.
export const RAJAT = [
  { avain: "workers", nimi: "Workers-pyynnöt", raja: 100000 },
  { avain: "do", nimi: "Durable Objects -pyynnöt", raja: 100000 },
  { avain: "kv:read", nimi: "KV-luennat", raja: 100000 },
  { avain: "kv:write", nimi: "KV-kirjoitukset", raja: 1000 },
  { avain: "kv:delete", nimi: "KV-poistot", raja: 1000 },
  { avain: "kv:list", nimi: "KV-listaukset", raja: 1000 },
];

const GRAPHQL = "https://api.cloudflare.com/client/v4/graphql";
const TODOIST = "https://api.todoist.com/api/v1/tasks";

const KYSELY = `query Vahti($tili: string!, $alku: Time!, $loppu: Time!, $pv: Date!) {
  viewer {
    accounts(filter: { accountTag: $tili }) {
      workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $alku, datetime_leq: $loppu }) { sum { requests } }
      durableObjectsInvocationsAdaptiveGroups(limit: 10000, filter: { date_geq: $pv, date_leq: $pv }) { sum { requests } }
      kvOperationsAdaptiveGroups(limit: 10000, filter: { date_geq: $pv, date_leq: $pv }) { sum { requests } dimensions { actionType } }
    }
  }
}`;

// Edellinen UTC-vuorokausi ajohetkestä.
export function eilinen(nyt) {
  const d = new Date(nyt);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function suomeksi(pv) {
  const [v, k, p] = pv.split("-").map(Number);
  return `${p}.${k}.${v}`;
}

const summa = (rivit) => (rivit || []).reduce((s, r) => s + ((r.sum && r.sum.requests) || 0), 0);

// GraphQL-vastauksen tili → { workers, do, kv:read, … }.
export function luvut(tili) {
  const out = { workers: summa(tili.workersInvocationsAdaptive), do: summa(tili.durableObjectsInvocationsAdaptiveGroups) };
  for (const r of tili.kvOperationsAdaptiveGroups || []) {
    const laji = r.dimensions && r.dimensions.actionType;
    if (laji) out[`kv:${laji}`] = (out[`kv:${laji}`] || 0) + ((r.sum && r.sum.requests) || 0);
  }
  return out;
}

const pros = (n, raja) => `${Math.round((100 * n) / raja)} %`;
const luku = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// Rivit, jotka ylittävät osuuden, ja koko taulukko kuvaukseen.
export function arvioi(l, osuus = OSUUS) {
  const rivit = RAJAT.map((r) => ({ ...r, n: l[r.avain] || 0 }));
  return {
    yli: rivit.filter((r) => r.n >= r.raja * osuus),
    teksti: rivit.map((r) => `- ${r.nimi}: ${luku(r.n)} / ${luku(r.raja)} (${pros(r.n, r.raja)})`).join("\n"),
  };
}

async function haeLuvut(env, pv) {
  const res = await fetch(GRAPHQL, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.VAHTI_CF_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: KYSELY,
      variables: { tili: env.VAHTI_TILI, alku: `${pv}T00:00:00Z`, loppu: `${pv}T23:59:59Z`, pv },
    }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || (json.errors && json.errors.length)) {
    const syy = json && json.errors && json.errors.length ? json.errors.map((e) => e.message).join("; ") : `HTTP ${res.status}`;
    throw new Error(`analytiikka: ${syy}`);
  }
  const tili = json.data && json.data.viewer && json.data.viewer.accounts && json.data.viewer.accounts[0];
  if (!tili) throw new Error("analytiikka: tiliä ei löytynyt (VAHTI_TILI?)");
  return luvut(tili);
}

async function todoist(env, polku, init = {}) {
  const res = await fetch(TODOIST + polku, {
    ...init,
    headers: { Authorization: `Bearer ${env.VAHTI_TODOIST}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`todoist ${polku || "/"}: HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
}

// Avoin vahtitehtävä päivitetään, muuten luodaan uusi.
async function kirjaa(env, otsikko, kuvaus) {
  const haku = await todoist(env, `/filter?query=${encodeURIComponent(`search: ${TUNNUS}`)}`);
  const auki = ((haku && haku.results) || []).find((t) => t.content && t.content.startsWith(TUNNUS));
  if (auki) {
    await todoist(env, `/${auki.id}`, { method: "POST", body: JSON.stringify({ content: otsikko, description: kuvaus }) });
    return "päivitetty";
  }
  await todoist(env, "", { method: "POST", body: JSON.stringify({ content: otsikko, description: kuvaus }) });
  return "luotu";
}

export async function vahti(env, nyt = Date.now()) {
  const pv = eilinen(nyt);
  if (!env.VAHTI_TODOIST) {
    console.log("[vahti] VAHTI_TODOIST puuttuu");
    return { tila: "ei-todoistia" };
  }
  let l;
  try {
    if (!env.VAHTI_CF_TOKEN || !env.VAHTI_TILI) throw new Error("VAHTI_CF_TOKEN tai VAHTI_TILI puuttuu");
    l = await haeLuvut(env, pv);
  } catch (e) {
    console.log(`[vahti] ${e.message}`);
    const tapa = await kirjaa(env, `${TUNNUS}: lukuja ei saatu (${suomeksi(pv)})`,
      `Vahti ei saanut käyttölukuja: ${e.message}\n\nTarkista tusinasaa-workerin salaisuudet (Settings › Variables and Secrets).`);
    return { tila: "virhe", tapa, syy: e.message };
  }
  const { yli, teksti } = arvioi(l);
  console.log(`[vahti] ${pv} ${JSON.stringify(l)}`);
  const kv = env.LOCATIONS;
  const kuittaamatta = kv && !(await kv.get(KUITATTU));
  if (!yli.length) {
    if (!kuittaamatta) return { tila: "ok", luvut: l };
    const tapa = await kirjaa(env, `${TUNNUS} toimii (${suomeksi(pv)})`,
      `Vahti sai käyttöluvut ja yhteyden Todoistiin. Tästä eteenpäin se kirjaa tehtävän vain, kun jokin ilmaistason ` +
        `päiväraja on vähintään ${Math.round(OSUUS * 100)} % täynnä. Tämän tehtävän voi kuitata.\n\n` +
        `Edellisen UTC-vuorokauden (${suomeksi(pv)}) käyttö koko Cloudflare-tilillä:\n\n${teksti}`);
    await kv.put(KUITATTU, new Date(nyt).toISOString());
    return { tila: "kuitattu", tapa, luvut: l };
  }
  const tapa = await kirjaa(env,
    `${TUNNUS}: ${yli.map((r) => `${r.nimi} ${pros(r.n, r.raja)}`).join(", ")} ilmaisrajasta (${suomeksi(pv)})`,
    `Edellisen UTC-vuorokauden (${suomeksi(pv)}) käyttö koko Cloudflare-tilillä, ilmaistason päivärajat:\n\n${teksti}\n\n` +
      `Ilmaistasolla rajan ylitys katkaisee kyseisen toiminnon UTC-vuorokauden loppuun; maksullinen Workers-taso poistaa päivärajat.`);
  if (kuittaamatta) await kv.put(KUITATTU, new Date(nyt).toISOString());
  return { tila: "yli", tapa, luvut: l };
}
