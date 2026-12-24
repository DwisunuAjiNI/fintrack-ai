package com.fintrack.ai

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private val appUrl = BankNotificationService.BASE_URL

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
        }

        webView.addJavascriptInterface(FinTrackBridge(this), "FinTrackAndroid")
        webView.webChromeClient = WebChromeClient()

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return false
                val urlStr = uri.toString()

                // Launch Google OAuth in Chrome Custom Tab so Google allows native login seamlessly
                if (urlStr.contains("/api/auth/google/start")) {
                    val androidAuthUrl = if (urlStr.contains("?")) {
                        "$urlStr&platform=android"
                    } else {
                        "$urlStr?platform=android"
                    }
                    openInCustomTab(androidAuthUrl)
                    return true
                }

                // External links (e.g., GitHub Releases, Google Cloud) open in external browser
                if (!urlStr.startsWith(appUrl)) {
                    openInCustomTab(urlStr)
                    return true
                }

                return false
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        if (!handleAuthDeepLink(intent)) {
            webView.loadUrl(appUrl)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleAuthDeepLink(intent)
    }

    private fun handleAuthDeepLink(intent: Intent?): Boolean {
        val data: Uri = intent?.data ?: return false
        if (data.scheme == "fintrack" && data.host == "auth") {
            val session = data.getQueryParameter("session").orEmpty()
            val webhookToken = data.getQueryParameter("webhook_token").orEmpty()
            if (webhookToken.isNotEmpty()) {
                getSharedPreferences(BankNotificationService.PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(BankNotificationService.KEY_WEBHOOK_TOKEN, webhookToken)
                    .apply()
            }
            if (session.isNotEmpty()) {
                webView.loadUrl("$appUrl/api/auth/android-session?session=${Uri.encode(session)}")
                return true
            }
        }
        return false
    }

    private fun openInCustomTab(url: String) {
        try {
            val customTabsIntent = CustomTabsIntent.Builder().build()
            customTabsIntent.launchUrl(this, Uri.parse(url))
        } catch (_: Exception) {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }
    }

    inner class FinTrackBridge(private val ctx: Context) {
        @JavascriptInterface
        fun isNotificationPermissionGranted(): Boolean {
            val cn = ComponentName(ctx, BankNotificationService::class.java)
            val flat = Settings.Secure.getString(ctx.contentResolver, "enabled_notification_listeners") ?: ""
            return flat.contains(cn.flattenToString()) || flat.contains(ctx.packageName)
        }

        @JavascriptInterface
        fun openNotificationSettings() {
            runOnUiThread {
                val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                ctx.startActivity(intent)
            }
        }

        @JavascriptInterface
        fun syncWebhookToken(token: String) {
            if (token.isNotBlank()) {
                ctx.getSharedPreferences(BankNotificationService.PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(BankNotificationService.KEY_WEBHOOK_TOKEN, token.trim())
                    .apply()
            }
        }

        @JavascriptInterface
        fun getInstalledBanks(): String {
            val pm = ctx.packageManager
            val bankPackages = mapOf(
                "bank_jago" to listOf("com.jago.digitalBanking"),
                "livin_mandiri" to listOf("id.bmri.livin"),
                "bca" to listOf("com.bca", "com.bca.mybca.omni.android"),
                "bni" to listOf("src.com.bni", "id.bni.wondr"),
                "bsi" to listOf("com.bsm.activity2", "id.co.bankbsi.byond"),
                "bri" to listOf("id.co.bri.brimo"),
                "btn" to listOf("id.co.btn.mobilebanking.android")
            )
            val installed = mutableListOf<String>()
            for ((bankId, pkgs) in bankPackages) {
                val found = pkgs.any { pkg ->
                    try {
                        pm.getPackageInfo(pkg, 0)
                        true
                    } catch (_: Exception) {
                        false
                    }
                }
                if (found) installed.add("\"$bankId\"")
            }
            return "[${installed.joinToString(",")}]"
        }
    }
}
