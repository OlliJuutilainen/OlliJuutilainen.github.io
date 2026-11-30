package fi.tusinasaa;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.text.TextUtils;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewFeature;

import java.util.List;
import java.util.Locale;

public class MainActivity extends AppCompatActivity {

    private static final String REMOTE_BASE_URL = "https://ollijuutilainen.github.io/tusinapaja.html";
    // Ensiavaus: perusversio ilman linkkiä kysyy koodin verkkosivulla, joka antaa tuloksen
    // tusinasaa://-osoitteena (TusinaWebViewClient ohjaa sen openLink-metodille).
    private static final String CODE_PAGE_URL = "https://ollijuutilainen.github.io/tusinasaa-koodi.html?sovellus=1";
    private static final String DEFAULT_LAT = "60.2633";
    private static final String DEFAULT_LON = "25.3244";
    private static final String DEFAULT_TITLE = "TUSINASÄÄ 12 · LEMMINKÄISEN TEMPPELI";
    // Viimeksi avattu token+avain-linkki: sovellus avaa sen, kun se käynnistetään ilman linkkiä.
    // Vain sovelluksen omaan tallennukseen; avain ei lähde laitteelta.
    private static final String PREFS = "tusinasaa";
    private static final String PREF_TOKEN = "linkki.t";
    private static final String PREF_KEY = "linkki.k";
    // Sovellus jää taustalle, kun vaihdetaan toiseen sovellukseen; sulkeminen on sivun sulkuraksi.
    // Taustalta palatessa ennuste ladataan uudelleen, jos edellisestä latauksesta on kulunut näin kauan.
    private static final long STALE_MS = 10 * 60 * 1000L;
    private WebView webView;
    private long loadedAt;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(false);

