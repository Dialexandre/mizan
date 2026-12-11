package com.mizan.app;
import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import org.json.*;
import java.util.*;
import java.util.concurrent.ExecutorService;

/** One foreground, explicitly requested approximate lookup. No coordinate persistence. */
public final class LocationLookup {
 public interface Callback { void done(JSONObject data,String error); }
 private final Activity activity; private final Handler main=new Handler(Looper.getMainLooper());private final ExecutorService executor;
 private Callback pending;private LocationListener listener;private Runnable timeout;
 public LocationLookup(Activity a,ExecutorService e){activity=a;executor=e;}
 public void start(Callback callback){if(pending!=null){callback.done(null,"location_busy");return;}pending=callback;if(activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED){activity.requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION},12);return;}locate();}
 public void permissionResult(){if(pending==null)return;if(activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED)locate();else finish(null,"location_unavailable");}
 @SuppressWarnings("deprecation")
 private void locate(){
  final Callback request=pending;
  try{LocationManager manager=(LocationManager)activity.getSystemService(Context.LOCATION_SERVICE);
   if(!Geocoder.isPresent()||!manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)){finish(null,"location_unavailable");return;}
   timeout=()->{if(pending==request)finish(null,"location_unavailable");};main.postDelayed(timeout,25000);
   listener=new LocationListener(){
    public void onLocationChanged(Location location){if(pending!=request)return;manager.removeUpdates(this);long age=SystemClock.elapsedRealtimeNanos()-location.getElapsedRealtimeNanos();if(age<0||age>120000000000L){finish(null,"location_unavailable");return;}
     executor.submit(()->{JSONObject result=null;try{List<Address> addresses=new Geocoder(activity,Locale.forLanguageTag("pt-BR")).getFromLocation(location.getLatitude(),location.getLongitude(),1);if(addresses!=null&&!addresses.isEmpty()){Address a=addresses.get(0);String postal=a.getPostalCode()==null?"":a.getPostalCode().replaceAll("[^0-9]","");if("BR".equals(a.getCountryCode())&&postal.matches("[0-9]{8}"))result=new JSONObject().put("postal",postal).put("city",a.getLocality()==null?"":a.getLocality()).put("region",a.getAdminArea()==null?"":a.getAdminArea());}}catch(Exception ignored){}final JSONObject answer=result;main.post(()->{if(pending==request)finish(answer,answer==null?"location_unavailable":null);});});
    }
    public void onStatusChanged(String provider,int status,Bundle extras){}
    public void onProviderEnabled(String provider){}
    public void onProviderDisabled(String provider){if(pending==request)finish(null,"location_unavailable");}
   };if(activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED){finish(null,"location_unavailable");return;}manager.requestSingleUpdate(LocationManager.NETWORK_PROVIDER,listener,Looper.getMainLooper());
  }catch(SecurityException e){finish(null,"location_unavailable");}catch(Exception e){finish(null,"location_unavailable");}
 }
 public void cancel(){if(pending!=null)finish(null,"location_unavailable");}
 private void finish(JSONObject data,String error){Callback callback=pending;pending=null;if(timeout!=null)main.removeCallbacks(timeout);if(listener!=null){try{((LocationManager)activity.getSystemService(Context.LOCATION_SERVICE)).removeUpdates(listener);}catch(Exception ignored){}listener=null;}if(callback!=null)callback.done(data,error);}
}
