package com.mizan.app;

import android.content.Context;
import android.os.Handler;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.FrameLayout;
import org.json.*;
import java.util.*;

/**
 * Background readers for stores without a public catalogue API (Mercado Livre, Amazon, KaBuM!...).
 * A small pool of WebViews sits behind the app screen, opens each store's own search page and runs the
 * same read-only product extractor the desktop Mizan uses. Store pages never get a JavaScript bridge;
 * only catalogue fields (name, price, link, photo...) leave the page, and only after validation.
 */
final class StoreReaders {
    interface Done { void done(JSONObject store, JSONArray items, String error); }

    static final String NEEDS_VERIFICATION = "needs_verification";
    static final String TIMEOUT = "timeout";
    static final String BLOCKED = "blocked";
    private static final long PAGE_DEADLINE_MS = 20000, FIRST_READ_MS = 1200, READ_EVERY_MS = 1500;

    private static final class Task {
        final Object owner; final JSONObject store; final String query; final Done done;
        Task(Object o, JSONObject s, String q, Done d) { owner = o; store = s; query = q; done = d; }
    }
    private final class Reader {
        final WebView view; Task task; long startedAt; Runnable tick;
        Reader(WebView v) { view = v; }
    }

    private final Handler ui;
    private final ArrayDeque<Task> queue = new ArrayDeque<>();
    private final List<Reader> readers = new ArrayList<>();

