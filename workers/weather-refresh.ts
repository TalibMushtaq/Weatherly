import {
  findInProgressRefreshRun,
  getDueLocations,
  startRefreshRun,
  completeRefreshRun,
} from "@/lib/db/queries";
import { refresh } from "@/lib/weather/collector";

async function run(): Promise<void> {
  const inProgress = findInProgressRefreshRun();
  if (inProgress) {
    console.log(`[worker] Refresh already in progress (started at ${inProgress.startedAt}), exiting`);
    return;
  }

  const guard = startRefreshRun({ locationId: null, startedAt: new Date().toISOString() });

  // Status starts "failed" and only flips once the batch finishes cleanly, so any
  // throw leaves the guard marked failed instead of silently "completed".
  let status = "failed";
  try {
    const due = getDueLocations();
    if (due.length === 0) {
      console.log("[worker] No locations due for refresh");
      status = "completed";
      return;
    }

    console.log("[worker] starting refresh run");
    console.log(`[worker] ${due.length} locations due for refresh`);

    let ok = 0;
    for (const location of due) {
      console.log(`[worker] refreshing: ${location.locationKey}`);
      try {
        await refresh(location.locationKey);
        ok += 1;
        console.log(`[worker] completed: ${location.locationKey}`);
      } catch (err) {
        console.log(`[worker] failed: ${location.locationKey} (${err instanceof Error ? err.message : String(err)})`);
      }
    }

    console.log(`[worker] done. ${ok}/${due.length} locations refreshed successfully`);
    status = "completed";
  } finally {
    // Always close the guard row; a stale open guard makes every later run early-exit.
    completeRefreshRun(guard.id, {
      completedAt: new Date().toISOString(),
      providersAttempted: 0,
      providersSucceeded: 0,
      status,
    });
  }
}

run().catch((err) => {
  console.error("[worker] fatal:", err);
  process.exit(1);
});
