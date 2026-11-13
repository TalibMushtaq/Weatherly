import { describe, it, expect, beforeEach, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import * as queries from "@/lib/db/queries";

vi.mock("@/lib/db/queries", () => ({
  getHealthSnapshot: vi.fn(),
  getRefreshRunSummary: vi.fn(),
}));

const SNAPSHOT = {
  locations: 2,
  activeLocations: 1,
  migrations: 3,
  lastRun: {
    id: 4,
    locationId: 1,
    startedAt: "2026-11-13T00:00:00.000Z",
    completedAt: "2026-11-13T00:00:02.000Z",
    providersAttempted: 3,
    providersSucceeded: 3,
    status: "completed",
    error: null,
  },
};

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(queries.getHealthSnapshot).mockResolvedValue(SNAPSHOT as never);
    vi.mocked(queries.getRefreshRunSummary).mockResolvedValue({
      total: 1,
      completed: 1,
      failed: 0,
      avgDurationMs: 2000,
    });
  });

  it("reports database, locations, last run, and refresh metrics", async () => {
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(body.status).toBe("ok");
    expect(body.database).toEqual({ status: "ok", migrations: 3 });
    expect(body.locations).toEqual({ total: 2, active: 1 });
    expect(body.lastRefreshRun.status).toBe("completed");
    expect(body.refreshRuns).toMatchObject({ windowHours: 24, total: 1, completed: 1 });
  });

  it("reports degraded when the latest run failed", async () => {
    vi.mocked(queries.getHealthSnapshot).mockResolvedValue({
      ...SNAPSHOT,
      lastRun: { ...SNAPSHOT.lastRun, status: "failed" },
    } as never);

    const body = await (await GET()).json();

    expect(body.status).toBe("degraded");
  });

  it("returns 503 when the database probe throws", async () => {
    vi.mocked(queries.getHealthSnapshot).mockImplementation(async () => {
      throw new Error("no such table");
    });

    const response = await GET();

    expect(response.status).toBe(503);
    expect((await response.json()).status).toBe("error");
  });
});
