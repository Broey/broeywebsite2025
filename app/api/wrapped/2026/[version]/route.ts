import { readFile } from "node:fs/promises";
import { scheduledAudioResponse } from "@/lib/scheduled-release-audio";
import { allowWrappedReview } from "@/lib/wrapped-review";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ version: string }> };

async function serve(request: Request, context: Context, head = false) {
  const missing = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  if (!allowWrappedReview(request.headers.get("host"))) return missing();
  const { version } = await context.params;
  const master = process.env.WRAPPED_MASTER_PATH;
  const file =
    version === "master"
      ? master
      : version === "mix"
        ? process.env.WRAPPED_MIX_PATH
        : undefined;
  if (!file) return missing();
  try {
    return scheduledAudioResponse(
      await readFile(file),
      request.headers.get("range"),
      head,
    );
  } catch {
    return missing();
  }
}

export function GET(request: Request, context: Context) {
  return serve(request, context);
}
export function HEAD(request: Request, context: Context) {
  return serve(request, context, true);
}
