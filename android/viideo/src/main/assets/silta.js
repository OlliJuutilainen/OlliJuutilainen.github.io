// VideoKoti-sovelluksen silta. MainActivity syöttää tämän sivulle (viideo/?tv), kun se on latautunut. Sivu ei
// tiedä sovelluksesta: silta välittää takaisin- ja mediapainikkeet sivulle tavallisina keydown-tapahtumina
// (Escape, MediaPlayPause, …) ja kertoo sovellukselle, soiko video (näyttö pysyy päällä) ja onko kirjoituskenttä
// valittuna (OK avaa näytön näppäimistön).
(function () {
  "use strict";
  if (window.__vkSilta) return;
  var app = window.VideoKotiApp;
  if (!app) return;
  window.__vkSilta = true;

  // Näppäin sivulle; true, jos sivu käsitteli sen (preventDefault). Takaisin: false = sovellus taustalle.
  window.__vkNappain = function (key) {
    var t = document.activeElement || document.body;
    var e = new KeyboardEvent("keydown", { key: key, bubbles: true, cancelable: true });
    t.dispatchEvent(e);
    return e.defaultPrevented;
  };
  // Sovellus taustalle tai ääniavustaja auki: tauko.
  window.__vkTauko = function () {
    var v = document.getElementById("video");
    if (v && !v.paused) v.pause();
  };

  // Mediatapahtumat eivät kupli, mutta tallentuvat dokumentin kaappausvaiheessa. Kestojen lukijat eivät ole
  // dokumentissa, joten vain kuvaruudun video kertoo.
  function soi() {
    var v = document.getElementById("video");
    app.soi(!!v && !v.paused && !v.ended);
  }
  ["play", "playing", "pause", "ended", "emptied", "error"].forEach(function (n) {
    document.addEventListener(n, soi, true);
  });

  function kentta() {
    var a = document.activeElement, tag = a && a.tagName;
    app.kentta(tag === "INPUT" || tag === "TEXTAREA");
  }
  document.addEventListener("focusin", kentta, true);
  document.addEventListener("focusout", function () { setTimeout(kentta, 0); }, true);
  kentta();
  soi();
})();
