import { NextRequest } from "next/server";
import { runCleanupWorker } from "@/workers/cleanup";
import { isCronAuthorized } from "@/lib/http/cron-auth";
import { apiError, jsonResponse, CACHE_CONTROL } from "@/lib/http/responses";
import { logger } from "@/lib/log/logger";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request)) {
    return apiError("UNAUTHORIZED", "Invalid cron credentials", 401);
  }

  try {
    await runCleanupWorker();
    return jsonResponse({ ok: true }, CACHE_CONTROL.noStore);
  } catch (err) {
    logger.error("cron.cleanup.failed", {}, err);
    return apiError("INTERNAL_ERROR", "Cleanup job failed", 500);
  }
}
