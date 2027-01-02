package com.herkulfinans.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    private static final String VIRTUAL_HOST = "app.herkulfinans.local";
    private static final String START_URL = "https://" + VIRTUAL_HOST + "/index.html";
    private static final int FILE_CHOOSER_REQ = 1001;
    private static final int NOTIF_PERM_REQ = 1002;
    private static final int REMINDER_ALARM_REQ = 2001;

    private static final int MAX_BACKUP_BYTES = 10 * 1024 * 1024;
    private static final int MAX_SHARE_CHARS = 400_000;
    private static final int MAX_NOTIF_TITLE_CHARS = 120;
    private static final int MAX_NOTIF_BODY_CHARS = 500;
    private static final Pattern SAFE_FILENAME_PATTERN = Pattern.compile("^[A-Za-z0-9._-]{1,120}$");
    private static final Set<String> ALLOWED_MIME_TYPES = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList("application/json", "text/csv", "text/plain"))
    );
    private static final Set<String> ALLOWED_EXTERNAL_SCHEMES = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList("https", "http", "mailto"))
    );

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;

    @SuppressWarnings("deprecation")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        PaymentReminderReceiver.ensureChannel(this);
        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIF_PERM_REQ);
            }
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#070B14"));
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setGeolocationEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);

        webView.addJavascriptInterface(new AndroidBridge(), "HerkulAndroid");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null
                        && "https".equalsIgnoreCase(uri.getScheme())
                        && VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) {
                    String assetPath = resolveSafeAssetPath(uri.getPath());
                    if (assetPath == null || !assetPath.startsWith("www/")) {
                        return new WebResourceResponse(
                                "text/plain",
                                "UTF-8",
                                403,
                                "Forbidden",
                                Collections.emptyMap(),
                                null
                        );
                    }
                    try {
                        InputStream is = getAssets().open(assetPath);
                        return new WebResourceResponse(guessMimeType(assetPath), "UTF-8", is);
                    } catch (Exception e) {
                        // SPA fallback to index.html for unknown routes
                        try {
                            InputStream is = getAssets().open("www/index.html");
                            return new WebResourceResponse("text/html", "UTF-8", is);
                        } catch (Exception ignored) {
                            return null;
                        }
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) {
                    return true;
                }
                String scheme = uri.getScheme();
                if ("https".equalsIgnoreCase(scheme)
                        && VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                if (scheme != null && ALLOWED_EXTERNAL_SCHEMES.contains(scheme.toLowerCase(Locale.ROOT))) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView webView,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams
            ) {
                if (MainActivity.this.filePathCallback != null) {
                    MainActivity.this.filePathCallback.onReceiveValue(null);
                }
                MainActivity.this.filePathCallback = filePathCallback;

                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(intent, "Dosya Seç"), FILE_CHOOSER_REQ);
                    return true;
                } catch (Exception e) {
                    MainActivity.this.filePathCallback = null;
                    return false;
                }
            }
        });

        webView.loadUrl(START_URL);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQ && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null && data.getData() != null) {
                results = new Uri[]{data.getData()};
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private long lastBackPressMs = 0;

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){ return window.__herkulOnBackPressed ? window.__herkulOnBackPressed() : false; })();",
                value -> {
                    if ("true".equals(value)) {
                        return;
                    }
                    if (webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }
                    long now = System.currentTimeMillis();
                    if (now - lastBackPressMs < 2000) {
                        MainActivity.super.onBackPressed();
                    } else {
                        lastBackPressMs = now;
                        Toast.makeText(MainActivity.this, "Çıkmak için tekrar geri tuşuna basın", Toast.LENGTH_SHORT).show();
                    }
                }
            );
        } else {
            super.onBackPressed();
        }
    }

    private String resolveSafeAssetPath(String rawPath) {
        if (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath)) {
            return "www/index.html";
        }
        if (rawPath.indexOf('\\') >= 0 || rawPath.indexOf('\0') >= 0) {
            return null;
        }
        String[] segments = rawPath.split("/");
        StringBuilder sb = new StringBuilder("www");
        boolean hasSegment = false;
        for (String seg : segments) {
            if (seg.isEmpty() || ".".equals(seg)) {
                continue;
            }
            if ("..".equals(seg) || seg.contains("..")) {
                return null;
            }
            sb.append('/').append(seg);
            hasSegment = true;
        }
        return hasSegment ? sb.toString() : "www/index.html";
    }

    private static String clampText(String input, int maxChars, String fallback) {
        if (input == null) {
            return fallback;
        }
        String trimmed = input.trim();
        if (trimmed.isEmpty()) {
            return fallback;
        }
        return trimmed.length() > maxChars ? trimmed.substring(0, maxChars) : trimmed;
    }

    private String guessMimeType(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    private class AndroidBridge {
        @JavascriptInterface
        public String saveBackupFile(String filename, String content, String mimeType) {
            if (filename == null || content == null || mimeType == null) {
                return "error:invalid_input";
            }
            String safeName = filename.trim();
            if (safeName.isEmpty()
                    || safeName.startsWith(".")
                    || safeName.contains("/")
                    || safeName.contains("\\")
                    || safeName.contains("..")
                    || safeName.indexOf('\0') >= 0
                    || !SAFE_FILENAME_PATTERN.matcher(safeName).matches()) {
                return "error:invalid_filename";
            }
            String normalizedMime = mimeType.split(";")[0].trim().toLowerCase(Locale.ROOT);
            if (!ALLOWED_MIME_TYPES.contains(normalizedMime)) {
                return "error:invalid_mime";
            }
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_BACKUP_BYTES) {
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "Yedek dosyası çok büyük (en fazla 10 MB).",
                        Toast.LENGTH_LONG
                ).show());
                return "error:content_too_large";
            }
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, normalizedMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/HerkulFinans");
                    ContentResolver resolver = getContentResolver();
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        try (OutputStream out = resolver.openOutputStream(uri)) {
                            if (out != null) {
                                out.write(bytes);
                                out.flush();
                            }
                        }
                        runOnUiThread(() -> Toast.makeText(
                                MainActivity.this,
                                "Yedek İndirilenler/HerkulFinans klasörüne kaydedildi: " + safeName,
                                Toast.LENGTH_LONG
                        ).show());
                        return "ok";
                    }
                }
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir == null) {
                    return "error:storage_unavailable";
                }
                if (!dir.exists() && !dir.mkdirs()) {
                    return "error:storage_unavailable";
                }
                File outFile = new File(dir, safeName);
                String canonicalDir = dir.getCanonicalPath();
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.startsWith(canonicalDir + File.separator)) {
                    return "error:invalid_path";
                }
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                }
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "Yedek kaydedildi: " + safeName,
                        Toast.LENGTH_LONG
                ).show());
                return "ok";
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "Yedekleme sırasında bir hata oluştu.",
                        Toast.LENGTH_LONG
                ).show());
                return "error:io_failed";
            }
        }

        @JavascriptInterface
        public void shareText(String title, String content) {
            if (content == null || content.isEmpty()) {
                return;
            }
            if (content.length() > MAX_SHARE_CHARS) {
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "Paylaşım metni çok büyük. Lütfen JSON dosyası olarak dışa aktarın.",
                        Toast.LENGTH_LONG
                ).show());
                return;
            }
            String safeTitle = clampText(title, MAX_NOTIF_TITLE_CHARS, "Herkül Finans");
            try {
                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                sendIntent.setType("text/plain");
                sendIntent.putExtra(Intent.EXTRA_SUBJECT, safeTitle);
                sendIntent.putExtra(Intent.EXTRA_TEXT, content);
                startActivity(Intent.createChooser(sendIntent, safeTitle));
            } catch (RuntimeException e) {
                runOnUiThread(() -> Toast.makeText(
                        MainActivity.this,
                        "Paylaşım başlatılamadı. Dosya olarak dışa aktarmayı deneyin.",
                        Toast.LENGTH_LONG
                ).show());
            }
        }

        @JavascriptInterface
        public void setThemeColors(String bgHex, boolean isLight) {
            runOnUiThread(() -> {
                try {
                    int color = Color.parseColor(bgHex);
                    Window window = getWindow();
                    window.setStatusBarColor(color);
                    window.setNavigationBarColor(color);
                    webView.setBackgroundColor(color);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        int flags = window.getDecorView().getSystemUiVisibility();
                        if (isLight) {
                            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        } else {
                            flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                        }
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                            if (isLight) {
                                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                            } else {
                                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                            }
                        }
                        window.getDecorView().setSystemUiVisibility(flags);
                    }
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void schedulePaymentReminders(boolean enabled, int hour, String title, String body) {
            try {
                SharedPreferences prefs = getSharedPreferences(
                        PaymentReminderReceiver.PREFS_NAME,
                        Context.MODE_PRIVATE
                );
                int safeHour = Math.max(0, Math.min(23, hour));
                String safeTitle = clampText(title, MAX_NOTIF_TITLE_CHARS, "Herkül Finans — Ödeme Hatırlatıcısı");
                String safeBody = clampText(body, MAX_NOTIF_BODY_CHARS, "Yaklaşan ödemelerinizi kontrol edin.");
                prefs.edit()
                        .putBoolean(PaymentReminderReceiver.KEY_ENABLED, enabled)
                        .putInt(PaymentReminderReceiver.KEY_HOUR, safeHour)
                        .putString(PaymentReminderReceiver.KEY_TITLE, safeTitle)
                        .putString(PaymentReminderReceiver.KEY_BODY, safeBody)
                        .apply();

                AlarmManager alarmManager = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (alarmManager == null) return;

                Intent intent = new Intent(MainActivity.this, PaymentReminderReceiver.class);
                int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    piFlags |= PendingIntent.FLAG_IMMUTABLE;
                }
                PendingIntent pi = PendingIntent.getBroadcast(
                        MainActivity.this,
                        REMINDER_ALARM_REQ,
                        intent,
                        piFlags
                );

                alarmManager.cancel(pi);
                if (!enabled) return;

                Calendar cal = Calendar.getInstance();
                cal.set(Calendar.HOUR_OF_DAY, safeHour);
                cal.set(Calendar.MINUTE, 0);
                cal.set(Calendar.SECOND, 0);
                cal.set(Calendar.MILLISECOND, 0);
                if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
                    cal.add(Calendar.DAY_OF_YEAR, 1);
                }

                alarmManager.setInexactRepeating(
                        AlarmManager.RTC_WAKEUP,
                        cal.getTimeInMillis(),
                        AlarmManager.INTERVAL_DAY,
                        pi
                );
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void sendTestNotification(String title, String body) {
            String safeTitle = clampText(title, MAX_NOTIF_TITLE_CHARS, "Herkül Finans — Ödeme Hatırlatıcısı");
            String safeBody = clampText(body, MAX_NOTIF_BODY_CHARS, "Yaklaşan ödemelerinizi kontrol edin.");
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIF_PERM_REQ);
                    Toast.makeText(
                            MainActivity.this,
                            "Lütfen bildirim iznini onaylayıp tekrar deneyin",
                            Toast.LENGTH_SHORT
                    ).show();
                    return;
                }
                PaymentReminderReceiver.showNotification(MainActivity.this, safeTitle, safeBody, 2002);
            });
        }
    }
}

