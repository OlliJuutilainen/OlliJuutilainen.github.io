-- VideoKoti: Vie leikkauslista (Reaper 7, ReaScript Lua)
--
-- Lukee projektista regionit (b-palat) ja markkerit (a-portaat) ja kirjoittaa työkansioon leikkauslista.txt:n.
-- Myös Tuon harmaat ?-ehdokkaat ovat a-portaita: väärät ehdokkaat poistetaan Reaperissa. Ehdokas, joka on alle
-- REUNA ruudun päässä b:n alusta tai lopusta, jätetään pois (se on b:n raja eikä porras). Ruudut ovat levyn ruutuja (25/s) alusta; loppu-ruutu ei enää kuulu palaan.
-- Region nimi on b:n nimi (esim. "1995-07 - Mökillä"). Rivit c, ihmiset, paikat ja huom saa kirjoittaa listaan itse:
-- ne säilyvät, kun Vie ajetaan uudelleen (tunnistus regionin numerosta, rivi "reaper:"). Edellinen lista jää
-- tiedostoon leikkauslista.edellinen.txt.

local FPS = 25
local OTSIKKO = "VideoKoti: Vie"
local REUNA = 12
local OMAT = { reaper = true, alku = true, loppu = true, nimi = true, a = true }

local function viesti(t) reaper.ShowMessageBox(t, OTSIKKO, 0) end
local function ruutu(t) return math.floor(t * FPS + 0.5) end
local function tc(f) return string.format("%d:%02d:%02d:%02d", f // 90000, (f // 1500) % 60, (f // 25) % 60, f % 25) end

local _, kansio = reaper.GetProjExtState(0, "VideoKoti", "kansio")
if kansio == "" then
  local ok, video = reaper.GetUserFileNameForRead("", "VideoKoti: valitse levyn katselu.mp4", "mp4")
  if not ok or video == "" then return end
  kansio = video:match("^(.*)[/\\][^/\\]*$") or "."
  reaper.SetProjExtState(0, "VideoKoti", "kansio", kansio)
end
local levy = kansio:match("([^/\\]+)$") or kansio

-- Regionit ja markkerit
local b, a, ulkona = {}, {}, 0
local _, nm, nr = reaper.CountProjectMarkers(0)
for i = 0, nm + nr - 1 do
  local _, onRegion, alku, loppu, nimi, numero = reaper.EnumProjectMarkers3(0, i)
  if onRegion then
    if ruutu(loppu) > ruutu(alku) then
      b[#b + 1] = { numero = numero, alku = ruutu(alku), loppu = ruutu(loppu), nimi = nimi, a = {} }
    end
  else
    a[#a + 1] = { r = ruutu(alku), ehdokas = nimi:sub(1, 1) == "?" }
  end
end
if #b == 0 then viesti("Projektissa ei ole yhtään regionia (b-palaa).") return end
table.sort(b, function(x, y) if x.alku ~= y.alku then return x.alku < y.alku end return x.numero < y.numero end)
table.sort(a, function(x, y) return x.r < y.r end)
for _, m in ipairs(a) do
  local r, osui = m.r, false
  for _, p in ipairs(b) do
    if r > p.alku and r < p.loppu then
      osui = true
      local reunalla = r - p.alku < REUNA or p.loppu - r < REUNA
      local edellinen = p.a[#p.a]
      if not (m.ehdokas and reunalla) and edellinen ~= r then p.a[#p.a + 1] = r end
    end
  end
  if not osui and not m.ehdokas then ulkona = ulkona + 1 end
end
local paallekkain = 0
for i = 2, #b do if b[i].alku < b[i - 1].loppu then paallekkain = paallekkain + 1 end end

-- Vanhan listan omat rivit talteen regionin numeron mukaan
local vanhat, vanhaTeksti = {}, nil
local f = io.open(kansio .. "/leikkauslista.txt", "r")
if f then
  vanhaTeksti = f:read("a")
  f:close()
  local nyt
  for rivi in (vanhaTeksti .. "\n"):gmatch("([^\n]*)\n") do
    rivi = rivi:gsub("\r$", "")
    if rivi:match("^==") then
      nyt = { rivit = {} }
    elseif nyt then
      local k, v = rivi:match("^([^:#][^:]*):%s?(.*)$")
      if k == "reaper" then vanhat[tonumber(v)] = nyt
      elseif k and not OMAT[k] then nyt.rivit[#nyt.rivit + 1] = { k, v } end
    end
  end
end

local ulos = {
  "# VideoKoti-leikkauslista: " .. levy,
  "# Reaperin Vie kirjoittaa rivit reaper, alku, loppu, nimi ja a uudelleen joka kerta. Muut rivit (c, ihmiset,",
  "# paikat, huom) voi kirjoittaa itse; ne säilyvät. Ruudut ovat levyn ruutuja (25/s) alusta, suluissa h:mm:ss:ruutu.",
  "# Loppu-ruutu ei enää kuulu palaan. a-portaat ovat levyn ruutuja.",
}
for i, p in ipairs(b) do
  ulos[#ulos + 1] = ""
  ulos[#ulos + 1] = "== b " .. i .. " =="
  ulos[#ulos + 1] = "reaper: " .. p.numero
  ulos[#ulos + 1] = "alku: " .. p.alku .. " (" .. tc(p.alku) .. ")"
  ulos[#ulos + 1] = "loppu: " .. p.loppu .. " (" .. tc(p.loppu) .. ")"
  ulos[#ulos + 1] = "nimi: " .. p.nimi
  local as = {}
  for _, r in ipairs(p.a) do as[#as + 1] = r .. " (" .. tc(r) .. ")" end
  ulos[#ulos + 1] = "a: " .. table.concat(as, ", ")
  local v = vanhat[p.numero]
  if v and #v.rivit > 0 then
    for _, kv in ipairs(v.rivit) do ulos[#ulos + 1] = kv[1] .. ": " .. kv[2] end
  else
    for _, k in ipairs({ "c", "ihmiset", "paikat", "huom" }) do ulos[#ulos + 1] = k .. ": " end
  end
end
local uusi = table.concat(ulos, "\n") .. "\n"

if vanhaTeksti and vanhaTeksti ~= uusi then
  local g = io.open(kansio .. "/leikkauslista.edellinen.txt", "w")
  if g then g:write(vanhaTeksti) g:close() end
end
local g = io.open(kansio .. "/leikkauslista.txt", "w")
if not g then viesti("Leikkauslistaa ei voi kirjoittaa kansioon:\n" .. kansio) return end
g:write(uusi)
g:close()

local montaA = 0
for _, p in ipairs(b) do montaA = montaA + #p.a end
local t = "Leikkauslista kirjoitettu: " .. #b .. " b-palaa, " .. montaA .. " a-porrasta.\n\n" .. kansio .. "/leikkauslista.txt"
if ulkona > 0 then t = t .. "\n\nHuom: " .. ulkona .. " markkeria ei ole minkään regionin sisällä; ne jäivät pois." end
if paallekkain > 0 then t = t .. "\n\nHuom: " .. paallekkain .. " regionia alkaa ennen kuin edellinen loppuu (päällekkäin)." end
viesti(t)
