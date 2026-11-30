package com.andararejomakmur.devsalesos;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.BitmapFactory;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.os.Build;
import android.widget.RemoteViews;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "LiveTrackingNotification",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class LiveTrackingNotificationPlugin extends Plugin {
    private static final String CHANNEL_ID = "dsos_live_tracking_v2";
    // Gunakan NOTIFICATION_ID yang sama dengan BackgroundGeolocationService (28351)
    // agar di HP hanya tampil 1 notifikasi (bukan 2 notifikasi bertumpuk).
    private static final int NOTIFICATION_ID = 28351;

    private final ExecutorService geoExecutor = Executors.newSingleThreadExecutor();
    private double lastGeoLat = Double.NaN;
    private double lastGeoLng = Double.NaN;
    private long lastGeoTimeMs = 0L;
    private String cachedStreet = "";

    private void ensureChannel(NotificationManager manager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager != null) {
            NotificationChannel existing = manager.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Live Tracking SE",
                    NotificationManager.IMPORTANCE_LOW
                );
                channel.setDescription("Notifikasi live tracking posisi SE Developer Sales OS");
                channel.setShowBadge(false);
                manager.createNotificationChannel(channel);
            }
        }
    }

    private String resolveStreetSync(Context ctx, double lat, double lng, String streetHint) {
        long now = System.currentTimeMillis();
        boolean hasGoodHint = streetHint != null
            && !streetHint.trim().isEmpty()
            && !streetHint.startsWith("Koordinat ")
            && !streetHint.startsWith("Mendeteksi");

        float[] distRes = new float[1];
        boolean movedFar = Double.isNaN(lastGeoLat) || Double.isNaN(lastGeoLng);
        if (!movedFar) {
            Location.distanceBetween(lastGeoLat, lastGeoLng, lat, lng, distRes);
            movedFar = distRes[0] >= 40.0f;
        }

        if (!movedFar && (now - lastGeoTimeMs) < 20000L && !cachedStreet.isEmpty()) {
            return cachedStreet;
        }

        if (Geocoder.isPresent()) {
            try {
                Geocoder geocoder = new Geocoder(ctx, new Locale("id", "ID"));
                List<Address> list = geocoder.getFromLocation(lat, lng, 1);
                if (list != null && !list.isEmpty()) {
                    Address addr = list.get(0);
                    String road = addr.getThoroughfare();
                    String sub = addr.getSubLocality();
                    String city = addr.getSubAdminArea();
                    if (city == null || city.isEmpty()) city = addr.getLocality();
                    StringBuilder sb = new StringBuilder();
                    if (road != null && !road.isEmpty()) sb.append(road);
                    if (sub != null && !sub.isEmpty()) {
                        if (sb.length() > 0) sb.append(", ");
                        sb.append(sub);
                    }
                    if (city != null && !city.isEmpty()) {
                        if (sb.length() > 0) sb.append(", ");
                        sb.append(city);
                    }
                    String resolved = sb.toString().trim();
                    if (resolved.isEmpty() && addr.getAddressLine(0) != null) {
                        resolved = addr.getAddressLine(0);
                    }
                    if (!resolved.isEmpty()) {
                        cachedStreet = resolved;
                        lastGeoLat = lat;
                        lastGeoLng = lng;
                        lastGeoTimeMs = now;
                        return cachedStreet;
                    }
                }
            } catch (Exception ignored) {
                // Fallback ke streetHint dari JS Nominatim
            }
        }

        if (hasGoodHint) {
            cachedStreet = streetHint.trim();
            lastGeoLat = lat;
            lastGeoLng = lng;
            lastGeoTimeMs = now;
            return cachedStreet;
        }
        return !cachedStreet.isEmpty()
            ? cachedStreet
            : String.format(Locale.US, "%.5f, %.5f", lat, lng);
    }

    @PluginMethod
    public void ensurePermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        boolean granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || getPermissionState("notifications") == PermissionState.GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void showOrUpdate(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                JSObject ret = new JSObject();
                ret.put("shown", false);
                call.resolve(ret);
                return;
            }
        }

        final String title = call.getString("title", "Live Tracking Developer Sales OS Aktif");
        final double lat = call.getDouble("lat", Double.NaN);
        final double lng = call.getDouble("lng", Double.NaN);
        final int accuracy = call.getInt("accuracy", 15);
        final String speedText = call.getString("speedText", "");
        final String timeWib = call.getString("timeWib", "");
        final String streetHint = call.getString("streetHint", "");

        geoExecutor.execute(() -> {
            String street = (!Double.isNaN(lat) && !Double.isNaN(lng))
                ? resolveStreetSync(ctx, lat, lng, streetHint)
                : (streetHint != null && !streetHint.isEmpty() ? streetHint : "Lokasi aktif");

            String coordsLine = (!Double.isNaN(lat) && !Double.isNaN(lng))
                ? String.format(Locale.US, "Koordinat: %.5f, %.5f (±%dm)%s", lat, lng, accuracy, speedText)
                : "Koordinat: Memuat GPS...";
            String timeBadge = (timeWib != null && !timeWib.isEmpty()) ? "LIVE · " + timeWib : "LIVE";

            NotificationManager manager = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            ensureChannel(manager);

            Intent launchIntent = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            PendingIntent pendingIntent = null;
            if (launchIntent != null) {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                    ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    : PendingIntent.FLAG_UPDATE_CURRENT;
                pendingIntent = PendingIntent.getActivity(ctx, 0, launchIntent, flags);
            }

            RemoteViews collapsedView = new RemoteViews(ctx.getPackageName(), R.layout.notif_live_tracking_collapsed);
            collapsedView.setTextViewText(R.id.notif_title, title);
            collapsedView.setTextViewText(R.id.notif_time, timeBadge);
            collapsedView.setTextViewText(R.id.notif_location, "Lokasi: " + street);
            collapsedView.setTextViewText(R.id.notif_coords, coordsLine);

            RemoteViews expandedView = new RemoteViews(ctx.getPackageName(), R.layout.notif_live_tracking_expanded);
            expandedView.setTextViewText(R.id.notif_title, title);
            expandedView.setTextViewText(R.id.notif_time, timeBadge);
            expandedView.setTextViewText(R.id.notif_location, "Lokasi: " + street);
            expandedView.setTextViewText(R.id.notif_coords, coordsLine);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_devos)
                .setLargeIcon(BitmapFactory.decodeResource(ctx.getResources(), R.drawable.notif_logo_color))
                .setColor(0xFF0E6B8A)
                .setContentTitle(title)
                .setContentText("Lokasi: " + street)
                .setCustomContentView(collapsedView)
                .setCustomBigContentView(expandedView)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE);

            if (pendingIntent != null) {
                builder.setContentIntent(pendingIntent);
            }

            if (manager != null) {
                manager.notify(NOTIFICATION_ID, builder.build());
            }

            JSObject ret = new JSObject();
            ret.put("shown", true);
            ret.put("streetAddress", street);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void clear(PluginCall call) {
        NotificationManager manager = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.cancel(NOTIFICATION_ID);
        }
        call.resolve();
    }
}
