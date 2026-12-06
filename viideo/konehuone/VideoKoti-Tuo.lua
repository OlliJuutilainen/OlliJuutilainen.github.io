-- VideoKoti: Tuo levy Reaperiin (Reaper 7, ReaScript Lua)
--
-- Kysyy levyn työkansiosta katselu.mp4:n (valmistele.sh teki sen), lisää sen uudelle raidalle kohtaan 0 ja
-- ehdokkaat.txt:n kohdat harmaiksi markkereiksi, joiden nimi alkaa ?-merkillä. Vie laskee kaikki b:n (regionin)
-- sisällä olevat markkerit a-portaiksi, ehdokkaat mukaan lukien, joten väärät ehdokkaat poistetaan käsin.
-- Uudelleen ajettuna ehdokkaita ei lisätä, jos projektissa on jo ?-markkereita (poistetut eivät palaa), ja video
-- lisätään vain, jos sitä ei vielä ole. Työkansio muistetaan projektissa.

local FPS = 25
local OTSIKKO = "VideoKoti: Tuo"

local function viesti(t) reaper.ShowMessageBox(t, OTSIKKO, 0) end

local ok, video = reaper.GetUserFileNameForRead("", "VideoKoti: valitse levyn katselu.mp4", "mp4")
if not ok or video == "" then return end
local kansio = video:match("^(.*)[/\\][^/\\]*$") or "."

local f = io.open(kansio .. "/ehdokkaat.txt", "r")
if not f then
  viesti("Kansiosta puuttuu ehdokkaat.txt:\n" .. kansio .. "\n\nValitse valmistele.sh:n tekemä katselu.mp4.")
  return
end
local ehdokkaat = {}
for rivi in f:lines() do
  local ruutu, aika, laji, vahvuus = rivi:match("^(%d+)\t([^\t]*)\t([^\t]*)\t?([^\t]*)")
  if ruutu then ehdokkaat[#ehdokkaat + 1] = { ruutu = tonumber(ruutu), laji = laji, vahvuus = vahvuus } end
end
f:close()

reaper.Undo_BeginBlock()
reaper.PreventUIRefresh(1)

-- Ehdokkaat vain kerran: käyttäjän karsintaa ei kumota.
local vanhoja = 0
local _, nm, nr = reaper.CountProjectMarkers(0)
for i = 0, nm + nr - 1 do
  local _, onRegion, _, _, nimi = reaper.EnumProjectMarkers3(0, i)
  if not onRegion and nimi:sub(1, 1) == "?" then vanhoja = vanhoja + 1 end
end

-- Video vain kerran.
local loytyi = false
for i = 0, reaper.CountMediaItems(0) - 1 do
  local take = reaper.GetActiveTake(reaper.GetMediaItem(0, i))
  if take and reaper.GetMediaSourceFileName(reaper.GetMediaItemTake_Source(take)) == video then loytyi = true end
end
if not loytyi then
  reaper.SetEditCurPos(0, false, false)
  reaper.InsertMedia(video, 1) -- 1 = uudelle raidalle
end

local harmaa = reaper.ColorToNative(120, 120, 120) | 0x1000000
for _, e in ipairs(vanhoja == 0 and ehdokkaat or {}) do
  local nimi = "? " .. e.laji .. (e.vahvuus ~= "" and (" " .. e.vahvuus) or "")
  reaper.AddProjectMarker2(0, false, e.ruutu / FPS, 0, nimi, -1, harmaa)
end

reaper.SetProjExtState(0, "VideoKoti", "kansio", kansio)
reaper.SetEditCurPos(0, true, false)
reaper.PreventUIRefresh(-1)
reaper.UpdateArrange()
reaper.Undo_EndBlock("VideoKoti: Tuo levy", -1)

local teksti = vanhoja > 0
  and ("Projektissa on jo " .. vanhoja .. " ehdokasta; niitä ei lisätty uudelleen.")
  or ("Tuotu " .. #ehdokkaat .. " ehdokasta.")
teksti = teksti .. (loytyi and " Video oli jo projektissa." or " Katselukopio lisätty.")
local fps = reaper.TimeMap_curFrameRate(0)
if math.abs(fps - FPS) > 0.001 then
  teksti = teksti .. "\n\nProjektin kuvanopeus on " .. fps .. ". Vaihda se 25:een: File > Project settings > Video > "
    .. "Frame rate 25. Muuten markkerit eivät osu ruutujen kohdalle."
end
teksti = teksti .. "\n\nTallenna projekti (.rpp) samaan kansioon:\n" .. kansio
viesti(teksti)
