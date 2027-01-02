package com.herkulfinans.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

public class PaymentReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "herkul_payment_reminders";
    public static final String PREFS_NAME = "herkul_reminders";
    public static final String KEY_ENABLED = "enabled";
    public static final String KEY_TITLE = "title";
    public static final String KEY_BODY = "body";
    public static final String KEY_HOUR = "hour";

    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_ENABLED, true)) {
            return;
        }
        String title = prefs.getString(KEY_TITLE, "Herkül Finans — Ödeme Hatırlatıcısı");
        String body = prefs.getString(KEY_BODY, "Yaklaşan ödemelerinizi kontrol edin.");
        showNotification(context, title, body, 2001);
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager =
                    (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Ödeme Hatırlatıcıları",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("Yaklaşan abonelik, kredi ve düzenli ödeme hatırlatıcıları");
            manager.createNotificationChannel(channel);
        }
    }

    public static void showNotification(Context context, String title, String body, int notificationId) {
        ensureChannel(context);
        NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(context, 0, launchIntent, piFlags);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(context, CHANNEL_ID)
                : new Notification.Builder(context);

        String safeTitle = (title != null && !title.trim().isEmpty())
                ? title
                : "Herkül Finans — Ödeme Hatırlatıcısı";
        String safeBody = body != null ? body : "";

        builder.setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(safeTitle)
                .setContentText(safeBody)
                .setStyle(new Notification.BigTextStyle().bigText(safeBody))
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

        try {
            manager.notify(notificationId, builder.build());
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS permission not granted on Android 13+
        }
    }
}
