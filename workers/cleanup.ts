import {
  deactivateStaleLocations,
  deleteOldSnapshots,
  deleteOldRefreshRuns,
} from "@/lib/db/queries";

const ACTIVE_WINDOW_HOURS = Number(process.env.LOCATION_ACTIVE_WINDOW_HOURS) || 24;
const SNAPSHOT_RETENTION_DAYS = Number(process.env.PROVIDER_SNAPSHOT_RETENTION_DAYS) || 30;

async function run(): Promise<void> {
  const activeThreshold = new Date(Date.now() - ACTIVE_WINDOW_HOURS * 60 * 60 * 1000).toISOString();
  const snapshotThreshold = new Date(Date.now() - SNAPSHOT_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const deactivated = deactivateStaleLocations(activeThreshold);
  console.log(
    `[cleanup] deactivated ${deactivated} stale locations (inactive window: ${ACTIVE_WINDOW_HOURS}h)`
  );

  const snapshotsDeleted = deleteOldSnapshots(snapshotThreshold);
  console.log(
    `[cleanup] deleted ${snapshotsDeleted} old provider snapshots (retention: ${SNAPSHOT_RETENTION_DAYS}d)`
  );

  const runsDeleted = deleteOldRefreshRuns(snapshotThreshold);
  console.log(`[cleanup] deleted ${runsDeleted} old refresh runs`);
}

run().catch((err) => {
  console.error("[cleanup] fatal:", err);
  process.exit(1);
});
