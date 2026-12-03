import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { decryptReleaseAudio } from "@/lib/encrypted-release-audio";
import { scheduledAudioResponse } from "@/lib/scheduled-release-audio";
import { hostedWrappedMasterUrl, publishedWrappedAudio, wrappedMasterKey } from "@/lib/wrapped-publication";
import { allowWrappedReview } from "@/lib/wrapped-review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ version: string }> };

// Share one authenticated buffer across concurrent media requests on this instance.
let hostedMaster: Promise<Buffer> | undefined;

function readHostedMaster(key: string) {
  hostedMaster ??= readFile(join(process.cwd(), "assets/releases/wrapped-2026.mp3.enc"))
    .then((encrypted) => decryptReleaseAudio(encrypted, key))
    .catch((error: unknown) => {
      hostedMaster = undefined;
      throw error;
    });
  return hostedMaster;
}

function unavailable(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

async function serve(request: Request, context: Context, head = false) {
  const { version } = await context.params;
  const localReview = allowWrappedReview(request.headers.get("host"));
  const key = wrappedMasterKey();
  if (version === "master" && key && (localReview || publishedWrappedAudio()?.master === hostedWrappedMasterUrl)) {
    try {
      return scheduledAudioResponse(await readHostedMaster(key), request.headers.get("range"), head);
    } catch {
      return unavailable(503);
    }
  }
  if (!localReview) return unavailable(404);
  const file =
    version === "master"
      ? process.env.WRAPPED_MASTER_PATH
      : version === "mix"
        ? process.env.WRAPPED_MIX_PATH
        : undefined;
  if (!file) return unavailable(404);
  try {
    return scheduledAudioResponse(
      await readFile(file),
      request.headers.get("range"),
      head,
    );
  } catch {
    return unavailable(404);
  }
}

export function GET(request: Request, context: Context) {
  return serve(request, context);
}
export function HEAD(request: Request, context: Context) {
  return serve(request, context, true);
}
