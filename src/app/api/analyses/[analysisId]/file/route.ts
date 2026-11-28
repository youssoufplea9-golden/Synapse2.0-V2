import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function responseError(error: string, status: number) {
  return NextResponse.json({ error }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ analysisId: string }> }
) {
  const { analysisId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(analysisId)) {
    return responseError("Invalid analysis identifier.", 400);
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return responseError("Unable to verify your sign-in.", 401);
  if (!user) return responseError("Sign in to access this scan.", 401);

  const { data: analysis, error: analysisError } = await supabase
    .from("mri_analyses")
    .select("storage_path, file_name")
    .eq("id", analysisId)
    .maybeSingle();
  if (analysisError) return responseError("Unable to load this scan.", 500);
  if (!analysis) return responseError("Scan not found.", 404);

  const download = new URL(request.url).searchParams.get("download") === "1";
  const { data: signedFile, error: signedFileError } = await supabase.storage
    .from("mri-scans")
    .createSignedUrl(analysis.storage_path, 300, {
      download: download ? analysis.file_name : false,
    });
  if (signedFileError) return responseError("Unable to access the stored scan.", 500);

  return NextResponse.redirect(signedFile.signedUrl, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
