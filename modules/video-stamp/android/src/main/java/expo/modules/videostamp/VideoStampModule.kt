package expo.modules.videostamp

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.Presentation
import androidx.media3.effect.TextureOverlay
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/** Draws a see-through picture (logo and score) on every frame of a video. Output: 720 x 1280 MP4. */
@OptIn(UnstableApi::class)
class VideoStampModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("VideoStamp")

    AsyncFunction("stamp") { videoUri: String, pngUri: String, keepSound: Boolean, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val png = BitmapFactory.decodeFile(Uri.parse(pngUri).path) ?: throw IllegalArgumentException("Could not read the logo picture")
      val overlay = Bitmap.createScaledBitmap(png, WIDTH, HEIGHT, true)
      val out = File(context.cacheDir, "vybe-battle-${System.currentTimeMillis()}.mp4")

      val overlays: List<TextureOverlay> = listOf(BitmapOverlay.createStaticBitmapOverlay(overlay))
      val effects: List<Effect> = listOf(
        Presentation.createForWidthAndHeight(WIDTH, HEIGHT, Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP),
        OverlayEffect(overlays)
      )
      val item = EditedMediaItem.Builder(MediaItem.fromUri(Uri.parse(videoUri)))
        .setRemoveAudio(!keepSound)
        .setEffects(Effects(emptyList(), effects))
        .build()

      // Many phones record in HDR. Turn it into normal colours so it looks right everywhere.
      val composition = Composition.Builder(EditedMediaItemSequence.Builder(item).build())
        .setHdrMode(Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL)
        .build()

      Transformer.Builder(context)
        .addListener(object : Transformer.Listener {
          override fun onCompleted(composition: Composition, result: ExportResult) = promise.resolve(Uri.fromFile(out).toString())
          override fun onError(composition: Composition, result: ExportResult, e: ExportException) {
            out.delete()
            promise.reject("ERR_VIDEO_STAMP", "Could not make the video: ${e.errorCodeName}", e)
          }
        })
        .build()
        .start(composition, out.path)
    }.runOnQueue(Queues.MAIN)
  }

  private companion object {
    const val WIDTH = 720
    const val HEIGHT = 1280
  }
}
