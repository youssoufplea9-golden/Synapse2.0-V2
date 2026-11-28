import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));

import { POST } from "./route";

const params = Promise.resolve({ analysisId: "fe343af7-0939-4df5-b1d6-0e095e553f67" });

describe("MRI analysis execution", () => {
  beforeEach(() => {
    createClientMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects malformed analysis identifiers before querying Supabase", async () => {
    const response = await POST(new Request("http://localhost/api/analyses/invalid/run"), {
      params: Promise.resolve({ analysisId: "invalid" }),
    });

    expect(response.status).toBe(400);
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it("rejects requests without an authenticated user", async () => {
    const from = vi.fn();
    createClientMock.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }) },
      from,
    });

    const response = await POST(new Request("http://localhost/api/analyses/id/run"), { params });

    expect(response.status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });

  it("does not download or process an analysis hidden by RLS", async () => {
    const download = vi.fn();
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };
    createClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "c59e375e-99cd-4baa-904e-f6fa9300b485" } },
          error: null,
        }),
      },
      from: vi.fn().mockReturnValue(query),
      storage: { from: vi.fn().mockReturnValue({ download }) },
    });

    const response = await POST(new Request("http://localhost/api/analyses/id/run"), { params });

    expect(response.status).toBe(404);
    expect(download).not.toHaveBeenCalled();
  });

  it("clears prior output before recording an unavailable service", async () => {
    vi.stubEnv("ML_SERVICE_URL", "");
    const query = {
      select: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn()
        .mockResolvedValueOnce({
          data: {
            id: "fe343af7-0939-4df5-b1d6-0e095e553f67",
            storage_path: "org/scan.dcm",
            file_name: "scan.dcm",
            status: "complete",
          },
          error: null,
        })
        .mockResolvedValueOnce({ data: { id: "fe343af7-0939-4df5-b1d6-0e095e553f67" }, error: null })
        .mockResolvedValueOnce({ data: { id: "fe343af7-0939-4df5-b1d6-0e095e553f67" }, error: null }),
    };
    createClientMock.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "c59e375e-99cd-4baa-904e-f6fa9300b485" } },
          error: null,
        }),
      },
      from: vi.fn().mockReturnValue(query),
    });

    const response = await POST(new Request("http://localhost/api/analyses/id/run"), { params });

    expect(response.status).toBe(503);
    expect(query.update).toHaveBeenNthCalledWith(1, {
      status: "processing",
      error_message: null,
      result: null,
      model_version: null,
      completed_at: null,
    });
    expect(query.update).toHaveBeenNthCalledWith(2, {
      status: "model_unavailable",
      error_message: "The MRI processing service URL is not configured.",
    });
  });
});
