package br.edu.etelvina.festival;
import android.app.Activity;
import android.Manifest;
import android.content.pm.PackageManager;
import java.util.Arrays;
import android.os.Bundle;
import android.net.Uri;
import android.view.Gravity;
import android.webkit.*;
import android.widget.*;

public final class FestivalActivity extends Activity {
    private WebView web;
    private PermissionRequest cameraRequest;
    private static final int CAMERA_REQUEST = 206;
    private boolean allowedCamera(PermissionRequest request) {
        Uri origin = request.getOrigin();
        String url = web.getUrl();
        return url != null && trusted(Uri.parse(url)) && "https".equals(origin.getScheme())
            && HOST.equals(origin.getHost()) && (origin.getPort() == -1 || origin.getPort() == 443)
            && Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
    }
    private void finishCamera(PermissionRequest request) {
        if (allowedCamera(request) && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
            request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else request.deny();
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == CAMERA_REQUEST && cameraRequest != null) {
            PermissionRequest request = cameraRequest;
            cameraRequest = null;
            finishCamera(request);
        }
    }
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
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                if (!allowedCamera(request) || cameraRequest != null) { request.deny(); return; }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    finishCamera(request);
                } else {
                    cameraRequest = request;
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_REQUEST);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (cameraRequest == request) cameraRequest = null;
            }
        });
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
