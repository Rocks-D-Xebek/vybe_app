import { requireOptionalNativeModule } from 'expo';

const native = requireOptionalNativeModule<{ stamp(video: string, png: string, keepSound: boolean): Promise<string> }>('VideoStamp');
/** Puts the logo and score picture on the video (Android app only). Returns the new video file. */
export async function stampVideo(video: string, png: string, keepSound = false) {
  if (!native) throw new Error('Videos work in the VYBE Android app only.');
  return native.stamp(video, png, keepSound);
}
