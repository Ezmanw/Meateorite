// Made by Meateorite. Short sounds.
package app.meateorite

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri

fun playSound(file: String) {
    val player = MediaPlayer()
    player.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
    try {
        if (file.startsWith("content:")) player.setDataSource(phone, Uri.parse(file))
        else phone.assets.openFd(file).use { player.setDataSource(it.fileDescriptor, it.startOffset, it.length) }
    } catch (problem: java.io.IOException) {
        player.release()
        fail("I can't find the sound \"$file\".")
    }
    player.setOnCompletionListener { it.release() }
    player.setOnErrorListener { it, _, _ -> it.release(); true }
    player.setOnPreparedListener { it.start() }
    player.prepareAsync()
}
