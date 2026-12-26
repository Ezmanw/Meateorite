// Made by Meateorite. Music that keeps playing in the background, with controls
// on the lock screen and in the notifications.
package app.meateorite

import android.content.ComponentName
import androidx.compose.runtime.*
import androidx.media3.common.*
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.*
import kotlinx.coroutines.*

class MusicService : MediaSessionService() {
    private var session: MediaSession? = null

    override fun onCreate() {
        super.onCreate()
        val player = ExoPlayer.Builder(this)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true)
            .setHandleAudioBecomingNoisy(true).setWakeMode(C.WAKE_MODE_NETWORK).build()
        val open = packageManager.getLaunchIntentForPackage(packageName)
        val tap = android.app.PendingIntent.getActivity(this, 0, open, android.app.PendingIntent.FLAG_IMMUTABLE)
        session = MediaSession.Builder(this, player).setSessionActivity(tap).build()
    }

    override fun onGetSession(controller: MediaSession.ControllerInfo) = session

    override fun onDestroy() {
        session?.run { player.release(); release() }
        session = null
        super.onDestroy()
    }
}

object Music {
    var playing by mutableStateOf(false)
    var position by mutableDoubleStateOf(0.0)
    var length by mutableDoubleStateOf(0.0)
    private var player: MediaController? = null

    private suspend fun connect(): MediaController = player ?: suspendCancellableCoroutine { waiting ->
        val asking = MediaController.Builder(phone, SessionToken(phone, ComponentName(phone, MusicService::class.java))).buildAsync()
        asking.addListener({
            waiting.resumeWith(runCatching {
                asking.get().also {
                    player = it
                    it.addListener(object : Player.Listener {
                        override fun onIsPlayingChanged(isPlaying: Boolean) { playing = isPlaying; look() }
                        override fun onPlayerError(error: PlaybackException) { say("I can't play that music: " + error.errorCodeName) }
                    })
                    scope.launch { while (true) { look(); delay(200) } }
                }
            })
        }, phone.mainExecutor)
    }

    private fun look() {
        val p = player ?: return
        position = p.currentPosition / 1000.0
        length = if (p.duration == C.TIME_UNSET) 0.0 else p.duration / 1000.0
    }

    fun play(file: String, title: String, again: Boolean) = act {
        val address = if (Regex("^(content|https?):.*").matches(file)) file else "asset:///$file"
        connect().run {
            setMediaItem(MediaItem.Builder().setUri(address).setMediaId(address)
                .setRequestMetadata(MediaItem.RequestMetadata.Builder().setMediaUri(android.net.Uri.parse(address)).build())
                .setMediaMetadata(MediaMetadata.Builder().setTitle(title).build()).build())
            repeatMode = if (again) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
            prepare()
            play()
        }
    }

    fun pause() { player?.pause() }
    fun resume() { player?.play() }
    fun stop() { player?.run { stop(); clearMediaItems() } }
    fun goTo(seconds: Double) { player?.seekTo((seconds * 1000).toLong()); look() }
}
