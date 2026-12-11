package com.mizan.app;

import android.content.Context;
import org.json.*;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

/** HTTP public catalogue adapters. No Chrome cookie access, no device identifiers. */
public final class DirectStores {
    // Memory only; never persist search queries. Prices expire after one minute.
    private static final Map<String, Cached> CACHE = new LinkedHashMap<>();
    public static synchronized void clearCache(){CACHE.clear();}
    private static final class Cached { final long at=android.os.SystemClock.elapsedRealtime(); final String value; Cached(JSONObject v){value=v.toString();} }
    private static synchronized JSONObject cached(String key) throws JSONException { Cached c=CACHE.get(key); if(c==null)return null;long age=android.os.SystemClock.elapsedRealtime()-c.at;if(age<0||age>60000){CACHE.remove(key);return null;}return new JSONObject(c.value).put("cached",true).put("cacheAgeMs",age); }
    private static synchronized void remember(String key,JSONObject value){if(CACHE.size()>=32)CACHE.remove(CACHE.keySet().iterator().next());CACHE.put(key,new Cached(value));}

    public static JSONObject registry(Context c) throws Exception {
        try (InputStream in = c.getAssets().open("native/stores.json"); ByteArrayOutputStream out = new ByteArrayOutputStream()) { byte[] b = new byte[8192]; int n; while ((n=in.read(b))>=0) out.write(b,0,n); return new JSONObject(out.toString("UTF-8")); }
    }
    public static String queryUrl(String template, String query) { return template.replace("mizannativequerytoken", android.net.Uri.encode(query)); }
    public static String http(String address) throws Exception { return http(address,"application/json"); }
    private static String http(String address,String accept) throws Exception {
        if(Thread.currentThread().isInterrupted())throw new InterruptedIOException("cancelled");URL url = new URL(address); if (!url.getProtocol().equals("https")) throw new IOException("https_required");
        HttpURLConnection conn = (HttpURLConnection) url.openConnection(); conn.setConnectTimeout(5000); conn.setReadTimeout(5000); conn.setInstanceFollowRedirects(false);
        conn.setRequestProperty("Accept", accept); conn.setRequestProperty("Content-Type", "application/json"); if(!"text/html".equals(accept))conn.setRequestProperty("User-Agent", "Mizan/0.7 Android Price Research");
        try {
            if (conn.getResponseCode() != 200 && conn.getResponseCode() != 206) throw new IOException("http_" + conn.getResponseCode());
            try (InputStream in = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] b = new byte[8192]; int n; while ((n = in.read(b)) >= 0) { if(Thread.currentThread().isInterrupted())throw new InterruptedIOException("cancelled");out.write(b, 0, n); if (out.size() > 3_000_000) throw new IOException("response_too_large"); }
                return out.toString(StandardCharsets.UTF_8.name());
            }
        } finally { conn.disconnect(); }
    }
    public static boolean safeLink(String link) { try { if(link==null||link.length()>4096)return false; URI u = URI.create(link); return "https".equals(u.getScheme()) && u.getHost() != null && u.getUserInfo() == null; } catch (Exception e) { return false; } }
    private static boolean availableMatch(JSONArray products,String query,boolean includeUsed,String storeId)throws JSONException{for(int i=0;i<products.length();i++){JSONObject product=products.getJSONObject(i);JSONArray variants=product.optJSONArray("items");if(variants==null)continue;for(int j=0;j<variants.length();j++){JSONObject sku=variants.getJSONObject(j);if(!matchesSku(product,sku,query,includeUsed,storeId))continue;JSONArray sellers=sku.optJSONArray("sellers");if(sellers==null)continue;for(int k=0;k<sellers.length();k++){JSONObject offer=sellers.getJSONObject(k).optJSONObject("commertialOffer");if(offer!=null&&offer.optDouble("AvailableQuantity",0)>0&&offer.optDouble("Price",0)>0)return true;}}}return false;}
    private static String matchingTitle(JSONObject item){JSONObject condition=item.optJSONObject("condition");return item.optString("nome")+((condition!=null&&(condition.optString("type").equals("used")||condition.optString("type").equals("refurbished")))?" usado":"");}
    private static boolean matchesSku(JSONObject product,JSONObject sku,String query,boolean includeUsed,String storeId)throws JSONException{JSONObject condition=CatalogueCondition.read(product,sku,storeId);if(ProductMatcher.text(query).matches(".*\\b(usado|usada|seminovo|seminova|recondicionado)\\b.*")&&ProductMatcher.text(query).matches(".*\\b(excelente|otimo estado|como novo)\\b.*")&&!condition.optString("grade").equals("excellent"))return false;String title=sku.optString("nameComplete",product.optString("productName"));if(condition.optString("type").equals("used")||condition.optString("type").equals("refurbished"))title+=" usado";return ProductMatcher.matches(title,query,includeUsed);}
    public static JSONObject search(JSONObject store,String query){return search(store,query,false,false);}
    public static JSONObject search(JSONObject store,String query,boolean includeUsed){return search(store,query,includeUsed,false);}
    public static JSONObject search(JSONObject store, String query,boolean includeUsed,boolean includeUnavailable) {
        String cacheKey=store.optString("apiUrl")+"|"+query.trim().toLowerCase(Locale.ROOT)+"|"+includeUsed+"|"+includeUnavailable;
        try{JSONObject hit=cached(cacheKey);if(hit!=null)return hit;}catch(JSONException ignored){}
        JSONArray items = new JSONArray(); JSONObject result = new JSONObject(); long start = System.currentTimeMillis();
        try {
            String retrieval=store.optString("id").equals("trocafone")?ProductMatcher.catalogueQuery(query):ProductMatcher.retrievalQuery(query);String type = store.getString("api"), raw = http(queryUrl(store.getString("apiUrl"), retrieval),(type.equals("blw-html")||type.equals("ks-html"))?"text/html":"application/json");
            if(type.equals("ks-html")){JSONArray parsed=KBeautyCatalogue.parse(raw);for(int i=0;i<parsed.length();i++){JSONObject p=parsed.getJSONObject(i);if(ProductMatcher.matches(p.optString("nome"),query,includeUsed))items.put(p.put("storeId",store.optString("id")).put("sourceHost",store.optString("host")));}
            }else if(type.equals("blw-html")){
                for(BeautyCatalogue.Product p:BeautyCatalogue.parse(raw)){if(!ProductMatcher.matches(p.title(),query,includeUsed))continue;JSONArray photos=new JSONArray(p.photos());items.put(new JSONObject().put("nome",p.title()).put("preco",p.price()).put("url",p.url()).put("marca",p.brand()).put("sku",p.sku()).put("imagens",photos).put("imagem",photos.length()>0?photos.getString(0):JSONObject.NULL).put("storeId",store.optString("id")).put("sourceHost",store.optString("host")).put("nota",JSONObject.NULL).put("avaliacoes",JSONObject.NULL));if(items.length()>=24)break;}
            } else if (type.equals("vtex")) {
                JSONArray products = new JSONArray(raw);result.put("pagesChecked",1);
                if(products.length()==15&&(!availableMatch(products,query,includeUsed,store.optString("id"))||ProductMatcher.broadPhoneQuery(query))){String address=queryUrl(store.getString("apiUrl"),retrieval);if(address.contains("_from=0")&&address.contains("_to=14")){try{JSONArray more=new JSONArray(http(address.replace("_from=0","_from=15").replace("_to=14","_to=29")));for(int p=0;p<Math.min(15,more.length());p++)products.put(more.get(p));result.put("pagesChecked",2);}catch(Exception ignored){result.put("additionalPageUnavailable",true);}}}
                String fallback=ProductMatcher.catalogueQuery(query);if(!availableMatch(products,query,includeUsed,store.optString("id"))&&!fallback.isEmpty()&&!fallback.equalsIgnoreCase(retrieval)){try{JSONArray more=new JSONArray(http(queryUrl(store.getString("apiUrl"),fallback)));for(int p=0;p<Math.min(15,more.length());p++)products.put(more.get(p));result.put("semanticRetry",true);}catch(Exception ignored){result.put("semanticRetryUnavailable",true);}}
                for (int i = 0; i < products.length() && items.length() < 60; i++) {
                    JSONObject p = products.getJSONObject(i); JSONArray variants = p.optJSONArray("items"); if (variants == null) continue;
                    JSONObject attributes=new JSONObject();JSONArray fields=p.optJSONArray("allSpecifications");if(fields!=null)for(int a=0;a<Math.min(40,fields.length());a++){String field=fields.optString(a);JSONArray values=p.optJSONArray(field);if(field.length()>80||values==null)continue;JSONArray clean=new JSONArray();for(int b=0;b<Math.min(4,values.length());b++){String value=values.optString(b);clean.put(value.substring(0,Math.min(200,value.length())));}attributes.put(field,clean);}
                    for (int j = 0; j < variants.length() && items.length() < 60; j++) {
                        JSONObject variant=variants.getJSONObject(j);String title=variant.optString("nameComplete",p.optString("productName")),link=p.optString("link");
                        if(store.optString("id").equals("trocafone")&&variant.optString("itemId").matches("[0-9]+"))link+=(link.contains("?")?"&":"?")+"skuId="+variant.optString("itemId");
                        if(!safeLink(link)||!matchesSku(p,variant,query,includeUsed,store.optString("id")))continue;
                        JSONArray sellers=variant.optJSONArray("sellers"),images=variant.optJSONArray("images");if(sellers==null||sellers.length()==0){if(!includeUnavailable)continue;sellers=new JSONArray().put(new JSONObject().put("commertialOffer",new JSONObject()));}
                        JSONArray photos=new JSONArray();if(images!=null)for(int n=0;n<Math.min(5,images.length());n++){String photo=images.getJSONObject(n).optString("imageUrl");if(safeLink(photo))photos.put(photo);}String image=photos.optString(0);int accepted=0;
                        List<JSONObject> sortedSellers=new ArrayList<>();for(int k=0;k<sellers.length();k++){JSONObject seller=sellers.getJSONObject(k),offer=seller.optJSONObject("commertialOffer");if(includeUnavailable||offer!=null&&offer.optDouble("AvailableQuantity",0)>0&&offer.optDouble("Price",0)>0)sortedSellers.add(seller);}sortedSellers.sort((a,b)->{JSONObject x=a.optJSONObject("commertialOffer"),y=b.optJSONObject("commertialOffer");boolean ax=x!=null&&x.optDouble("AvailableQuantity",0)>0&&x.optDouble("Price",0)>0,by=y!=null&&y.optDouble("AvailableQuantity",0)>0&&y.optDouble("Price",0)>0;if(ax!=by)return ax?-1:1;double xp=x==null?0:x.optDouble("Price",0)>0?x.optDouble("Price"):x.optDouble("ListPrice",0),yp=y==null?0:y.optDouble("Price",0)>0?y.optDouble("Price"):y.optDouble("ListPrice",0);return Double.compare(xp>0?xp:Double.MAX_VALUE,yp>0?yp:Double.MAX_VALUE);});boolean hasCurrentSeller=false;for(JSONObject candidate:sortedSellers){JSONObject offer=candidate.optJSONObject("commertialOffer");if(offer!=null&&offer.optDouble("AvailableQuantity",0)>0&&offer.optDouble("Price",0)>0){hasCurrentSeller=true;break;}}
                        for(int k=0;k<sortedSellers.size()&&accepted<(hasCurrentSeller?2:1)&&items.length()<60;k++){
                            JSONObject seller=sortedSellers.get(k),offer=seller.optJSONObject("commertialOffer");JSONObject priceData=CataloguePrice.read(offer);if((!includeUnavailable||hasCurrentSeller)&&!priceData.optBoolean("available"))continue;
                            items.put(new JSONObject().put("nome",title).put("preco",priceData.get("preco")).put("precoDe",priceData.get("precoDe")).put("priceKind",priceData.getString("priceKind")).put("available",priceData.getBoolean("available")).put("discounted",priceData.getBoolean("discounted")).put("imagens",photos).put("imagem",safeLink(image)?image:JSONObject.NULL).put("url",link).put("marca",p.optString("brand")).put("gtin",variant.optString("ean")).put("productId",p.optString("productId")).put("attributes",attributes).put("condition",CatalogueCondition.read(p,variant,store.optString("id"))).put("sku",variant.optString("itemId")).put("sellerId",seller.optString("sellerId")).put("storeId",store.optString("id")).put("sourceHost",store.optString("host")).put("vendedor",seller.optString("sellerName")).put("sellerDefault",seller.optBoolean("sellerDefault")).put("nota",JSONObject.NULL).put("avaliacoes",JSONObject.NULL));accepted++;
                        }
                    }
                }
            } else if (type.equals("shopify")) {
                JSONArray products = new JSONObject(raw).getJSONObject("resources").getJSONObject("results").getJSONArray("products");
                for (int i = 0; i < products.length() && items.length() < 12; i++) {
                    JSONObject p = products.getJSONObject(i); if (!includeUnavailable&&!p.optBoolean("available", false)) continue;
                    double price = Double.parseDouble(p.optString("price", "0")); if (price <= 0&&!includeUnavailable) continue;
                    String link = p.optString("url"); if (link.startsWith("/")) link = "https://" + store.getString("host") + link;
                    if (!safeLink(link)) continue;
                    String image = p.optString("featured_image"); if (p.optJSONObject("featured_image") != null) image = p.getJSONObject("featured_image").optString("url"); if (image.startsWith("//")) image = "https:" + image;
                    if(!ProductMatcher.matches(p.optString("title"),query,includeUsed))continue;
                    items.put(new JSONObject().put("nome", p.optString("title")).put("preco",price>0?price:JSONObject.NULL).put("available",p.optBoolean("available")&&price>0).put("priceKind",p.optBoolean("available")&&price>0?"current":price>0?"reference":"not_reported").put("url", link).put("imagem", safeLink(image) ? image : JSONObject.NULL).put("marca", p.optString("vendor")).put("productId",p.optString("id")).put("sourceHost",store.optString("host")).put("storeId",store.optString("id")).put("nota", JSONObject.NULL).put("avaliacoes", JSONObject.NULL));
                }
            }
            result.put("ok", true).put("catalogueChecked",true);
        } catch (Exception e) { try { result.put("ok", false).put("erro", "Catálogo indisponível nesta consulta."); } catch (JSONException ignored) { } }
        try { result.put("id", store.optString("id")).put("loja", store.optString("nome")).put("itens", items).put("curada", store.optBoolean("curada")).put("oficial", store.optBoolean("oficial")).put("lojaCats", store.optJSONArray("cat")).put("ms", System.currentTimeMillis() - start).put("verificadoEm", java.time.Instant.now().toString()); } catch (JSONException ignored) { }
        if(result.optBoolean("ok")&&items.length()>0)remember(cacheKey,result);
        return result;
    }
    public static JSONObject reviews(JSONObject store,String productId) throws Exception {
        URL url=new URL(new URL(store.getString("apiUrl")),"/reviews-and-ratings/api/reviews?product_id="+java.net.URLEncoder.encode(productId,"UTF-8")+"&from=0&to=9&status=true");
        JSONObject raw=new JSONObject(http(url.toString()));JSONArray data=raw.optJSONArray("data"),clean=new JSONArray();
        if(data!=null)for(int i=0;i<Math.min(10,data.length());i++){JSONObject row=data.getJSONObject(i);if(!row.optBoolean("approved")||!productId.equals(row.optString("productId")))continue;String text=row.optString("text");clean.put(new JSONObject().put("productId",productId).put("text",text.substring(0,Math.min(1000,text.length()))).put("rating",row.optDouble("rating",0)).put("approved",true).put("verifiedPurchaser",row.optBoolean("verifiedPurchaser")).put("date",row.optString("reviewDateTime")));}
        JSONObject result=new JSONObject().put("scope","product").put("productId",productId).put("reviews",clean).put("sourceUrl",url.toString()).put("checkedAt",java.time.Instant.now().toString());JSONObject range=raw.optJSONObject("range");if(range!=null&&range.has("total"))result.put("total",range.optInt("total"));return result;
    }
    public static JSONObject shipping(JSONObject store,String sku,String seller,String postal) throws Exception {
        URL endpoint=new URL(new URL(store.getString("apiUrl")),"/api/checkout/pub/orderForms/simulation");
        HttpURLConnection conn=(HttpURLConnection)endpoint.openConnection();conn.setConnectTimeout(5000);conn.setReadTimeout(7000);conn.setInstanceFollowRedirects(false);conn.setRequestMethod("POST");conn.setDoOutput(true);conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("Accept","application/json");
        JSONObject payload=new JSONObject().put("items",new JSONArray().put(new JSONObject().put("id",sku).put("quantity",1).put("seller",seller))).put("postalCode",postal).put("country","BRA");
        try {
            try(OutputStream out=conn.getOutputStream()){out.write(payload.toString().getBytes(StandardCharsets.UTF_8));}
            if(conn.getResponseCode()!=200)throw new IOException("shipping_unavailable");
            JSONObject response;
            try(InputStream in=conn.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))>=0){out.write(b,0,n);if(out.size()>1000000)throw new IOException("response_too_large");}response=new JSONObject(out.toString("UTF-8"));}
            JSONArray quotedItems=response.optJSONArray("items");if(quotedItems==null||quotedItems.length()!=1||!sku.equals(quotedItems.getJSONObject(0).optString("id"))||!seller.equals(quotedItems.getJSONObject(0).optString("seller")))throw new IOException("shipping_offer_mismatch");
            JSONArray logistics=response.optJSONArray("logisticsInfo"), options=new JSONArray();
            if(logistics!=null && logistics.length()>0&&logistics.getJSONObject(0).optInt("itemIndex",-1)==0){JSONArray slas=logistics.getJSONObject(0).optJSONArray("slas");if(slas!=null)for(int i=0;i<slas.length();i++){JSONObject option=slas.getJSONObject(i);if(!"delivery".equals(option.optString("deliveryChannel","delivery")))continue;String estimate=option.optString("shippingEstimate");double price=option.optDouble("price",-1);if(!estimate.isEmpty()&&price>=0)options.put(new JSONObject().put("name",option.optString("name")).put("estimate",estimate).put("price",price/100));}}
            return new JSONObject().put("options",options).put("checkedAt",java.time.Instant.now().toString());
        }finally{conn.disconnect();}
    }
    public static JSONObject bestForWatch(JSONArray stores, String query) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(4); List<Future<JSONObject>> jobs = new ArrayList<>();
        for (int i = 0; i < stores.length(); i++) { JSONObject s = stores.getJSONObject(i); if (!s.isNull("api")) jobs.add(pool.submit(() -> search(s, query))); }
        JSONObject best = null;
        try {
            for (Future<JSONObject> job : jobs) {
                JSONObject r = job.get(45, TimeUnit.SECONDS); JSONArray items = r.optJSONArray("itens"); if (items == null || !r.optBoolean("curada")) continue;
                for (int i = 0; i < items.length(); i++) {
                    JSONObject item = items.getJSONObject(i);
                    if (!ProductMatcher.matches(matchingTitle(item),query)) continue;
                    double price = item.optDouble("preco", 0); if (price <= 0 || (best != null && best.getDouble("preco") <= price)) continue;
                    best = new JSONObject(item.toString()).put("loja", r.optString("loja"));
                }
            }
            return best;
        } finally { for (Future<?> job : jobs) job.cancel(true); pool.shutdownNow(); }
    }
    private static String normalize(String s) { return java.text.Normalizer.normalize(s.toLowerCase(Locale.ROOT), java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", ""); }
}
