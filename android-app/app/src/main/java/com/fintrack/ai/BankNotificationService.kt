package com.fintrack.ai

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

class BankNotificationService : NotificationListenerService() {

    companion object {
        private const val TAG = "FinTrackNotif"
        const val PREFS_NAME = "fintrack_prefs"
        const val KEY_WEBHOOK_TOKEN = "webhook_token"
        const val BASE_URL = "https://fintrack-ai-self.vercel.app"
    }

    private val executor = Executors.newSingleThreadExecutor()
    private val recentHashes = ConcurrentHashMap<String, Long>()

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = (sbn.packageName ?: "").lowercase()

        // Strictly filter ONLY supported Indonesian banks (Jago, Livin', BCA, BNI, BSI, BRI, BTN) for privacy
        val bankAppLabel = when {
            pkg.contains("jago") -> "Bank Jago"
            pkg.contains("livin") || pkg.contains("mandiri") || pkg.contains("bmri") -> "Livin' by Mandiri"
            pkg.contains("bca") || pkg.contains("mybca") -> "BCA"
            pkg.contains("bni") || pkg.contains("wondr") -> "BNI"
            pkg.contains("bsi") || pkg.contains("bsm") || pkg.contains("byond") -> "BSI"
            pkg.contains("brimo") || pkg.contains("id.co.bri") -> "BRI"
            pkg.contains("id.co.btn") || pkg.contains("btn.mobile") -> "BTN"
            else -> return
        }

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
        val normalText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val body = if (bigText.length >= normalText.length && bigText.isNotEmpty()) bigText else normalText

        if (title.isEmpty() && body.isEmpty()) return

        // Ignore duplicate notification updates within 15 seconds
        val fingerprint = "$pkg|$title|$body"
        val now = System.currentTimeMillis()
        val prev = recentHashes[fingerprint]
        if (prev != null && now - prev < 15_000L) return
        recentHashes[fingerprint] = now
        if (recentHashes.size > 60) {
            recentHashes.entries.removeIf { now - it.value > 60_000L }
        }

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val token = prefs.getString(KEY_WEBHOOK_TOKEN, "")?.trim().orEmpty()
        if (token.isEmpty()) {
            Log.d(TAG, "Webhook token belum tersimpan, melewati notifikasi.")
            return
        }

        executor.execute {
            postToFinTrack(token, bankAppLabel, title, body)
        }
    }

    private fun postToFinTrack(token: String, appLabel: String, title: String, text: String) {
        var conn: HttpURLConnection? = null
        try {
            val encodedToken = URLEncoder.encode(token, "UTF-8")
            val url = URL("$BASE_URL/api/webhook/notify?token=$encodedToken")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 10_000
                readTimeout = 15_000
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            }

            val payload = JSONObject().apply {
                put("app", appLabel)
                put("title", title)
                put("text", text)
            }

            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(payload.toString())
                writer.flush()
            }

            val code = conn.responseCode
            Log.d(TAG, "Forwarded $appLabel notification -> HTTP $code")
        } catch (e: Exception) {
            Log.e(TAG, "Failed to forward notification: ${e.message}")
        } finally {
            conn?.disconnect()
        }
    }
}
