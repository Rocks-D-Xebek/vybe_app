package expo.modules.healthprivacy

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Bundle

/** Opened by Health Connect when someone taps "privacy policy". Shows the VYBE policy in the browser. */
class PrivacyActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://govybe.fit/privacy")))
    } catch (_: ActivityNotFoundException) {
    }
    finish()
  }
}
