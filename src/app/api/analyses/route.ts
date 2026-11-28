import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMriFileFormat, MAX_MRI_FILE_SIZE, validateMriFile } from "@/lib/validations/mri-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_TYPES = {
  jpeg: "image/jpeg",
  png: "image/png",
  dicom: "application/dicom",
  nifti: "application/octet-stream",
  "nifti-gzip": "application/octet-stream",
} as const;

const FILE_SUFFIXES = {
  jpeg: "jpg",
  png: "png",
  dicom: "dcm",
  nifti: "nii",
  "nifti-gzip": "nii.gz",
} as const;

function responseError(error: string, status: number) {
  return NextResponse.json({ error }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_MRI_FILE_SIZE + 64 * 1024) {
    return responseError("The upload exceeds the 100 MB file limit.", 413);
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return responseError("Unable to verify your sign-in. Please try again.", 401);
  if (!user) return responseError("Sign in to upload an MRI scan.", 401);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return responseError("The upload form could not be read.", 400);
  }

  const scan = formData.get("scan");
  const organizationId = formData.get("organizationId");
  if (!(scan instanceof File)) return responseError("Choose an MRI scan file to upload.", 400);
  if (typeof organizationId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(organizationId)) {
    return responseError("A valid research workspace is required.", 400);
  }

  const validationError = validateMriFile(scan);
  if (validationError) return responseError(validationError, 400);
  const fileFormat = getMriFileFormat(scan.name);
  if (!fileFormat) return responseError("The file format is not supported.", 400);

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("id")
    .eq("org_id", organizationId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) return responseError("Unable to verify workspace access.", 500);
  if (!membership) return responseError("You do not have access to this research workspace.", 403);

  const analysisId = crypto.randomUUID();
  const originalName = scan.name.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 255) || "scan";
  const storagePath = `${organizationId}/${user.id}/${analysisId}.${FILE_SUFFIXES[fileFormat]}`;
  const bytes = new Uint8Array(await scan.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from("mri-scans")
    .upload(storagePath, bytes, {
      contentType: MIME_TYPES[fileFormat],
      cacheControl: "0",
      upsert: false,
    });

  if (uploadError) return responseError("The scan could not be stored. Check storage configuration and try again.", 500);

  const { error: insertError } = await supabase.from("mri_analyses").insert({
    id: analysisId,
    org_id: organizationId,
    user_id: user.id,
    file_name: originalName,
    file_format: fileFormat,
    storage_path: storagePath,
    file_size: scan.size,
    status: "uploaded",
    metadata: {},
  });

  if (insertError) {
    const { error: cleanupError } = await supabase.storage.from("mri-scans").remove([storagePath]);
    if (cleanupError) {
      console.error("Failed to remove an orphaned MRI upload after its analysis record could not be created.", cleanupError);
      return responseError("The analysis record could not be saved and the uploaded file could not be cleaned up. Contact support.", 500);
    }
    return responseError("The analysis record could not be saved. Check workspace access and try again.", 500);
  }

  return NextResponse.json({ id: analysisId, status: "uploaded" }, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}
