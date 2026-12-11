package com.mizan.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.work.*;
import org.json.*;
import java.text.NumberFormat;
import java.util.*;

/** Background checks use public HTTP catalogues only; never opens browser tabs. */
public final class PriceWorker extends Worker {
    public PriceWorker(@NonNull Context context, @NonNull WorkerParameters parameters) { super(context, parameters); }
    @NonNull @Override public Result doWork() {
        try {
            LocalState state = LocalState.get(getApplicationContext()); JSONArray watches = state.watches(), stores = DirectStores.registry(getApplicationContext()).getJSONArray("stores");
            for (int i = 0; i < watches.length() && !isStopped(); i++) {
                JSONObject w = watches.getJSONObject(i); long last = Math.max(w.optLong("checked"), w.optLong("attempted"));
                if (System.currentTimeMillis() - last < w.optInt("hours", 6) * 3600000L) continue;
                JSONObject offer = DirectStores.bestForWatch(stores, w.getString("query"));
                JSONObject alert = state.observe(w.getString("id"), offer);
                if (alert != null) notifyPrice(getApplicationContext(), state.language(), alert);
            }
            return Result.success();
        } catch (Exception e) { return getRunAttemptCount() < 2 ? Result.retry() : Result.failure(); }
    }
    public static void notifyPrice(Context c, String lang, JSONObject alert) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        String channelName = lang.equals("en") ? "Price alerts" : lang.equals("es") ? "Alertas de precio" : "Alertas de preço";
        nm.createNotificationChannel(new NotificationChannel("price-alerts", channelName, NotificationManager.IMPORTANCE_DEFAULT));
        Intent intent = new Intent(c, MainActivity.class).putExtra("openAlerts", true);
        PendingIntent tap = PendingIntent.getActivity(c, alert.optString("id").hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NumberFormat money = NumberFormat.getCurrencyInstance(lang.equals("en") ? Locale.US : lang.equals("es") ? new Locale("es", "ES") : new Locale("pt", "BR")); money.setCurrency(Currency.getInstance("BRL"));
        String title = lang.equals("en") ? "Your price is here" : lang.equals("es") ? "Tu precio llegó" : "Seu preço chegou";
        Notification n = new Notification.Builder(c, "price-alerts").setSmallIcon(R.drawable.ic_notification).setContentTitle(title + " · Mizan").setContentText(alert.optString("query") + " · " + money.format(alert.optDouble("price"))).setContentIntent(tap).setAutoCancel(true).build();
        nm.notify(alert.optString("id").hashCode(), n);
    }
}
