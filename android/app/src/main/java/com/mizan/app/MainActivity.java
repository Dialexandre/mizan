package com.mizan.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.*;
import androidx.work.*;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

public final class MainActivity extends ComponentActivity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService http = Executors.newFixedThreadPool(2);
    private final ExecutorService searchHttp = Executors.newFixedThreadPool(6);
    private final ArrayDeque<BrowserTask> queue = new ArrayDeque<>();
    private final List<SearchJob> searches = new ArrayList<>();
    private WebView app, browser;
    private LinearLayout root, browserPanel;
    private TextView address;
    private BrowserTask current;
    private LocalState state;
    private JSONObject registry;
    private boolean foreground;
    private LocationLookup locationLookup;
    private Runnable timer;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved); locationLookup=new LocationLookup(this,http); state = LocalState.get(this); state.recover();
        try { registry = DirectStores.registry(this); } catch (Exception e) { showFatal("Mizan assets are missing. Rebuild the application."); return; }
        root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(Color.rgb(246,245,239)); setContentView(root);
        if (Build.VERSION.SDK_INT >= 35) root.setOnApplyWindowInsetsListener((v, insets) -> {
            android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom); return insets;
        });
        app = new WebView(this); secure(app); root.addView(app, new LinearLayout.LayoutParams(-1, 0, 1));
        WebViewAssetLoader assets = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        app.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if ("appassets.androidplatform.net".equals(url.getHost())) return assets.shouldInterceptRequest(url);
                // Network resources (images/fonts) can load; top-level store links open externally.
                return null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri u = request.getUrl();
                if ("https".equals(u.getScheme()) && "appassets.androidplatform.net".equals(u.getHost()) && u.getPath().startsWith("/assets/")) return false;
                if ("https".equals(u.getScheme())) { openExternal(u); return true; }
                return true;
            }
            @Override public void onPageFinished(WebView view, String url) { deliverIntent(getIntent()); }
        });
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(app, "MizanDevice", Collections.singleton(ORIGIN), (view, message, source, isMainFrame, reply) -> {
                if (!isMainFrame || !ORIGIN.equals(source.toString())) return;
                try { handle(new JSONObject(message.getData()), reply); } catch (Exception ignored) { }
            });
        } else { showFatal("Update Android System WebView to use Mizan."); return; }
        app.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onCreateWindow(WebView view, boolean dialog, boolean userGesture, android.os.Message resultMsg) {
                if (!userGesture) return false;
                WebView child = new WebView(MainActivity.this);
                child.setWebViewClient(new WebViewClient() { @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if ("https".equals(r.getUrl().getScheme())) openExternal(r.getUrl()); child.destroy(); return true; } });
                ((WebView.WebViewTransport) resultMsg.obj).setWebView(child); resultMsg.sendToTarget(); return true;
            }
        });
        createBrowser();
        app.loadUrl(ORIGIN + "/assets/mobile/index.html");
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){@Override public void handleOnBackPressed(){handleBack();}});
        Constraints constraints = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).setRequiresBatteryNotLow(true).build();
        PeriodicWorkRequest checks = new PeriodicWorkRequest.Builder(PriceWorker.class, 6, TimeUnit.HOURS).setConstraints(constraints).build();
        WorkManager.getInstance(this).enqueueUniquePeriodicWork("mizan-price-checks", ExistingPeriodicWorkPolicy.KEEP, checks);
    }
    private void showFatal(String text) { TextView t = new TextView(this); t.setText(text); t.setPadding(24,60,24,24); setContentView(t); }
    private void secure(WebView view) {
        WebSettings s = view.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setSafeBrowsingEnabled(true);
        s.setSupportMultipleWindows(true); s.setJavaScriptCanOpenWindowsAutomatically(false);
        CookieManager.getInstance().setAcceptCookie(true); CookieManager.getInstance().setAcceptThirdPartyCookies(view, false);
    }
    private void createBrowser() {
        browserPanel = new LinearLayout(this); browserPanel.setOrientation(LinearLayout.VERTICAL); browserPanel.setBackgroundColor(Color.rgb(7,61,50));
        LinearLayout bar = new LinearLayout(this); bar.setGravity(Gravity.CENTER_VERTICAL); address = new TextView(this); address.setTextColor(Color.WHITE); address.setTextSize(12); address.setPadding(12,8,8,8); bar.addView(address, new LinearLayout.LayoutParams(0,-2,1));
        Button read = new Button(this); read.setText("✓"); read.setContentDescription("Read products / Ler produtos / Leer productos"); read.setOnClickListener(v -> extract()); bar.addView(read, new LinearLayout.LayoutParams(56,-2));
        Button skip = new Button(this); skip.setText("→"); skip.setContentDescription("Skip store / Pular loja / Saltar tienda"); skip.setOnClickListener(v -> finishBrowser(new JSONArray(), "skipped")); bar.addView(skip, new LinearLayout.LayoutParams(56,-2));
        browserPanel.addView(bar); browser = new WebView(this); secure(browser);
        // Deliberately NO JavaScriptInterface or WebMessageListener on store pages.
        browserPanel.addView(browser, new LinearLayout.LayoutParams(-1,0,1));
        root.addView(browserPanel, new LinearLayout.LayoutParams(-1,0,1)); browserPanel.setVisibility(View.GONE);
        browser.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) { return !"https".equals(request.getUrl().getScheme()); }
            @Override public void onPageFinished(WebView v, String url) { if (current == null) return; address.setText(current.store.optString("nome") + " · " + Uri.parse(url).getHost()); ui.postDelayed(() -> extract(), 1800); }
        });
    }
    private void handle(JSONObject m, JavaScriptReplyProxy reply) throws Exception {
        String id = m.optString("id"), cmd = m.optString("cmd"); JSONObject data = m.optJSONObject("data"); if (data == null) data = new JSONObject();
        try {
            switch (cmd) {
                case "status": {
                    JSONArray names = new JSONArray(); JSONArray stores = registry.getJSONArray("stores"); for (int i=0;i<stores.length();i++) names.put(stores.getJSONObject(i).getString("nome"));
                    respond(reply,id,"result",new JSONObject().put("ok",true).put("lojas",names).put("soAtalho",registry.getJSONArray("shortcuts")).put("contas",new JSONObject()).put("categorias",new JSONArray()).put("device",true)); break;
                }
                case "locationPostal": {
                    if(!foreground)throw new IllegalStateException("location_unavailable");
                    locationLookup.start((answer,error)->{try{respond(reply,id,error==null?"result":"error",error==null?answer:new JSONObject().put("code",error));}catch(JSONException ignored){}});break;
                }
                case "reviews": {
                    String storeId=data.optString("storeId"),productId=data.optString("productId");if(!productId.matches("[0-9]{1,30}"))throw new IllegalArgumentException("reviews_unavailable");
                    JSONObject chosen=null;JSONArray stores=registry.getJSONArray("stores");for(int i=0;i<stores.length();i++){JSONObject store=stores.getJSONObject(i);if(storeId.equals(store.optString("id"))&&"vtex".equals(store.optString("api")))chosen=store;}if(chosen==null)throw new IllegalArgumentException("reviews_unavailable");JSONObject store=chosen;
                    http.submit(()->{try{respond(reply,id,"result",DirectStores.reviews(store,productId));}catch(Exception e){try{respond(reply,id,"error",new JSONObject().put("code","reviews_unavailable"));}catch(JSONException ignored){}}});break;
                }
                case "shipping": {
                    String storeId=data.optString("storeId"), sku=data.optString("sku"), seller=data.optString("sellerId"), postal=data.optString("postal");
                    if(!postal.matches("[0-9]{8}") || !sku.matches("[0-9]{1,30}") || seller.isEmpty() || seller.length()>100)throw new IllegalArgumentException("invalid_shipping");
                    JSONObject chosen=null; JSONArray list=registry.getJSONArray("stores");for(int i=0;i<list.length();i++){JSONObject item=list.getJSONObject(i);if(item.optString("id").equals(storeId)&&item.optString("api").equals("vtex"))chosen=item;}
                    if(chosen==null)throw new IllegalArgumentException("shipping_unavailable");
                    JSONObject store=chosen;
                    http.submit(()->{try{respond(reply,id,"result",DirectStores.shipping(store,sku,seller,postal));}catch(Exception e){try{respond(reply,id,"error",new JSONObject().put("code","shipping_unavailable"));}catch(JSONException ignored){}}});break;
                }
                case "registry": respond(reply,id,"result",registry); break;
                case "wallet": respond(reply,id,"result",state.wallet()); break;
                case "settleSearch": state.settle(data.optString("ticket"),data.optBoolean("success")); respond(reply,id,"result",state.wallet()); break;
                case "watches": respond(reply,id,"result",state.watches()); break;
                case "addWatch": {
                    JSONObject watch=state.addWatch(data);
                    Constraints constraints=new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).setRequiresBatteryNotLow(true).build();
                    WorkManager.getInstance(this).enqueueUniqueWork("mizan-initial-check",ExistingWorkPolicy.KEEP,new OneTimeWorkRequest.Builder(PriceWorker.class).setConstraints(constraints).build());
                    respond(reply,id,"result",watch); break;
                }
                case "deleteWatch": state.deleteWatch(data.optString("id")); respond(reply,id,"result",new JSONObject().put("ok",true)); break;
                case "alerts": respond(reply,id,"result",state.alerts()); break;
                case "language": state.language(data.optString("lang")); respond(reply,id,"result",new JSONObject().put("ok",true)); break;
                case "notifications": if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 11); respond(reply,id,"result",new JSONObject().put("requested",true)); break;
                case "search": startSearch(id,data,reply); break;
                case "cancel": for (SearchJob job : new ArrayList<>(searches)) if (job.id.equals(data.optString("id"))) job.cancel(); respond(reply,id,"result",new JSONObject().put("ok",true)); break;
                case "clear":
                    // Clear only after the visible native confirmation, never by a store page.
                    new AlertDialog.Builder(this).setMessage(local("Apagar dados do Mizan?","Delete Mizan data?","")).setNegativeButton(local("Cancelar","Cancel",""), (d,w) -> respond(reply,id,"result",new JSONObject())).setPositiveButton(local("Apagar","Delete",""), (d,w) -> {
                        for (SearchJob job : new ArrayList<>(searches)) job.cancel(); state.clear(); DirectStores.clearCache(); CookieManager.getInstance().removeAllCookies(null); WebStorage.getInstance().deleteAllData(); WorkManager.getInstance(this).cancelUniqueWork("mizan-price-checks"); app.reload(); respond(reply,id,"result",new JSONObject());
                    }).show(); break;
                default: throw new IllegalArgumentException("unsupported_command");
            }
        } catch (Exception e) { respond(reply,id,"error",new JSONObject().put("code",e.getMessage()==null ? "device_error" : e.getMessage())); }
    }
    private void respond(JavaScriptReplyProxy proxy, String id, String event, Object data) {
        ui.post(() -> { try { if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))proxy.postMessage(new JSONObject().put("id",id).put("event",event).put("data",data).toString()); } catch (Exception ignored) { } });
    }
    private void startSearch(String id, JSONObject data, JavaScriptReplyProxy reply) throws Exception {
        String query = data.optString("query").trim(); if (query.length()<2 || query.length()>160 || !foreground) throw new IllegalArgumentException("invalid_query");
        if (searches.size()>=6) throw new IllegalStateException("too_many_searches");
        JSONArray stores = registry.getJSONArray("stores");
        List<JSONObject> direct = new ArrayList<>(); JSONArray names = new JSONArray();
        Set<String> categories = categoriesFor(query, data.optJSONArray("cats"));
        for (int i=0;i<stores.length();i++) { JSONObject s=stores.getJSONObject(i); if (!s.isNull("api")) direct.add(s); }
        direct.sort(Comparator.comparingInt(s->{try{return relevant(s,categories)?0:1;}catch(Exception ignored){return 1;}}));
        final boolean includeUsed=data.optBoolean("includeUsed"),includeUnavailable=data.optBoolean("includeUnavailable",true);
        for (JSONObject s:direct) names.put(s.getString("nome"));
        SearchJob job = new SearchJob(id,query,reply,state.reserve(),direct.size()); searches.add(job);job.deadline=()->job.finish(true);ui.postDelayed(job.deadline,35000);
        JSONArray categoryMeta = new JSONArray(); JSONArray categoryRegistry=registry.optJSONArray("categories");
        if(categoryRegistry!=null)for(int i=0;i<categoryRegistry.length();i++){JSONObject c=categoryRegistry.getJSONObject(i);if(categories.contains(c.getString("id")))categoryMeta.put(new JSONObject().put("id",c.getString("id")).put("nome",c.getString("nome")).put("icone",c.getString("icone")));}
        respond(reply,id,"inicio",new JSONObject().put("termo",query).put("categorias",categoryMeta).put("lojas",names).put("totalLojas",stores.length()).put("pausadas",new JSONArray()).put("soAtalho",registry.getJSONArray("shortcuts")).put("catalogues",direct.size()).put("externalStores",stores.length()-direct.size()).put("prazoMs",35000));
        for (JSONObject store:direct) job.tasks.add(searchHttp.submit(() -> { if(job.cancelled)return;JSONObject result = DirectStores.search(store,query,includeUsed,includeUnavailable); ui.post(() -> job.result(result)); }));
        if (direct.isEmpty()) job.finish();
    }
    private Set<String> categoriesFor(String query, JSONArray forced) throws JSONException {
        Set<String> result=new HashSet<>();
        if(forced!=null)for(int i=0;i<forced.length();i++)result.add(forced.getString(i));
        if(!result.isEmpty())return result;
        String normalized=" "+normalize(query)+" ";JSONArray categories=registry.optJSONArray("categories");
        if(categories!=null)for(int i=0;i<categories.length();i++){JSONObject c=categories.getJSONObject(i);JSONArray terms=c.getJSONArray("terms");for(int j=0;j<terms.length();j++)if(normalized.contains(" "+normalize(terms.getString(j))+" ")){result.add(c.getString("id"));break;}}
        return result;
    }
    private boolean relevant(JSONObject store, Set<String> categories) throws JSONException {
        if(categories.isEmpty())return true;JSONArray cats=store.optJSONArray("cat");if(cats==null)return true;
        for(int i=0;i<cats.length();i++)if(cats.getString(i).equals("geral")||categories.contains(cats.getString(i)))return true;return false;
    }
    private String normalize(String value){return java.text.Normalizer.normalize(value.toLowerCase(Locale.ROOT),java.text.Normalizer.Form.NFD).replaceAll("\\p{M}","");}
    private String local(String pt,String en,String es){return state.language().equals("en")?en:pt;}
    private void nextBrowser() {
        if (current!=null || !foreground) return;
        while (!queue.isEmpty()) { BrowserTask candidate=queue.remove(); if (!candidate.job.cancelled) { current=candidate; break; } }
        if (current==null) { browserPanel.setVisibility(View.GONE); return; }
        browserPanel.setVisibility(View.VISIBLE); address.setText(current.store.optString("nome"));
        String q=current.job.query;
        if (current.store.optBoolean("slugQuery")) q=java.text.Normalizer.normalize(q,java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).trim().replaceAll("[^a-z0-9]+","-");
        browser.loadUrl(DirectStores.queryUrl(current.store.optString("url"),q));
        timer=() -> finishBrowser(new JSONArray(), "timeout_or_manual_verification"); ui.postDelayed(timer,45000);
    }
    private boolean storeHostMatches() {
        if (current==null || browser.getUrl()==null) return false;
        String host=Uri.parse(browser.getUrl()).getHost(), expected=current.store.optString("host");
        return host!=null && (host.equals(expected) || host.endsWith("."+expected));
    }
    private void extract() {
        if (current==null || !foreground || !storeHostMatches()) return;
        BrowserTask task=current;
        String script="(()=>{try{const text=(document.body?.innerText||'').slice(0,3000);if(/captcha|validateCaptcha|account-verification/.test(location.href)||/não sou um robô|nao sou um robo|verify you are human|confirme que você é humano/i.test(text))return JSON.stringify({manual:true});return JSON.stringify({items:"+task.store.optString("extractor")+"});}catch(e){return JSON.stringify({items:[]});}})()";
        browser.evaluateJavascript(script, value -> {
            if (current!=task) return;
            try {
                Object decoded=new JSONTokener(value).nextValue(); JSONObject response=new JSONObject(String.valueOf(decoded));
                if (response.optBoolean("manual")) { if(timer!=null)ui.removeCallbacks(timer); address.setText(task.store.optString("nome")+" · Confirme na loja / Confirm in store / Confirma en tienda"); return; }
                JSONArray raw=response.optJSONArray("items"), safe=new JSONArray();
                if(raw!=null) for(int i=0;i<Math.min(24,raw.length());i++) {
                    JSONObject item=raw.optJSONObject(i); if(item==null || item.optString("nome").length()>300 || item.optString("nome").isEmpty() || !DirectStores.safeLink(item.optString("url")))continue;
                    double p=item.optDouble("preco",0); if(p<=0 || !Double.isFinite(p))continue;
                    // Keep only catalogue fields; scripts, form data, cookies and navigation history never leave this WebView.
                    JSONObject clean=new JSONObject(); for(String key:new String[]{"nome","preco","precoDe","parcelado","imagem","url","nota","avaliacoes","vendedor","patrocinado","frete","lojaReal","usado"})if(item.has(key))clean.put(key,item.get(key));
                    if(!DirectStores.safeLink(clean.optString("imagem")))clean.put("imagem",JSONObject.NULL);
                    safe.put(clean);
                }
                if(safe.length()>0)finishBrowser(safe,null); else ui.postDelayed(() -> {if(current==task)extract();},2500);
            }catch(Exception ignored){}
        });
    }
    private void finishBrowser(JSONArray items, String error) {
        if(current==null)return; BrowserTask task=current; current=null; if(timer!=null)ui.removeCallbacks(timer); browser.stopLoading();
        try { JSONObject r=new JSONObject().put("id",task.store.getString("id")).put("loja",task.store.getString("nome")).put("ok",items.length()>0).put("itens",items).put("curada",task.store.optBoolean("curada")).put("oficial",task.store.optBoolean("oficial")).put("comparador",task.store.optBoolean("comparador")).put("lojaCats",task.store.optJSONArray("cat")).put("verificadoEm",java.time.Instant.now().toString()); if(error!=null)r.put("erro",local("A loja não retornou produtos nesta consulta. Tente novamente ou confira na loja.","This store did not return products. Try again or check in store.","La tienda no devolvió productos. Intenta de nuevo o revisa la tienda.")); task.job.result(r); } catch(Exception ignored){}
        nextBrowser();
    }
    private final class SearchJob {
        final String id,query,ticket; final JavaScriptReplyProxy reply; final AtomicInteger remaining; final long started=System.currentTimeMillis(); int offers; volatile boolean cancelled;final List<Future<?>> tasks=new ArrayList<>();Runnable deadline;
        SearchJob(String i,String q,JavaScriptReplyProxy r,String t,int total){id=i;query=q;reply=r;ticket=t;remaining=new AtomicInteger(total);}
        void result(JSONObject result){if(cancelled)return; offers+=result.optJSONArray("itens")==null?0:result.optJSONArray("itens").length();respond(reply,id,"loja",result);if(remaining.decrementAndGet()==0)finish();}
        void finish(){finish(false);}
        void finish(boolean timedOut){if(cancelled)return; cancelled=true;cleanup();if(offers==0)state.settle(ticket,false);try{respond(reply,id,"fim",new JSONObject().put("timedOut",timedOut).put("responded",tasks.size()-remaining.get()).put("ms",System.currentTimeMillis()-started).put("ofertas",offers).put("ticket",ticket).put("wallet",state.wallet()));}catch(Exception ignored){} searches.remove(this);}
        void cleanup(){if(deadline!=null)ui.removeCallbacks(deadline);for(Future<?> task:tasks)if(!task.isDone())task.cancel(true);}
        void cancel(){if(cancelled)return;cancelled=true;cleanup();state.settle(ticket,false);searches.remove(this);if(current!=null&&current.job==this){current=null;if(timer!=null)ui.removeCallbacks(timer);browser.stopLoading();nextBrowser();}try{respond(reply,id,"fim",new JSONObject().put("cancelled",true).put("ofertas",offers));}catch(Exception ignored){}}
    }
    private final class BrowserTask {final SearchJob job;final JSONObject store;BrowserTask(SearchJob j,JSONObject s){job=j;store=s;}}
    private void openExternal(Uri uri){try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}catch(ActivityNotFoundException ignored){}}
    private void deliverIntent(Intent intent){
        if(intent==null||app==null)return;
        if(Intent.ACTION_SEND.equals(intent.getAction())){String text=intent.getStringExtra(Intent.EXTRA_TEXT);intent.setAction(null);if(text!=null)app.evaluateJavascript("window.MizanShared&&window.MizanShared("+JSONObject.quote(text.substring(0,Math.min(500,text.length())))+")",null);}
        if(intent.getBooleanExtra("openAlerts",false)){intent.removeExtra("openAlerts");app.evaluateJavascript("location.hash='/alerts'",null);}
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);deliverIntent(intent);}
    @Override protected void onStart(){super.onStart();foreground=true;}
    @Override protected void onStop(){foreground=false;if(locationLookup!=null)locationLookup.cancel();for(SearchJob j:new ArrayList<>(searches))j.cancel();queue.clear();if(browser!=null)browser.onPause();super.onStop();}
    @Override protected void onResume(){super.onResume();if(browser!=null)browser.onResume();}
    @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] results){super.onRequestPermissionsResult(requestCode,permissions,results);if(requestCode==12&&locationLookup!=null)locationLookup.permissionResult();}
    @Override protected void onDestroy(){for(SearchJob j:new ArrayList<>(searches))j.cancel();http.shutdownNow();searchHttp.shutdownNow();if(browser!=null)browser.destroy();if(app!=null)app.destroy();super.onDestroy();}
    private void handleBack(){if(current!=null){finishBrowser(new JSONArray(),"skipped");return;}if(app!=null){app.evaluateJavascript("Boolean(window.MizanBack&&window.MizanBack())",value->{if(!"true".equals(value))finish();});return;}finish();}
}
