package br.edu.etelvina.festival;
import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.view.Gravity;
import android.webkit.*;
import android.widget.*;

public final class FestivalActivity extends Activity {
    private WebView web;
    private static final String HOST = "www.institutointegro.com.br";
    private static final String PATH = "/festival-etelvina-2026/";
    private String address() {
        return "https://" + HOST + PATH + "?app=" + (getPackageName().endsWith(".admin") ? "admin" : "caixa");
    }
    private boolean trusted(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && PATH.equals(uri.getPath());
    }
    public void onCreate(Bundle state) {
        super.onCreate(state);
        setTitle(getPackageName().endsWith(".admin") ? "Administração do festival" : "Caixa do festival");
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !trusted(req.getUrl());
            }
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !trusted(Uri.parse(url));
            }
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
                if (req.isForMainFrame()) connectionError();
            }
            public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse error) {
                if (req.isForMainFrame() && error.getStatusCode() >= 400) connectionError();
            }
        });
        setContentView(web);
        if (state == null || web.restoreState(state) == null) web.loadUrl(address());
    }
    private void connectionError() {
        LinearLayout box = new LinearLayout(this);
        box.setGravity(Gravity.CENTER);
        box.setOrientation(LinearLayout.VERTICAL);
        TextView msg = new TextView(this);
        msg.setText("Não foi possível abrir o festival. Verifique a internet.");
        Button retry = new Button(this);
        retry.setText("Tentar novamente");
        retry.setOnClickListener(v -> { setContentView(web); web.loadUrl(address()); });
        box.addView(msg); box.addView(retry); setContentView(box);
    }
    protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); web.saveState(state); }
}
