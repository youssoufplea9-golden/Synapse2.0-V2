"use server";

import { createClient } from "@/lib/supabase/server";

export async function getOrgAnalyses(orgId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mri_analyses")
    .select("id, org_id, file_name, file_format, file_size, status, result, metadata, model_version, error_message, created_at, completed_at")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw error;
  return data ?? [];
}

export async function getOrgAnalysisCount(orgId: string) {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("mri_analyses")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId);

  if (error) throw error;
  return count ?? 0;
}

export async function getMriAnalysis(analysisId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mri_analyses")
    .select("id, org_id, user_id, file_name, file_format, file_size, status, result, metadata, model_version, error_message, created_at, completed_at")
    .eq("id", analysisId)
    .maybeSingle();

  if (error) throw error;
  return data;
}
