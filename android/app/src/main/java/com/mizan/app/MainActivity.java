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
    private final List<SearchJob> searches = new ArrayList<>();
    private WebView app, browser;
    private LinearLayout root, browserPanel;
    private FrameLayout stage;
    private StoreReaders readers;
    private TextView address;
    private String sessionStore;
    private LocalState state;
    private Assinatura assinatura;
    private JSONObject registry;
    private boolean foreground;
    private LocationLookup locationLookup;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved); locationLookup=new LocationLookup(this,http); state = LocalState.get(this); state.recover(); assinatura = new Assinatura(this, state);
        try { registry = DirectStores.registry(this); } catch (Exception e) { showFatal("Mizan assets are missing. Rebuild the application."); return; }
        root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(Color.rgb(246,245,239)); setContentView(root);
        if (Build.VERSION.SDK_INT >= 35) root.setOnApplyWindowInsetsListener((v, insets) -> {
            android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom); return insets;
        });
        stage = new FrameLayout(this); root.addView(stage, new LinearLayout.LayoutParams(-1, 0, 1));
        app = new WebView(this); secure(app); app.setBackgroundColor(Color.rgb(246,245,239)); stage.addView(app, new FrameLayout.LayoutParams(-1, -1));
        readers = new StoreReaders(this, stage, ui, 3);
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
        Button done = new Button(this); done.setText(local("Concluído","Done","")); done.setContentDescription(local("Voltar ao Mizan e buscar de novo","Back to Mizan and search again","")); done.setOnClickListener(v -> closeStoreSession(true)); bar.addView(done, new LinearLayout.LayoutParams(-2,-2));
        browserPanel.addView(bar); browser = new WebView(this); secure(browser);
        // Deliberately NO JavaScriptInterface or WebMessageListener on store pages.
        browserPanel.addView(browser, new LinearLayout.LayoutParams(-1,0,1));
        root.addView(browserPanel, new LinearLayout.LayoutParams(-1,0,1)); browserPanel.setVisibility(View.GONE);
        browser.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) { return !"https".equals(request.getUrl().getScheme()); }
            @Override public void onPageFinished(WebView v, String url) { if (sessionStore != null) address.setText(sessionStore + " · " + Uri.parse(url).getHost()); }
        });
    }
    /** Opens a store inside Mizan so the person can sign in or pass the store's robot check once; cookies stay in Mizan's WebView. */
    private void openStoreSession(JSONObject store, String query) {
        sessionStore = store.optString("nome");
        address.setText(sessionStore + " · " + local("entre ou confirme e toque em Concluído","sign in or confirm, then tap Done",""));
        stage.setVisibility(View.GONE); browserPanel.setVisibility(View.VISIBLE);
        browser.onResume(); browser.loadUrl(query.isEmpty() ? "https://" + store.optString("host") : StoreReaders.searchUrl(store, query));
    }
    private void closeStoreSession(boolean searchAgain) {
        if (sessionStore == null) return; sessionStore = null;
        browser.stopLoading(); browser.loadUrl("about:blank"); CookieManager.getInstance().flush();
        browserPanel.setVisibility(View.GONE); stage.setVisibility(View.VISIBLE);
        if (searchAgain) app.evaluateJavascript("window.MizanStoreSessionClosed&&window.MizanStoreSessionClosed()", null);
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
                case "openStore": {
                    if(!foreground)throw new IllegalStateException("store_unavailable");
                    JSONObject chosen=null;JSONArray list=registry.getJSONArray("stores");for(int i=0;i<list.length();i++){JSONObject item=list.getJSONObject(i);if(item.optString("id").equals(data.optString("storeId")))chosen=item;}
                    if(chosen==null)throw new IllegalArgumentException("store_unavailable");
                    String q=data.optString("query").trim();if(q.length()>160)q=q.substring(0,160);
                    openStoreSession(chosen,q);respond(reply,id,"result",new JSONObject().put("ok",true));break;
                }
                case "wallet": respond(reply,id,"result",state.wallet()); break;
                case "billingStatus": respond(reply,id,"result",assinatura.status()); break;
                case "billingBuy": {
                    if(!foreground)throw new IllegalStateException("billing_unavailable");
                    assinatura.comprar((status,erro)->{try{respond(reply,id,erro==null?"result":"error",erro==null?status:new JSONObject().put("code",erro));}catch(JSONException ignored){}});break;
                }
                case "billingManage": if(!foreground)throw new IllegalStateException("billing_unavailable"); assinatura.gerenciar(); respond(reply,id,"result",new JSONObject().put("ok",true)); break;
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
                        for (SearchJob job : new ArrayList<>(searches)) job.cancel(); state.clear(); assinatura.atualizar(); DirectStores.clearCache(); CookieManager.getInstance().removeAllCookies(null); WebStorage.getInstance().deleteAllData(); WorkManager.getInstance(this).cancelUniqueWork("mizan-price-checks"); app.reload(); respond(reply,id,"result",new JSONObject());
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
        List<JSONObject> direct = new ArrayList<>(), pages = new ArrayList<>(); JSONArray names = new JSONArray();
        Set<String> categories = categoriesFor(query, data.optJSONArray("cats"));
        for (int i=0;i<stores.length();i++) { JSONObject s=stores.getJSONObject(i); if (!s.isNull("api")) direct.add(s); else if (browserRelevant(s,categories)) pages.add(s); }
        direct.sort(Comparator.comparingInt(s->{try{return relevant(s,categories)?0:1;}catch(Exception ignored){return 1;}}));
        // Big general stores first: they answer most searches and are the ones people check anyway.
        pages.sort(Comparator.comparingInt(s->{JSONArray c=s.optJSONArray("cat");return c!=null&&c.toString().contains("\"geral\"")?0:1;}));
        final boolean includeUsed=data.optBoolean("includeUsed"),includeUnavailable=data.optBoolean("includeUnavailable",true);
        for (JSONObject s:direct) names.put(s.getString("nome"));
        for (JSONObject s:pages) names.put(s.getString("nome"));
        SearchJob job = new SearchJob(id,query,reply,state.reserve(),direct.size()+pages.size()); searches.add(job);job.deadline=()->job.finish(true);ui.postDelayed(job.deadline,SEARCH_DEADLINE_MS);
        JSONArray categoryMeta = new JSONArray(); JSONArray categoryRegistry=registry.optJSONArray("categories");
        if(categoryRegistry!=null)for(int i=0;i<categoryRegistry.length();i++){JSONObject c=categoryRegistry.getJSONObject(i);if(categories.contains(c.getString("id")))categoryMeta.put(new JSONObject().put("id",c.getString("id")).put("nome",c.getString("nome")).put("icone",c.getString("icone")));}
        respond(reply,id,"inicio",new JSONObject().put("termo",query).put("categorias",categoryMeta).put("lojas",names).put("totalLojas",stores.length()).put("pausadas",new JSONArray()).put("soAtalho",registry.getJSONArray("shortcuts")).put("catalogues",direct.size()+pages.size()).put("externalStores",0).put("prazoMs",SEARCH_DEADLINE_MS));
        for (JSONObject store:direct) job.tasks.add(searchHttp.submit(() -> { if(job.cancelled)return;JSONObject result = DirectStores.search(store,query,includeUsed,includeUnavailable); ui.post(() -> job.result(result)); }));
        for (JSONObject store:pages) readers.submit(job,store,query,(s,items,error)->{ if(!job.cancelled) job.result(pageResult(s,items,error,query,includeUsed)); });
        if (direct.isEmpty() && pages.isEmpty()) job.finish();
    }
    private static final int SEARCH_DEADLINE_MS = 45000;
    /** Stores read through their web page: the general ones always, specialised ones only for their category. */
    private boolean browserRelevant(JSONObject store, Set<String> categories) throws JSONException {
        JSONArray cats=store.optJSONArray("cat");if(cats==null)return false;
        // Same widening as the desktop: beauty also in pharmacies (and back), appliances also in home stores, sport also in fashion.
        Set<String> wide=new HashSet<>(categories);
        if(categories.contains("beleza"))wide.add("saude");if(categories.contains("saude"))wide.add("beleza");if(categories.contains("eletro"))wide.add("casa");if(categories.contains("esporte"))wide.add("moda");
        for(int i=0;i<cats.length();i++){String c=cats.getString(i);if(c.equals("geral")||wide.contains(c))return true;}
        // Without a recognised category, add the two broad catalogues the desktop also uses.
        return categories.isEmpty() && (store.optString("id").equals("kabum")||store.optString("id").equals("havan"));
    }
    private JSONObject pageResult(JSONObject store, JSONArray items, String error, String query, boolean includeUsed) {
        try {
            JSONArray kept=new JSONArray();
            for(int i=0;i<items.length();i++){JSONObject item=items.getJSONObject(i);String title=item.optString("nome")+(item.optBoolean("usado")?" usado":"");if(ProductMatcher.matches(title,query,includeUsed))kept.put(item.put("sourceHost",StoreReaders.site(store.optString("host"))));}
            JSONObject r=new JSONObject().put("id",store.getString("id")).put("loja",store.getString("nome")).put("ok",error==null).put("itens",kept).put("lidos",items.length())
                .put("curada",store.optBoolean("curada")).put("oficial",store.optBoolean("oficial")).put("comparador",store.optBoolean("comparador")).put("lojaCats",store.optJSONArray("cat"))
                .put("fonte","pagina").put("catalogueChecked",error==null).put("verificadoEm",java.time.Instant.now().toString());
            if(StoreReaders.NEEDS_VERIFICATION.equals(error)) r.put("verificar",true).put("erro",local("A loja pediu login ou confirmação. Entre uma vez pelo Mizan e ela passa a responder.","The store asked you to sign in or confirm. Do it once in Mizan and it will answer.",""));
            else if(StoreReaders.BLOCKED.equals(error)) r.put("bloqueada",true).put("erro",local("A loja recusou a leitura automática nesta rede. Abra a loja para conferir.","The store refused automated reading on this network. Open the store to check.",""));
            else if(error!=null) r.put("erro",local("A loja não respondeu a tempo nesta consulta.","The store did not answer in time.",""));
            return r;
        } catch (JSONException e) { return new JSONObject(); }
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
    private final class SearchJob {
        final String id,query,ticket; final JavaScriptReplyProxy reply; final AtomicInteger remaining; final long started=System.currentTimeMillis(); int offers; volatile boolean cancelled;final List<Future<?>> tasks=new ArrayList<>();Runnable deadline;
        final int total;SearchJob(String i,String q,JavaScriptReplyProxy r,String t,int total){id=i;query=q;reply=r;ticket=t;this.total=total;remaining=new AtomicInteger(total);}
        void result(JSONObject result){if(cancelled)return; offers+=result.optJSONArray("itens")==null?0:result.optJSONArray("itens").length();respond(reply,id,"loja",result);if(remaining.decrementAndGet()==0)finish();}
        void finish(){finish(false);}
        void finish(boolean timedOut){if(cancelled)return; cancelled=true;cleanup();if(offers==0)state.settle(ticket,false);try{respond(reply,id,"fim",new JSONObject().put("timedOut",timedOut).put("responded",total-remaining.get()).put("ms",System.currentTimeMillis()-started).put("ofertas",offers).put("ticket",ticket).put("wallet",state.wallet()));}catch(Exception ignored){} searches.remove(this);}
        void cleanup(){if(deadline!=null)ui.removeCallbacks(deadline);for(Future<?> task:tasks)if(!task.isDone())task.cancel(true);readers.cancel(this);}
        void cancel(){if(cancelled)return;cancelled=true;cleanup();state.settle(ticket,false);searches.remove(this);try{respond(reply,id,"fim",new JSONObject().put("cancelled",true).put("ofertas",offers));}catch(Exception ignored){}}
    }
    private void openExternal(Uri uri){try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}catch(ActivityNotFoundException ignored){}}
    private void deliverIntent(Intent intent){
        if(intent==null||app==null)return;
        if(Intent.ACTION_SEND.equals(intent.getAction())){String text=intent.getStringExtra(Intent.EXTRA_TEXT);intent.setAction(null);if(text!=null)app.evaluateJavascript("window.MizanShared&&window.MizanShared("+JSONObject.quote(text.substring(0,Math.min(500,text.length())))+")",null);}
        if(intent.getBooleanExtra("openAlerts",false)){intent.removeExtra("openAlerts");app.evaluateJavascript("location.hash='/alerts'",null);}
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);deliverIntent(intent);}
    @Override protected void onStart(){super.onStart();foreground=true;}
    @Override protected void onStop(){foreground=false;if(locationLookup!=null)locationLookup.cancel();for(SearchJob j:new ArrayList<>(searches))j.cancel();if(readers!=null){readers.cancelAll();readers.pause();}if(browser!=null)browser.onPause();super.onStop();}
    @Override protected void onResume(){super.onResume();if(assinatura!=null)assinatura.atualizar();if(browser!=null)browser.onResume();if(readers!=null)readers.resume();}
    @Override public void onRequestPermissionsResult(int requestCode,String[] permissions,int[] results){super.onRequestPermissionsResult(requestCode,permissions,results);if(requestCode==12&&locationLookup!=null)locationLookup.permissionResult();}
    @Override protected void onDestroy(){for(SearchJob j:new ArrayList<>(searches))j.cancel();http.shutdownNow();searchHttp.shutdownNow();if(readers!=null)readers.destroy();if(browser!=null)browser.destroy();if(app!=null)app.destroy();if(assinatura!=null)assinatura.encerrar();super.onDestroy();}
    private void handleBack(){if(sessionStore!=null){closeStoreSession(false);return;}if(app!=null){app.evaluateJavascript("Boolean(window.MizanBack&&window.MizanBack())",value->{if(!"true".equals(value))finish();});return;}finish();}
}
