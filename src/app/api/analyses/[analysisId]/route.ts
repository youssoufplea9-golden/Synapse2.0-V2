import { NextResponse } from "next/server";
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

export async function GET(_request: Request, { params }: RouteContext) {
  const { analysisId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(analysisId)) {
    return responseError("Invalid analysis identifier.", 400);
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return responseError("Unable to verify your sign-in.", 401);
  if (!user) return responseError("Sign in to access this analysis.", 401);

  const { data: analysis, error: analysisError } = await supabase
    .from("mri_analyses")
    .select("*")
    .eq("id", analysisId)
    .maybeSingle();
  if (analysisError) return responseError("Unable to load this analysis.", 500);
  if (!analysis) return responseError("Analysis not found.", 404);

  const { data: signedFile, error: signedFileError } = await supabase.storage
    .from("mri-scans")
    .createSignedUrl(analysis.storage_path, 300);
  if (signedFileError) return responseError("Unable to access the stored scan.", 500);

  return NextResponse.json({ analysis, scanUrl: signedFile.signedUrl }, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { analysisId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(analysisId)) {
    return responseError("Invalid analysis identifier.", 400);
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) return responseError("Unable to verify your sign-in.", 401);
  if (!user) return responseError("Sign in to delete this analysis.", 401);

  const { data: analysis, error: analysisError } = await supabase
    .from("mri_analyses")
    .select("id, org_id, user_id, storage_path")
    .eq("id", analysisId)
    .maybeSingle();
  if (analysisError) return responseError("Unable to load this analysis.", 500);
  if (!analysis) return responseError("Analysis not found.", 404);

  const { data: membership, error: membershipError } = await supabase
    .from("organization_members")
    .select("role")
    .eq("org_id", analysis.org_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) return responseError("Unable to verify workspace permissions.", 500);
  const canDelete = analysis.user_id === user.id
    || membership?.role === "org_admin"
    || membership?.role === "super_admin"
    || user.app_metadata?.is_super_admin === true;
  if (!canDelete) return responseError("Only the uploader or a workspace administrator can delete this analysis.", 403);

  const { error: storageError } = await supabase.storage.from("mri-scans").remove([analysis.storage_path]);
  if (storageError) return responseError("The scan file could not be removed. The analysis was not deleted.", 500);

  const { error: deleteError } = await supabase
    .from("mri_analyses")
    .delete()
    .eq("id", analysisId);
  if (deleteError) {
    console.error("The MRI scan file was removed, but its analysis record could not be deleted.", deleteError);
    return responseError("The scan file was removed, but its history record could not be deleted. Contact support.", 500);
  }

  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