        if (WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK_STRATEGY)) {
            WebSettingsCompat.setForceDarkStrategy(
                    settings,
                    WebSettingsCompat.DARK_STRATEGY_WEB_THEME_DARKENING_ONLY
            );
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK)) {
            WebSettingsCompat.setForceDark(settings, WebSettingsCompat.FORCE_DARK_AUTO);
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(settings, true);
        }

        webView.setWebViewClient(new TusinaWebViewClient(this));
        // Sivu näyttää sulkuraksin vain, kun tämä rajapinta on olemassa (selaimessa ei ole).
        webView.addJavascriptInterface(new Sovellus(), "TusinaSovellus");
        loadFromIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        // Käynnistimestä (myös Key Mapper) avattu sovellus jatkaa siitä, mihin jäi; linkki avataan aina.
        if (intent != null && intent.getData() != null) {
            loadFromIntent(intent);
        }
    }

    @Override
    protected void onRestart() {
        super.onRestart();
        if (webView != null && SystemClock.elapsedRealtime() - loadedAt > STALE_MS) {
            loadedAt = SystemClock.elapsedRealtime();
            webView.reload();
        }
    }

    /** Sivun sulkuraksi kutsuu tätä. */
    public final class Sovellus {
        @JavascriptInterface
        public void sulje() {
            runOnUiThread(MainActivity.this::finishAndRemoveTask);
        }
    }

    /** Sivulta tullut tusinasaa://-linkki: tallennetaan ja avataan kuin sovellus olisi avattu sillä.
     *  Lataus vasta navigoinnin takaisinkutsun jälkeen. */
    void openLink(@NonNull Uri uri) {
        if (webView == null) {
            return;
        }
        webView.post(() -> loadFromIntent(new Intent(Intent.ACTION_VIEW, uri)));
    }

    private void loadFromIntent(@Nullable Intent intent) {
        if (webView == null) {
            return;
        }
        webView.stopLoading();
        loadedAt = SystemClock.elapsedRealtime();
        webView.loadUrl(buildStartUrl(intent, REMOTE_BASE_URL));
    }

    private String buildStartUrl(@Nullable Intent intent, String baseUrl) {
        Uri data = intent != null ? intent.getData() : null;

        String lat = null;
        String lon = null;
        String zoom = null;
        String title = null;
        String token = null;
        String key = null;

        if (data != null) {
            lat = sanitizeLatitude(data.getQueryParameter("lat"));
            lon = sanitizeLongitude(data.getQueryParameter("lon"));
            zoom = sanitizeZoom(data.getQueryParameter("z"));
            title = sanitizeTitle(data.getQueryParameter("title"));
            token = trimToNull(data.getQueryParameter("t"));
            key = trimToNull(data.getQueryParameter("k"));

            if ((lat == null || lon == null)) {
                List<String> segments = data.getPathSegments();
                if (segments != null && !segments.isEmpty()) {
                    String last = segments.get(segments.size() - 1);
                    String[] parts = last.split(",");
                    if (parts.length == 2) {
                        lat = sanitizeLatitude(parts[0]);
                        lon = sanitizeLongitude(parts[1]);
                    }
                }
            }

            String fragment = data.getFragment();
            if (!TextUtils.isEmpty(fragment)) {
                Uri fragmentUri = Uri.parse("http://localhost/?" + fragment);
                if (lat == null) {
                    lat = sanitizeLatitude(fragmentUri.getQueryParameter("lat"));
                }
                if (lon == null) {
                    lon = sanitizeLongitude(fragmentUri.getQueryParameter("lon"));
                }
                if (zoom == null) {
                    zoom = sanitizeZoom(fragmentUri.getQueryParameter("z"));
                }
                if (title == null) {
                    title = sanitizeTitle(fragmentUri.getQueryParameter("title"));
                }
                if (token == null) {
                    token = trimToNull(fragmentUri.getQueryParameter("t"));
                }
                if (key == null) {
                    key = trimToNull(fragmentUri.getQueryParameter("k"));
                }
            }
        }

        boolean hasBuiltin = !TextUtils.isEmpty(BuildConfig.BUILTIN_TOKEN)
                && !TextUtils.isEmpty(BuildConfig.BUILTIN_KEY);
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (!hasBuiltin && token != null && key != null) {
            prefs.edit().putString(PREF_TOKEN, token).putString(PREF_KEY, key).apply();
        }

        // Ilman linkkiä: sijaintiversio (esim. Haakis) avaa oman token+avain-parinsa, perusversio
        // viimeksi avatun linkin.
        if (token == null && key == null && lat == null && lon == null) {
            if (hasBuiltin) {
                token = BuildConfig.BUILTIN_TOKEN;
                key = BuildConfig.BUILTIN_KEY;
            } else {
                token = trimToNull(prefs.getString(PREF_TOKEN, null));
                key = trimToNull(prefs.getString(PREF_KEY, null));
                if (token == null || key == null) {
                    token = null;
                    key = null;
                }
            }
        }

        // Token+avain-sijainnille ei lisätä oletuskoordinaatteja eikä -otsikkoa: jos purku
        // epäonnistuu, sivu näyttää virheen eikä hiljaa Lemminkäisen temppelin säätä, ja
        // otsikotonta pakettia ei näytetä Lemminkäisen temppelin nimellä.
        boolean tokenLocation = token != null && key != null;

        if (!tokenLocation) {
            if (lat == null || lon == null) {
                // Ei linkkiä eikä tallennettua: perusversio kysyy koodin.
                return CODE_PAGE_URL;
            } else if (title == null && coordinatesMatchDefault(lat, lon)) {
                title = DEFAULT_TITLE;
            }
        }

        Uri.Builder builder = Uri.parse(baseUrl).buildUpon();
        if (lat != null && lon != null) {
            builder.appendQueryParameter("lat", lat);
            builder.appendQueryParameter("lon", lon);
        }
        if (!TextUtils.isEmpty(zoom)) {
            builder.appendQueryParameter("z", zoom);
        }
        if (!TextUtils.isEmpty(title)) {
            builder.appendQueryParameter("title", title);
        }

        String url = builder.build().toString();
        String hash = buildHashFragment(token, key);
        if (!hash.isEmpty()) {
            url = url + "#" + hash;
        }
        return url;
    }

    private static String buildHashFragment(@Nullable String token, @Nullable String key) {
        StringBuilder sb = new StringBuilder();
        if (!TextUtils.isEmpty(token)) {
            sb.append("t=").append(Uri.encode(token));
        }
        if (!TextUtils.isEmpty(key)) {
            if (sb.length() > 0) {
                sb.append('&');
            }
            sb.append("k=").append(Uri.encode(key));
        }
        return sb.toString();
    }

    private static String sanitizeLatitude(@Nullable String raw) {
        return sanitizeCoordinate(raw, -90.0, 90.0);
    }

    private static String sanitizeLongitude(@Nullable String raw) {
        return sanitizeCoordinate(raw, -180.0, 180.0);
    }

    private static String sanitizeCoordinate(@Nullable String raw, double min, double max) {
        if (TextUtils.isEmpty(raw)) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        try {
            double value = Double.parseDouble(trimmed);
            if (Double.isNaN(value) || Double.isInfinite(value)) {
                return null;
            }
            if (value < min || value > max) {
                return null;
            }
            return String.format(Locale.US, "%.6f", value);
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private static String sanitizeZoom(@Nullable String raw) {
        if (TextUtils.isEmpty(raw)) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        try {
            int value = Integer.parseInt(trimmed);
            if (value < 0) {
                return null;
            }
            return Integer.toString(value);
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private static String sanitizeTitle(@Nullable String raw) {
        if (TextUtils.isEmpty(raw)) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.length() > 160) {
            return trimmed.substring(0, 160);
        }
        return trimmed;
    }

    private static boolean coordinatesMatchDefault(String lat, String lon) {
        return almostEqual(lat, DEFAULT_LAT) && almostEqual(lon, DEFAULT_LON);
    }

    private static boolean almostEqual(String value, String reference) {
        try {
            double a = Double.parseDouble(value);
            double b = Double.parseDouble(reference);
            return Math.abs(a - b) < 1e-4;
        } catch (NumberFormatException ignored) {
            return false;
        }
    }

    private static String trimToNull(@Nullable String raw) {
        if (TextUtils.isEmpty(raw)) {
            return null;
        }
        String trimmed = raw.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (webView != null) {
            webView.destroy();
        }
    }

}
