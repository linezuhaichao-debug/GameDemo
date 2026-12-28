package com.gulptown.demo;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** 单页离线游戏。只消费 APK 内的入口，不从 Intent 或外部存储取地址。 */
public final class MainActivity extends Activity {
    private static final String ENTRY = "file:///android_asset/index.html";
    private WebView game;
    private boolean loaded;
    private int safeTop;
    private int safeBottom;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams params = window.getAttributes();
            params.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(params);
        }

        game = new WebView(this);
        game.setBackgroundColor(0xFF55C6FF);
        game.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setHorizontalScrollBarEnabled(false);
        game.setVerticalScrollBarEnabled(false);
        configureOfflinePage(game);
        game.setOnApplyWindowInsetsListener(this::applyInsets);
        setContentView(game);
        enterImmersiveMode();
        game.loadUrl(ENTRY);
    }

    @SuppressWarnings("deprecation")
    private void configureOfflinePage(WebView view) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // 此开关本身不限于 assets；下方 WebViewClient 限制入口与请求，页面不接受外部地址。
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        view.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage message) {
                if (message.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.e("GulpTown", "WebView L" + message.lineNumber() + ": " + message.message());
                }
                return true;
            }
        });
        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                // 首次 loadUrl 由宿主发起，不经过此回调；拒绝网页发起的所有跳转。
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                if (request.isForMainFrame() && ENTRY.equals(request.getUrl().toString())
                        && "GET".equals(request.getMethod())) return null;
                if (!request.isForMainFrame() && "data".equals(request.getUrl().getScheme())) return null;
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, null);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                if (v == game && ENTRY.equals(url)) {
                    loaded = true;
                    updateHudInsets();
                }
            }
        });
    }

    @SuppressWarnings("deprecation")
    private WindowInsets applyInsets(View view, WindowInsets insets) {
        // 滑出临时系统栏时保留同一块安全区，避免 3D 画布随手势来回缩放。
        int top, bottom;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets safe = insets.getInsetsIgnoringVisibility(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.mandatorySystemGestures());
            top = safe.top;
            bottom = safe.bottom;
        } else {
            top = insets.getStableInsetTop();
            bottom = insets.getStableInsetBottom();
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout cutout = insets.getDisplayCutout();
                if (cutout != null) {
                    top = Math.max(top, cutout.getSafeInsetTop());
                    bottom = Math.max(bottom, cutout.getSafeInsetBottom());
                }
            }
            if (Build.VERSION.SDK_INT >= 29) {
                bottom = Math.max(bottom, insets.getMandatorySystemGestureInsets().bottom);
            }
        }
        if (safeTop != top || safeBottom != bottom) {
            safeTop = top;
            safeBottom = bottom;
            updateHudInsets();
        }
        return insets;
    }

    private void updateHudInsets() {
        if (!loaded || game == null) return;
        // WebView 不可靠地支持 View padding。用页面已有的安全区变量挪动交互层，
        // 让 viewport-fit=cover 的背景和 WebGL 画布仍使用完整窗口高度。
        game.evaluateJavascript("(function(){var s=document.documentElement.style,d=window.devicePixelRatio||1;"
                + "s.setProperty('--safe','max(13px,env(safe-area-inset-top,0px),'+Math.ceil(" + safeTop + "/d)+'px)');"
                + "s.setProperty('--bottom','max(15px,env(safe-area-inset-bottom,0px),'+Math.ceil(" + safeBottom + "/d)+'px)');"
                + "})()", null);
    }

    @SuppressWarnings("deprecation")
    private void enterImmersiveMode() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                    | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused && game != null) enterImmersiveMode();
    }

    @Override
    protected void onPause() {
        // 使页面进入 hidden，触发游戏已有的 visibilitychange：清理拖动、重置 SoundKit。
        game.setVisibility(View.INVISIBLE);
        game.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        game.onResume();
        game.setVisibility(View.VISIBLE);
        game.requestApplyInsets();
        enterImmersiveMode();
    }

    @Override
    protected void onDestroy() {
        game.stopLoading();
        if (game.getParent() instanceof ViewGroup) ((ViewGroup) game.getParent()).removeView(game);
        game.destroy();
        game = null;
        super.onDestroy();
    }
}
