import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));

import { GET } from "./route";

const params = Promise.resolve({ analysisId: "fe343af7-0939-4df5-b1d6-0e095e553f67" });

describe("MRI file access", () => {
  beforeEach(() => {
    createClientMock.mockReset();
  });

  it("rejects malformed analysis identifiers before querying Supabase", async () => {
    const response = await GET(new Request("http://localhost/api/analyses/invalid/file"), {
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

    const response = await GET(new Request("http://localhost/api/analyses/id/file"), { params });

    expect(response.status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });

  it("does not create a signed URL when RLS hides the analysis record", async () => {
    const createSignedUrl = vi.fn();
    const storageFrom = vi.fn().mockReturnValue({ createSignedUrl });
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
      storage: { from: storageFrom },
    });

    const response = await GET(new Request("http://localhost/api/analyses/id/file"), { params });

    expect(response.status).toBe(404);
    expect(storageFrom).not.toHaveBeenCalled();
    expect(createSignedUrl).not.toHaveBeenCalled();
  });
});
