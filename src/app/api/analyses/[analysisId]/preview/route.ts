import { NextResponse } from "next/server";
import { getMlServiceEndpoint } from "@/lib/ml-service";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ analysisId: string }> };

function responseError(error: string, status: number) {
  return NextResponse.json({ error }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function serviceError(body: unknown, status: number) {
  if (typeof body === "object" && body !== null && "detail" in body) {
    const detail = body.detail;
    if (typeof detail === "string") return detail.slice(0, 500);
    if (
      typeof detail === "object"
      && detail !== null
      && "status" in detail
      && detail.status === "not_ready"
    ) {
      return "No compatible segmentation model is available for an overlay.";
    }
  }
  return `MRI preview service request failed (HTTP ${status}).`;
}

export async function GET(request: Request, { params }: RouteContext) {
  const { analysisId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(analysisId)) {
    return responseError("Invalid analysis identifier.", 400);
  }

  const query = new URL(request.url).searchParams;
  const rawSliceIndex = query.get("sliceIndex") ?? "0";
  if (!/^\d+$/.test(rawSliceIndex)) return responseError("Slice index must be a non-negative integer.", 400);
  const sliceIndex = Number(rawSliceIndex);
  if (!Number.isSafeInteger(sliceIndex)) return responseError("Slice index is out of range.", 400);

  const rawOverlay = query.get("overlay") ?? "false";
  if (rawOverlay !== "true" && rawOverlay !== "false") {
    return responseError("Overlay must be true or false.", 400);
  }
  const overlay = rawOverlay === "true";

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return responseError("Unable to verify your sign-in.", 401);
  if (!user) return responseError("Sign in to view this scan.", 401);

  const { data: analysis, error: analysisError } = await supabase
    .from("mri_analyses")
    .select("storage_path, file_name")
    .eq("id", analysisId)
    .maybeSingle();
  if (analysisError) return responseError("Unable to load this scan.", 500);
  if (!analysis) return responseError("Scan not found.", 404);

  let endpoint: string;
  try {
    endpoint = getMlServiceEndpoint("v1/preview");
  } catch {
    return responseError("The MRI processing service URL is not configured.", 503);
  }

  const { data: file, error: fileError } = await supabase.storage
    .from("mri-scans")
    .download(analysis.storage_path);
  if (fileError) return responseError("The stored scan could not be read for preview.", 500);

  const formData = new FormData();
  formData.append(
    "file",
    new Blob([new Uint8Array(await file.arrayBuffer())], { type: "application/octet-stream" }),
    analysis.file_name
  );
  const serviceUrl = new URL(endpoint);
  serviceUrl.searchParams.set("slice_index", String(sliceIndex));
  serviceUrl.searchParams.set("overlay", String(overlay));

  let serviceResponse: Response;
  try {
    serviceResponse = await fetch(serviceUrl, {
      method: "POST",
      body: formData,
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError"
      ? "MRI preview timed out."
      : "The MRI processing service could not be reached.";
    return responseError(message, 503);
  }

  if (!serviceResponse.ok) {
    let body: unknown = null;
    try {
      body = await serviceResponse.json();
    } catch {
      body = null;
    }
    return responseError(serviceError(body, serviceResponse.status), serviceResponse.status);
  }

  const contentType = serviceResponse.headers.get("content-type")?.split(";")[0]?.trim();
  const sliceCount = Number(serviceResponse.headers.get("X-Slice-Count"));
  const responseSliceIndex = Number(serviceResponse.headers.get("X-Slice-Index"));
  const overlayAvailable = serviceResponse.headers.get("X-Overlay-Available");
  if (
    contentType !== "image/png"
    || !Number.isSafeInteger(sliceCount)
    || sliceCount < 1
    || !Number.isSafeInteger(responseSliceIndex)
    || responseSliceIndex < 0
    || responseSliceIndex >= sliceCount
    || (overlayAvailable !== "true" && overlayAvailable !== "false")
  ) {
    return responseError("The MRI service returned invalid preview metadata.", 502);
  }

  const image = new Uint8Array(await serviceResponse.arrayBuffer());
  if (image.length === 0 || image.length > 16 * 1024 * 1024) {
    return responseError("The MRI service returned an empty or oversized preview.", 502);
  }
  return new Response(image, {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "image/png",
      "X-Content-Type-Options": "nosniff",
      "X-Slice-Count": String(sliceCount),
      "X-Slice-Index": String(responseSliceIndex),
      "X-Overlay-Available": overlayAvailable,
    },
  });
}
