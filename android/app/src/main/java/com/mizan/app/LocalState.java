package com.mizan.app;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.*;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;

/** Private app storage. Daily free searches are local; Mizan Pro mirrors the active Google Play subscription. */
public final class LocalState {
    private static LocalState instance;
    private final SharedPreferences prefs;
    private LocalState(Context c) { prefs = c.getApplicationContext().getSharedPreferences("mizan-local", Context.MODE_PRIVATE); }
    public static synchronized LocalState get(Context c) { if (instance == null) instance = new LocalState(c); return instance; }
    static final int FREE_WATCHES = 3, PRO_WATCHES = 30;
    /** Mizan Pro ativo, segundo a última conferência na Google Play (ver Assinatura). */
    public synchronized boolean isPro() { return prefs.getBoolean("pro", false); }
    public synchronized void pro(boolean active) { prefs.edit().putBoolean("pro", active).putLong("proChecked", System.currentTimeMillis()).commit(); }
    private String today() { return LocalDate.now(ZoneOffset.UTC).toString(); }
    public synchronized JSONObject wallet() throws JSONException {
        int used = today().equals(prefs.getString("day", "")) ? prefs.getInt("used", 0) : 0;
        if (isPro()) return new JSONObject().put("available", JSONObject.NULL).put("daily", JSONObject.NULL).put("unlimited", true).put("used", used).put("plan", "pro").put("pro", true).put("beta", false).put("commerceEnabled", true).put("rewardedReady", false).put("watchLimit", PRO_WATCHES);
        if (BuildConfig.DAILY_SEARCH_LIMIT < 0) return new JSONObject().put("available", JSONObject.NULL).put("daily", JSONObject.NULL).put("unlimited", true).put("used", used).put("plan", "free_beta").put("beta", true).put("commerceEnabled", false).put("rewardedReady", false);
        return new JSONObject().put("unlimited", false).put("available", Math.max(0, BuildConfig.DAILY_SEARCH_LIMIT - used)).put("daily", BuildConfig.DAILY_SEARCH_LIMIT).put("used", used).put("plan", BuildConfig.DEBUG ? "beta_tester" : "free").put("beta", BuildConfig.DEBUG).put("commerceEnabled", true).put("rewardedReady", false).put("watchLimit", FREE_WATCHES);
    }
    public synchronized String reserve() throws JSONException {
        if (BuildConfig.DAILY_SEARCH_LIMIT < 0) return "free-" + UUID.randomUUID().toString();
        if (isPro()) return "pro-" + UUID.randomUUID().toString();
        if (wallet().getInt("available") < 1) throw new IllegalStateException("insufficient_credits");
        String ticket = UUID.randomUUID().toString(), day = today();
        int used = day.equals(prefs.getString("day", "")) ? prefs.getInt("used", 0) : 0;
        JSONObject reservations = reservations(); reservations.put(ticket, day);
        prefs.edit().putString("day", day).putInt("used", used + 1).putString("reservations", reservations.toString()).commit();
        return ticket;
    }
    private JSONObject reservations() throws JSONException { return new JSONObject(prefs.getString("reservations", "{}")); }
    public synchronized void settle(String ticket, boolean success) {
        if (ticket == null) return;
        try {
            JSONObject reservations = reservations(); String reservedDay = reservations.optString(ticket, "");
            if (reservedDay.isEmpty()) return;
            reservations.remove(ticket);
            SharedPreferences.Editor e = prefs.edit().putString("reservations", reservations.toString());
            if (!success && today().equals(reservedDay)) e.putInt("used", Math.max(0, prefs.getInt("used", 0) - 1));
            e.commit();
        } catch (JSONException ignored) { }
    }
    public synchronized void recover() {
        try { JSONObject r = reservations(); java.util.Iterator<String> keys = r.keys(); java.util.List<String> ids = new java.util.ArrayList<>(); while (keys.hasNext()) ids.add(keys.next()); for (String id : ids) settle(id, false); } catch (JSONException ignored) { }
    }
    public synchronized JSONArray watches() throws JSONException { return new JSONArray(prefs.getString("watches", "[]")); }
    public synchronized JSONArray alerts() throws JSONException { return new JSONArray(prefs.getString("alerts", "[]")); }
    public synchronized JSONObject addWatch(JSONObject input) throws JSONException {
        JSONArray list = watches(); String query = input.optString("query").trim();
        if (query.length() < 2 || query.length() > 160 || query.contains("+") || query.contains(",")) throw new IllegalArgumentException("monitor_one_product");
        for (int i = 0; i < list.length(); i++) if (list.getJSONObject(i).getString("query").equalsIgnoreCase(query)) throw new IllegalArgumentException("watch_exists");
        if (list.length() >= (isPro() ? PRO_WATCHES : FREE_WATCHES)) throw new IllegalStateException("watch_limit");
        double target = input.optDouble("target", 0); if (target < 0 || !Double.isFinite(target)) throw new IllegalArgumentException("invalid_target");
        int hours = input.optInt("hours", 6); if (hours != 6 && hours != 12 && hours != 24) throw new IllegalArgumentException("invalid_schedule");
        JSONObject w = new JSONObject().put("id", UUID.randomUUID().toString()).put("query", query).put("target", target).put("hours", hours).put("checked", 0).put("history", new JSONArray());
        list.put(w); prefs.edit().putString("watches", list.toString()).commit(); return w;
    }
    public synchronized void deleteWatch(String id) throws JSONException {
        JSONArray list = watches(), kept = new JSONArray();
        for (int i = 0; i < list.length(); i++) if (!id.equals(list.getJSONObject(i).optString("id"))) kept.put(list.get(i));
        prefs.edit().putString("watches", kept.toString()).commit();
    }
    public synchronized JSONObject observe(String id, JSONObject offer) throws JSONException {
        JSONArray list = watches(); JSONObject alert = null;
        for (int i = 0; i < list.length(); i++) {
            JSONObject w = list.getJSONObject(i); if (!id.equals(w.optString("id"))) continue;
            long now = System.currentTimeMillis(); w.put("attempted", now);
            if (offer == null) continue;
            double price = offer.getDouble("preco"), previous = w.optDouble("last", 0), target = w.optDouble("target", 0);
            String product = offer.getString("nome").toLowerCase(java.util.Locale.ROOT).replaceAll("\\s+", " ").trim();
            boolean same = product.equals(w.optString("product", ""));
            boolean crossed = target > 0 && price <= target && (!same || previous <= 0 || previous > target);
            boolean drop = same && previous > 0 && price <= previous * .97 && previous - price >= 2;
            JSONArray history = w.optJSONArray("history"); if (history == null || !same) history = new JSONArray();
            history.put(new JSONObject().put("at", now).put("price", price).put("currency", "BRL"));
            JSONArray recent = new JSONArray(); for (int j = Math.max(0, history.length() - 360); j < history.length(); j++) recent.put(history.get(j));
            w.put("last", price).put("product", product).put("checked", now).put("store", offer.optString("loja")).put("url", offer.optString("url")).put("history", recent);
            if ((crossed || drop) && now - w.optLong("notified", 0) >= 6 * 3600000L) {
                alert = new JSONObject().put("id", UUID.randomUUID().toString()).put("query", w.getString("query")).put("price", price).put("previous", same ? previous : 0).put("store", offer.optString("loja")).put("url", offer.optString("url")).put("created", now);
                JSONArray alerts = alerts(), kept = new JSONArray(); kept.put(alert); for (int j = 0; j < Math.min(49, alerts.length()); j++) kept.put(alerts.get(j));
                prefs.edit().putString("alerts", kept.toString()).commit(); w.put("notified", now);
            }
        }
        prefs.edit().putString("watches", list.toString()).commit(); return alert;
    }
    public synchronized void language(String lang) { if (lang.matches("pt|en")) prefs.edit().putString("lang", lang).commit(); }
    public synchronized String language() { return "en".equals(prefs.getString("lang", "pt")) ? "en" : "pt"; }
    public synchronized void clear() { prefs.edit().clear().commit(); }
}
