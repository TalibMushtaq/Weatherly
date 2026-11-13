import { pathToFileURL } from "node:url";
import {
  closeStaleRefreshRuns,
  deactivateStaleLocations,
  deleteOldSnapshots,
  deleteOldRefreshRuns,
  optimizeDatabase,
} from "@/lib/db/queries";
import { getConfig } from "@/lib/config/env";
import { logger } from "@/lib/log/logger";

export async function runCleanupWorker(): Promise<void> {
  const config = getConfig();
  const now = Date.now();
  const activeThreshold = new Date(
    now - config.locationActiveWindowHours * 60 * 60 * 1000
  ).toISOString();
  const snapshotThreshold = new Date(
    now - config.snapshotRetentionDays * 24 * 60 * 60 * 1000
  ).toISOString();
  const staleRunThreshold = new Date(
    now - config.refreshLockStaleMinutes * 60 * 1000
  ).toISOString();

  const deactivated = await deactivateStaleLocations(activeThreshold);
  logger.info("cleanup.locations", {
    deactivated,
    windowHours: config.locationActiveWindowHours,
  });

  const snapshotsDeleted = await deleteOldSnapshots(snapshotThreshold);
  logger.info("cleanup.snapshots", {
    deleted: snapshotsDeleted,
    retentionDays: config.snapshotRetentionDays,
  });

  const runsDeleted = await deleteOldRefreshRuns(snapshotThreshold);
  logger.info("cleanup.runs", { deleted: runsDeleted });

  // A killed worker or web process can leave an open run row behind. Closing
  // stale rows here keeps the per-location lock and the worker guard usable.
  const staleRunsClosed = await closeStaleRefreshRuns(staleRunThreshold);
  logger.info("cleanup.stale_runs", {
    closed: staleRunsClosed,
    windowMinutes: config.refreshLockStaleMinutes,
  });

  await optimizeDatabase();
  logger.info("cleanup.optimize", {});
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  runCleanupWorker().catch((err) => {
    logger.error("cleanup.fatal", {}, err);
    // Let better-sqlite3 finish its WAL checkpoint instead of hard-exiting.
    process.exitCode = 1;
  });
}
