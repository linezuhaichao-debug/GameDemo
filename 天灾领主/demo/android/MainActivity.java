package com.galehold.lords.demo;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;

public final class MainActivity extends Activity {
    private WebView game;
    private static final String PAGE = "file:///android_asset/index.html";

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        final FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xff122337);
        game = new WebView(this);
        game.setBackgroundColor(0xff122337);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false); // Android asset URLs remain available.
        settings.setBlockNetworkLoads(true);
        settings.setTextZoom(100);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !PAGE.equals(req.getUrl().toString());
            }
        });
        frame.addView(game);
        if (Build.VERSION.SDK_INT >= 28) {
            frame.setOnApplyWindowInsetsListener((v, insets) -> {
                DisplayCutout cutout = insets.getDisplayCutout();
                if(cutout==null) v.setPadding(0,0,0,0);
                else v.setPadding(cutout.getSafeInsetLeft(),cutout.getSafeInsetTop(),
                        cutout.getSafeInsetRight(),cutout.getSafeInsetBottom());
                return insets;
            });
        }
        setContentView(frame);
        fullscreen();
        game.loadUrl(PAGE);
    }
    private void fullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN |
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullscreen();
    }
    @Override public void onBackPressed() {
        game.evaluateJavascript("window.handleDeviceBack && window.handleDeviceBack()", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }
    @Override protected void onPause() {
        game.evaluateJavascript("window.suspendGame && window.suspendGame()", null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }
    @Override protected void onDestroy() {
        if (game != null) {
            ((FrameLayout)game.getParent()).removeView(game);
            game.destroy();
        }
        super.onDestroy();
    }
}