    StoreReaders(Context context, FrameLayout host, Handler ui, int size) {
        this.ui = ui;
        for (int i = 0; i < size; i++) {
            WebView view = new WebView(context);
            WebSettings s = view.getSettings();
            s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setSafeBrowsingEnabled(true);
            s.setSupportMultipleWindows(false); s.setJavaScriptCanOpenWindowsAutomatically(false);
            s.setMediaPlaybackRequiresUserGesture(true);
            // Photos are read from the page's markup; downloading them here would only cost data and time.
            s.setBlockNetworkImage(true); s.setLoadsImagesAutomatically(false);
            CookieManager.getInstance().setAcceptThirdPartyCookies(view, false);
            Reader reader = new Reader(view);
            view.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !"https".equals(r.getUrl().getScheme()); }
                @Override public void onPageFinished(WebView v, String url) { if (reader.task != null) schedule(reader, FIRST_READ_MS); }
            });
            // Laid out at full size behind the app so pages render and lazy lists load as in a normal tab.
            host.addView(view, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            readers.add(reader);
        }
    }

    void submit(Object owner, JSONObject store, String query, Done done) { queue.add(new Task(owner, store, query, done)); pump(); }

    /** Drops queued and running work of one search; no callback is delivered for it. */
    void cancel(Object owner) {
        queue.removeIf(t -> t.owner == owner);
        for (Reader r : readers) if (r.task != null && r.task.owner == owner) release(r);
        pump();
    }

    void cancelAll() { queue.clear(); for (Reader r : readers) if (r.task != null) release(r); }
    void pause() { for (Reader r : readers) r.view.onPause(); }
    void resume() { for (Reader r : readers) r.view.onResume(); }
    void destroy() { cancelAll(); for (Reader r : readers) r.view.destroy(); readers.clear(); }

    static String searchUrl(JSONObject store, String query) {
        String q = query;
        if (store.optBoolean("slugQuery")) q = java.text.Normalizer.normalize(q, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).trim().replaceAll("[^a-z0-9]+", "-");
        return DirectStores.queryUrl(store.optString("url"), q);
    }

    private void pump() {
        for (Reader r : readers) {
            if (r.task != null || queue.isEmpty()) continue;
            r.task = queue.remove(); r.startedAt = android.os.SystemClock.elapsedRealtime();
            r.view.onResume();
            r.view.loadUrl(searchUrl(r.task.store, r.task.query));
            // Some stores never fire onPageFinished (endless trackers): read on a timer as well.
            schedule(r, 4000);
        }
    }

    private void schedule(Reader r, long delay) {
        if (r.tick != null) ui.removeCallbacks(r.tick);
        Task task = r.task; r.tick = () -> read(r, task); ui.postDelayed(r.tick, delay);
    }

    private void read(Reader r, Task task) {
        if (r.task != task || task == null) return;
        if (!hostMatches(r.view.getUrl(), task.store.optString("host"))) { retryOrStop(r, task); return; }
        String script = "(()=>{try{const text=(document.body?.innerText||'').slice(0,3000);"
            + "if(/captcha|validateCaptcha|account-verification|google\\.[a-z.]+\\/sorry\\//.test(location.href)||/não sou um robô|nao sou um robo|verify you are human|confirme que você é humano/i.test(text))return JSON.stringify({manual:true});"
            + "if(/^Access Denied$|^Attention Required|^Just a moment/i.test(document.title))return JSON.stringify({blocked:true});"
            + "return JSON.stringify({items:" + task.store.optString("extractor") + "});}catch(e){return JSON.stringify({items:[]});}})()";
        r.view.evaluateJavascript(script, value -> {
            if (r.task != task) return;
            try {
                JSONObject response = new JSONObject(String.valueOf(new JSONTokener(value).nextValue()));
                if (response.optBoolean("manual")) { finish(r, task, new JSONArray(), NEEDS_VERIFICATION); return; }
                if (response.optBoolean("blocked")) { finish(r, task, new JSONArray(), BLOCKED); return; }
                JSONArray safe = sanitize(response.optJSONArray("items"));
                if (safe.length() > 0) { finish(r, task, safe, null); return; }
            } catch (Exception ignored) { }
            retryOrStop(r, task);
        });
    }

    private void retryOrStop(Reader r, Task task) {
        if (android.os.SystemClock.elapsedRealtime() - r.startedAt > PAGE_DEADLINE_MS) finish(r, task, new JSONArray(), TIMEOUT);
        else schedule(r, READ_EVERY_MS);
    }

    private void finish(Reader r, Task task, JSONArray items, String error) {
        release(r);
        task.done.done(task.store, items, error);
        pump();
    }

    private void release(Reader r) {
        if (r.tick != null) ui.removeCallbacks(r.tick);
        r.tick = null; r.task = null;
        r.view.stopLoading(); r.view.loadUrl("about:blank");
    }

    static boolean hostMatches(String url, String expected) {
        if (url == null || expected == null || expected.isEmpty()) return false;
        String host = android.net.Uri.parse(url).getHost();
        return host != null && site(host).equals(site(expected));
    }

    /** Registrable domain, so lista.mercadolivre.com.br and www.mercadolivre.com.br count as the same store. */
    static String site(String host) {
        String[] parts = host.toLowerCase(Locale.ROOT).split("\\.");
        int keep = parts.length >= 3 && parts[parts.length - 1].length() == 2 && parts[parts.length - 2].length() <= 3 ? 3 : 2;
        return String.join(".", Arrays.copyOfRange(parts, Math.max(0, parts.length - keep), parts.length));
    }

    /** Keeps only catalogue fields with a positive price and an https product link. */
    static JSONArray sanitize(JSONArray raw) throws JSONException {
        JSONArray safe = new JSONArray(); Set<String> seen = new HashSet<>();
        if (raw == null) return safe;
        for (int i = 0; i < Math.min(36, raw.length()); i++) {
            JSONObject item = raw.optJSONObject(i);
            if (item == null || item.optString("nome").isEmpty() || item.optString("nome").length() > 300 || !DirectStores.safeLink(item.optString("url"))) continue;
            double p = item.optDouble("preco", 0); if (p <= 0 || !Double.isFinite(p) || p > 1_000_000) continue;
            if (!seen.add(item.optString("url"))) continue;
            JSONObject clean = new JSONObject();
            for (String key : new String[]{"nome","preco","precoDe","parcelado","imagem","url","nota","avaliacoes","vendedor","patrocinado","frete","lojaReal","usado"}) if (item.has(key) && !item.isNull(key)) clean.put(key, item.get(key));
            if (!DirectStores.safeLink(clean.optString("imagem"))) clean.put("imagem", JSONObject.NULL);
            safe.put(clean);
        }
        return safe;
    }
}
