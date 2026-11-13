import { NextRequest } from "next/server";
import { runRefreshWorker } from "@/workers/weather-refresh";
import { isCronAuthorized } from "@/lib/http/cron-auth";
import { apiError, jsonResponse, CACHE_CONTROL } from "@/lib/http/responses";
import { logger } from "@/lib/log/logger";

export const runtime = "nodejs";
// Keep below the Vercel Hobby limit; Pro can raise this if batch sizes grow.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request)) {
    return apiError("UNAUTHORIZED", "Invalid cron credentials", 401);
  }

  try {
    await runRefreshWorker();
    return jsonResponse({ ok: true }, CACHE_CONTROL.noStore);
  } catch (err) {
    logger.error("cron.refresh.failed", {}, err);
    return apiError("INTERNAL_ERROR", "Refresh job failed", 500);
  }
}
