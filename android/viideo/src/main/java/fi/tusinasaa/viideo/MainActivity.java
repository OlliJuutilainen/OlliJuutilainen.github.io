package fi.tusinasaa.viideo;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.text.TextUtils;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/**
 * VideoKoti Android TV:lle. Avaa viideo/?tv:n WebView-näkymässä: sivun TV-tila on tehty kaukosäätimelle (960 × 540,
 * nuolet, OK ja takaisin), ja sivu ladataan verkosta, joten se päivittyy ilman uutta APK:ta. Koodi on sivun
 * localStoragessa kuten selaimessa.
 *
 * <p>Sovellus tuo selaimeen verrattuna: aloitusnäytön banneri, takaisin-näppäin sivun Esc-näppäimenä (sivu peruu
 * askeleen; kun peruttavaa ei ole, sovellus menee taustalle), OK-näppäin Enterinä ja tekstikentässä näytön
 * näppäimistönä, mediapainikkeet sivulle, näyttö päällä videon soidessa ja tauko, kun sovellus menee taustalle.
 * Sivu ei tiedä sovelluksesta; assets/silta.js kytkee sen.
 */
public class MainActivity extends Activity {

    static final String SIVU = "https://ollijuutilainen.github.io/viideo/";
    private static final String ALKU = SIVU + "?tv";
    /** Sivun parseHash(): koodi ja valinnainen pätkän numero. */
    private static final Pattern KOHTA = Pattern.compile("[A-Za-z0-9]+(/[0-9]+)?/?");
    /** Vanhemmasta WebView:stä puuttuu sivun käyttämä CSS (container queries, Chromium 105). */
    private static final int WEBVIEW_VAH = 105;

    private FrameLayout juuri;
    private WebView verkko;
    private String silta = "";

    // Näkyvä sivu on VideoKodin oma (silta syötetään vain sille). Kirjoitetaan UI-säikeessä, luetaan sillan säikeessä.
    private volatile boolean oma;
    // Virhesivu näkyvissä: verkon palatessa ladataan uudelleen, takaisin vie taustalle.
    private boolean virhesivu;
    // silta.js: tekstikenttä valittuna (OK avaa näytön näppäimistön).
    private boolean kentta;
    // Viimeksi pyydetty osoite (virhesivun Yritä uudelleen, verkon paluu, uusi WebView).
    private String pyydetty = ALKU;
    // Edellinen sivuprosessin kaatuminen (luoUudelleen).
    private long kaatui;

    // Videon oma kokoruutu (Fullscreen API videoelementille). Sivun TV-tila käyttää omaa kokoruutuaan, joten tämä on
    // varakeino.
    private View kokoNakyma;
    private WebChromeClient.CustomViewCallback kokoPaluu;

    private ConnectivityManager.NetworkCallback verkkoSeuraaja;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        juuri = new FrameLayout(this);
        juuri.setBackgroundColor(Color.BLACK);
        setContentView(juuri);

        silta = lueAsset("silta.js");
        if (BuildConfig.DEBUG) {
            // Koneen Chromen chrome://inspect näkee sivun (vain debug-rakennus).
            WebView.setWebContentsDebuggingEnabled(true);
        }
        luoVerkko();
        seuraaVerkkoa();
        tarkistaWebView();

