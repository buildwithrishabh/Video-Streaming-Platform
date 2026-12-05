import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function probeVideo(filePath) {
  const args = [
    "-v",
    "quiet",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    filePath,
  ];

  const { stdout } = await execFileAsync("ffprobe", args, { timeout: 30_000 });

  const data = JSON.parse(stdout);

  const videoStream = data.streams?.find((s) => s.codec_type === "video");
  const audioStream = data.streams?.find((s) => s.codec_type === "audio");

  if (!videoStream) {
    throw new Error("No video stream found in uploaded file");
  }

  return {
    durationSec: Math.round(Number(data.format?.duration || 0)),
    width: Number(videoStream.width),
    height: Number(videoStream.height),
    codec: videoStream.codec_name,
    hasAudio: Boolean(audioStream),
  };
}
