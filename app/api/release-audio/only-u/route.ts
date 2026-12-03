import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isOnlyUReleased } from "@/content/only-u-campaign";
import { decryptReleaseAudio } from "@/lib/encrypted-release-audio";
import { scheduledAudioResponse } from "@/lib/scheduled-release-audio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function serve(request: Request, head = false) {
  if (!isOnlyUReleased()) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const key = process.env.ONLY_U_AUDIO_KEY;
  if (!key || !/^[a-f0-9]{64}$/i.test(key)) {
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const encrypted = await readFile(join(process.cwd(), "assets/releases/only-u.mp3.enc"));
  const audio = decryptReleaseAudio(encrypted, key);
  return scheduledAudioResponse(audio, request.headers.get("range"), head);
}

export async function GET(request: Request) { return serve(request); }
export async function HEAD(request: Request) { return serve(request, true); }
