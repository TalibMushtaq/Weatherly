import { pathToFileURL } from "node:url";
import {
  findInProgressRefreshRun,
  getDueLocations,
  startRefreshRun,
  completeRefreshRun,
} from "@/lib/db/queries";
import { refresh } from "@/lib/weather/collector";
import { logger } from "@/lib/log/logger";

export async function runRefreshWorker(): Promise<void> {
  const inProgress = await findInProgressRefreshRun();
  if (inProgress) {
    logger.info("worker.refresh.skip", {
      reason: "already_running",
      startedAt: inProgress.startedAt,
    });
    return;
  }

  const guard = await startRefreshRun({ locationId: null, startedAt: new Date().toISOString() });

  // Status starts "failed" and only flips once the batch finishes cleanly, so any
  // throw leaves the guard marked failed instead of silently "completed".
  let status = "failed";
  try {
    const due = await getDueLocations();
    if (due.length === 0) {
      logger.info("worker.refresh.noop", { reason: "no_locations_due" });
      status = "completed";
      return;
    }

    logger.info("worker.refresh.start", { due: due.length });

    let ok = 0;
    for (const location of due) {
      try {
        await refresh(location.locationKey);
        ok += 1;
        logger.info("worker.refresh.location", {
          location: location.locationKey,
          success: true,
        });
      } catch (err) {
        logger.error(
          "worker.refresh.location",
          { location: location.locationKey, success: false },
          err
        );
      }
    }

    logger.info("worker.refresh.done", { succeeded: ok, due: due.length });
    status = "completed";
  } finally {
    // Always close the guard row; a stale open guard makes every later run early-exit.
    await completeRefreshRun(guard.id, {
      completedAt: new Date().toISOString(),
      providersAttempted: 0,
      providersSucceeded: 0,
      status,
    });
  }
}

// Only execute when launched as a script; tests import runRefreshWorker directly.
const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  runRefreshWorker().catch((err) => {
    logger.error("worker.refresh.fatal", {}, err);
    // Let better-sqlite3 finish its WAL checkpoint instead of hard-exiting.
    process.exitCode = 1;
  });
}