        String kohde = aikomuksesta(getIntent());
        avaa(kohde != null ? kohde : ALKU);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void luoVerkko() {
        verkko = new WebView(this);
        verkko.setBackgroundColor(Color.BLACK);
        verkko.setVerticalScrollBarEnabled(false);
        verkko.setHorizontalScrollBarEnabled(false);
        verkko.setOverScrollMode(View.OVER_SCROLL_NEVER);
        juuri.addView(verkko, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = verkko.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // Ensimmäinen pätkä alkaa OK:sta, mutta seuraava (▲ ▼) ja uusintayritys alkavat ohjelmasta.
        s.setMediaPlaybackRequiresUserGesture(false);
        // Sivu asettaa TV-tilassa viewportin 960 px:n levyiseksi; tämä skaalaa sen koko ruudulle.
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        // Mitat ovat sivun (bittikarttakirjasin); järjestelmän fonttikoko sotkisi ne.
        s.setTextZoom(100);
        s.setSupportMultipleWindows(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            //noinspection deprecation
            s.setForceDark(WebSettings.FORCE_DARK_OFF);
        }

        verkko.addJavascriptInterface(new Silta(), "VideoKotiApp");
        verkko.setWebViewClient(new Asiakas());
        verkko.setWebChromeClient(new Kromi());
        verkko.setFocusable(true);
        verkko.setFocusableInTouchMode(true);
        verkko.requestFocus();
    }

    private void avaa(String url) {
        pyydetty = url;
        verkko.loadUrl(url);
    }

    private boolean onOma(String url) {
        return url != null && url.startsWith(SIVU);
    }

    private static String ilmanRisua(String url) {
        int i = url.indexOf('#');
        return i >= 0 ? url.substring(0, i) : url;
    }

    // ---- Näppäimet -----------------------------------------------------------------------------

    /**
     * Kaukosäädin. Nuolet menevät WebView:lle sellaisinaan (sivu käsittelee ne). OK (DPAD_CENTER) on sivulle Enter,
     * paitsi tekstikentässä, jossa se avaa näytön näppäimistön; pitkän painalluksen toistot jätetään pois, jottei
     * sama OK avaa pätkää ja heti pysäytä sitä. Takaisin on sivulle Esc. Mediapainikkeet sivulle niiden omilla
     * nimillä (KeyboardEvent.key).
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        boolean alas = e.getAction() == KeyEvent.ACTION_DOWN;
        boolean toisto = e.getRepeatCount() > 0;

        if (k == KeyEvent.KEYCODE_BACK || k == KeyEvent.KEYCODE_ESCAPE || k == KeyEvent.KEYCODE_BUTTON_B) {
            if (alas && !toisto) {
                takaisin();
            }
            return true;
        }

        if (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_BUTTON_A
                || k == KeyEvent.KEYCODE_NUMPAD_ENTER) {
            if (toisto) {
                return true;
            }
            if (kentta && oma && kokoNakyma == null) {
                if (alas) {
                    nappaimisto();
                }
                return true;
            }
            return super.dispatchKeyEvent(new KeyEvent(e.getDownTime(), e.getEventTime(), e.getAction(),
                    KeyEvent.KEYCODE_ENTER, 0, e.getMetaState(), e.getDeviceId(), e.getScanCode(),
                    e.getFlags(), e.getSource()));
        }
        if (k == KeyEvent.KEYCODE_ENTER && toisto && !kentta) {
            return true;
        }

        String media = mediaNimi(k);
        if (media != null) {
            boolean kelaus = "MediaFastForward".equals(media) || "MediaRewind".equals(media);
            if (alas && (!toisto || kelaus) && oma && !virhesivu && kokoNakyma == null) {
                nappain(media, null);
            }
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    private static String mediaNimi(int k) {
        switch (k) {
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_HEADSETHOOK:
                return "MediaPlayPause";
            case KeyEvent.KEYCODE_MEDIA_PLAY:
                return "MediaPlay";
            case KeyEvent.KEYCODE_MEDIA_PAUSE:
                return "MediaPause";
            case KeyEvent.KEYCODE_MEDIA_STOP:
                return "MediaStop";
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:
            case KeyEvent.KEYCODE_MEDIA_SKIP_FORWARD:
                return "MediaFastForward";
            case KeyEvent.KEYCODE_MEDIA_REWIND:
            case KeyEvent.KEYCODE_MEDIA_SKIP_BACKWARD:
                return "MediaRewind";
            case KeyEvent.KEYCODE_MEDIA_NEXT:
                return "MediaTrackNext";
            case KeyEvent.KEYCODE_MEDIA_PREVIOUS:
                return "MediaTrackPrevious";
            case KeyEvent.KEYCODE_CHANNEL_UP:
                return "ChannelUp";
            case KeyEvent.KEYCODE_CHANNEL_DOWN:
                return "ChannelDown";
            default:
                return null;
        }
    }

    /** Näppäin sivulle silta.js:n kautta; vastaus kertoo, käsittelikö sivu sen. */
    private void nappain(String nimi, Runnable eiKasitelty) {
        verkko.evaluateJavascript("window.__vkNappain ? window.__vkNappain('" + nimi + "') : false", v -> {
            if (eiKasitelty != null && !"true".equals(v)) {
                eiKasitelty.run();
            }
        });
    }

    /**
     * Takaisin: ensin videon oma kokoruutu, sitten sivu (kokoruudusta pätkään, kuukausista vuosiin, valinnasta
     * kohdistimeen, koodilomakkeelta edelliseen koodiin). Kun sivulla ei ole peruttavaa, sovellus menee taustalle
     * kuten Android TV:n sovellukset yleensä; seuraava avaus jatkaa samasta kohdasta.
     */
    private void takaisin() {
        if (kokoNakyma != null) {
            if (kokoPaluu != null) {
                kokoPaluu.onCustomViewHidden();
            }
            piilotaKokoruutu();
            return;
        }
        if (virhesivu || !oma) {
            moveTaskToBack(true);
            return;
        }
        nappain("Escape", () -> moveTaskToBack(true));
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // Kosketusnäytön takaisin-ele, jos se ei tule näppäimenä.
        takaisin();
    }

    private void nappaimisto() {
        InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
        if (imm != null) {
            verkko.requestFocus();
            imm.showSoftInput(verkko, 0);
        }
    }

    // ---- Silta ---------------------------------------------------------------------------------

    /** silta.js:n ilmoitukset. Kutsutaan WebView:n JavaBridge-säikeessä. */
    private final class Silta {
        @JavascriptInterface
        public void soi(boolean soi) {
            if (!oma) {
                return;
            }
            runOnUiThread(() -> naytto(soi));
        }

        @JavascriptInterface
        public void kentta(boolean valittu) {
            if (!oma) {
                return;
            }
            runOnUiThread(() -> kentta = valittu);
        }
    }

    private final Runnable sammuta = () -> getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

    /**
     * Näyttö pysyy päällä videon soidessa (myös Android TV:n näytönsäästäjä odottaa). Pois vasta viiveellä: pätkän
     * lopussa video on hetken pysähdyksissä ennen seuraavaa, ja jos näytön lepoaika on jo kulunut, välitön poisto
     * voisi himmentää ruudun pätkien välissä.
     */
    private void naytto(boolean paalla) {
        juuri.removeCallbacks(sammuta);
        if (paalla) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            juuri.postDelayed(sammuta, 5000);
        }
    }

