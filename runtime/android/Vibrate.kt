// Made by Meateorite. Buzzing.
package app.meateorite

import android.os.VibrationEffect
import android.os.Vibrator

@Suppress("DEPRECATION")
fun vibrate(seconds: Double) {
    if (seconds > 0) (phone.getSystemService("vibrator") as Vibrator).vibrate(VibrationEffect.createOneShot((seconds * 1000).toLong().coerceAtLeast(1), VibrationEffect.DEFAULT_AMPLITUDE))
}