    // ---- Sivu ----------------------------------------------------------------------------------

    private final class Asiakas extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (!request.isForMainFrame()) {
                return false;
            }
            Uri uri = request.getUrl();
            if (onOma(uri.toString())) {
                return false;
            }
            avaaUlkoinen(uri);
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            oma = onOma(url);
            virhesivu = !oma;
            kentta = false;
            naytto(false);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (onOma(url) && !silta.isEmpty()) {
                view.evaluateJavascript(silta, null);
            }
            if (kokoNakyma == null) {
                view.requestFocus();
            }
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) {
                CharSequence kuvaus = error.getDescription();
                view.post(() -> virhe(kuvaus));
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse vastaus) {
            if (request.isForMainFrame() && vastaus.getStatusCode() >= 400) {
                String kuvaus = "HTTP " + vastaus.getStatusCode();
                view.post(() -> virhe(kuvaus));
            }
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            handler.cancel();
            if (error.getUrl() != null && ilmanRisua(error.getUrl()).equals(ilmanRisua(pyydetty))) {
                String kuvaus = error.toString();
                view.post(() -> virhe(kuvaus));
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // Projektorin tikussa on vähän muistia: järjestelmä voi lopettaa WebView:n sivuprosessin. Ilman tätä koko
            // sovellus kaatuisi; nyt sivu ladataan uuteen WebView:hen (koodi on tallessa).
            view.post(MainActivity.this::luoUudelleen);
            return true;
        }
    }

    /**
     * Pääsivun latausvirhe: sininen ruutu kuten sivun omat virheet, OK yrittää uudelleen, ja sivu latautuu itsestään,
     * kun verkko palaa (projektori käynnistyy usein ennen kuin wifi on yhdistänyt).
     */
    private void virhe(CharSequence kuvaus) {
        oma = false;
        virhesivu = true;
        kentta = false;
        String html = "<!doctype html><html lang=fi><head><meta charset=utf-8>"
                + "<meta name=viewport content='width=960'><style>"
                + "html,body{margin:0;height:100%;background:#1f3cff;color:#fff}"
                + "body{display:flex;flex-direction:column;justify-content:center;padding:0 96px;box-sizing:border-box;"
                + "font:24px/1.5 'Roboto Mono',monospace}"
                + "h1{font-size:32px;margin:0 0 16px;letter-spacing:.1em}p{margin:0 0 12px;max-width:34em}"
                + ".d{opacity:.7;font-size:18px}"
                + "a{color:#fff;display:inline-block;margin-top:24px;padding:8px 16px;border:3px solid #fff;"
                + "text-decoration:none;outline:none}a:focus{background:#fff;color:#1f3cff}"
                + "</style></head><body>"
                + "<h1>" + TextUtils.htmlEncode(getString(R.string.load_error_title)) + "</h1>"
                + "<p>" + TextUtils.htmlEncode(getString(R.string.load_error)) + "</p>"
                + (TextUtils.isEmpty(kuvaus) ? "" : "<p class=d>" + TextUtils.htmlEncode(kuvaus.toString()) + "</p>")
                + "<p><a id=y href='" + TextUtils.htmlEncode(pyydetty) + "'>"
                + TextUtils.htmlEncode(getString(R.string.retry)) + "</a></p>"
                + "<script>document.getElementById('y').focus()</script>"
                + "</body></html>";
        verkko.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    /**
     * WebView:n sivuprosessi kaatui: uusi WebView samaan osoitteeseen. Jos se kaatuu taas minuutin sisällä, ei ladata
     * uudelleen (kaatuisi kerta toisensa jälkeen), vaan näytetään virhesivu.
     */
    private void luoUudelleen() {
        String url = verkko.getUrl();
        String kohde = onOma(url) ? url : pyydetty;
        long hetki = SystemClock.elapsedRealtime();
        boolean toistuu = kaatui != 0 && hetki - kaatui < 60_000;
        kaatui = hetki;
        piilotaKokoruutu();
        juuri.removeView(verkko);
        verkko.destroy();
        luoVerkko();
        pyydetty = kohde;
        if (toistuu) {
            virhe(getString(R.string.renderer_gone));
        } else {
            avaa(kohde);
        }
    }

    private void avaaUlkoinen(Uri uri) {
        Intent i = new Intent(Intent.ACTION_VIEW, uri);
        i.addCategory(Intent.CATEGORY_BROWSABLE);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(i);
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(this, R.string.no_app_for_link, Toast.LENGTH_LONG).show();
        }
    }

    // ---- Videon oma kokoruutu ------------------------------------------------------------------

    private final class Kromi extends WebChromeClient {
        @Override
        public Bitmap getDefaultVideoPoster() {
            // WebView piirtää muuten videoelementin päälle harmaan toistomerkin ennen ensimmäistä kuvaa.
            return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (kokoNakyma != null) {
                callback.onCustomViewHidden();
                return;
            }
            kokoNakyma = view;
            kokoPaluu = callback;
            view.setBackgroundColor(Color.BLACK);
            juuri.addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            view.requestFocus();
        }

        @Override
        public void onHideCustomView() {
            piilotaKokoruutu();
        }
    }

    private void piilotaKokoruutu() {
        if (kokoNakyma == null) {
            return;
        }
        juuri.removeView(kokoNakyma);
        kokoNakyma = null;
        kokoPaluu = null;
        verkko.requestFocus();
    }

    // ---- Verkko --------------------------------------------------------------------------------

    private void seuraaVerkkoa() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) {
            return;
        }
        verkkoSeuraaja = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network network) {
                runOnUiThread(() -> {
                    if (virhesivu && verkko != null) {
                        avaa(pyydetty);
                    }
                });
            }
        };
        try {
            cm.registerDefaultNetworkCallback(verkkoSeuraaja);
        } catch (RuntimeException e) {
            verkkoSeuraaja = null;
        }
    }

    /** Vanha järjestelmän WebView (päivittyy Play-kaupasta) näyttäisi sivun väärin: kerrotaan heti. */
    private void tarkistaWebView() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        PackageInfo p = WebView.getCurrentWebViewPackage();
        if (p == null || p.versionName == null) {
            return;
        }
        int piste = p.versionName.indexOf('.');
        try {
            int paa = Integer.parseInt(piste > 0 ? p.versionName.substring(0, piste) : p.versionName);
            if (paa < WEBVIEW_VAH) {
                Toast.makeText(this, getString(R.string.old_webview, paa), Toast.LENGTH_LONG).show();
            }
        } catch (NumberFormatException ignored) {
            // Tuntematon versiomuoto: ei varoitusta.
        }
    }

    // ---- Linkit --------------------------------------------------------------------------------

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String kohde = aikomuksesta(intent);
        if (kohde != null) {
            avaa(kohde);
        }
    }

    /** https://ollijuutilainen.github.io/viideo/#koodi[/n] → viideo/?tv#koodi[/n]. Muuten null (aloitusnäyttö). */
    private static String aikomuksesta(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || intent.getData() == null) {
            return null;
        }
        Uri d = intent.getData();
        if (!"https".equals(d.getScheme()) || !"ollijuutilainen.github.io".equals(d.getHost())) {
            return null;
        }
        String f = d.getFragment();
        return f != null && KOHTA.matcher(f).matches() ? ALKU + "#" + f : ALKU;
    }

    // ---- Elinkaari -----------------------------------------------------------------------------

    @Override
    protected void onPause() {
        super.onPause();
        // Koti tai toinen sovellus: video pysähtyy (WebView soittaisi ääntä taustalla).
        if (oma) {
            verkko.evaluateJavascript("window.__vkTauko && window.__vkTauko()", null);
        }
        juuri.removeCallbacks(sammuta);
        sammuta.run();
        verkko.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        verkko.onResume();
        verkko.requestFocus();
    }

    @Override
    protected void onDestroy() {
        juuri.removeCallbacks(sammuta);
        if (verkkoSeuraaja != null) {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            try {
                cm.unregisterNetworkCallback(verkkoSeuraaja);
            } catch (RuntimeException ignored) {
                // Ei rekisteröity.
            }
        }
        if (verkko != null) {
            juuri.removeView(verkko);
            verkko.destroy();
            verkko = null;
        }
        super.onDestroy();
    }

    private String lueAsset(String nimi) {
        try (InputStream in = getAssets().open(nimi)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (IOException e) {
            return "";
        }
    }
}
