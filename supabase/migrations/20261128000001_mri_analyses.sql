CREATE TABLE public.mri_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 255),
  file_format text NOT NULL CHECK (file_format IN ('jpeg', 'png', 'dicom', 'nifti', 'nifti-gzip')),
  storage_path text NOT NULL UNIQUE,
  file_size bigint NOT NULL CHECK (file_size > 0 AND file_size <= 104857600),
  status text NOT NULL DEFAULT 'uploaded'
    CHECK (status IN ('uploaded', 'processing', 'complete', 'failed', 'model_unavailable')),
  result jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text,
  model_version text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_mri_analyses_org_created
  ON public.mri_analyses (org_id, created_at DESC);

CREATE INDEX idx_mri_analyses_user_created
  ON public.mri_analyses (user_id, created_at DESC);

ALTER TABLE public.mri_analyses ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mri_analyses TO authenticated;

CREATE POLICY "mri_analyses_select_org_member"
  ON public.mri_analyses FOR SELECT
  TO authenticated
  USING (public.is_org_member(org_id));

CREATE POLICY "mri_analyses_insert_org_member"
  ON public.mri_analyses FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_org_member(org_id)
  );

CREATE POLICY "mri_analyses_update_owner_or_manager"
  ON public.mri_analyses FOR UPDATE
  TO authenticated
  USING (
    public.is_org_member(org_id)
    AND (
      user_id = auth.uid()
      OR public.authorize('manager'::public.app_role, org_id)
    )
  )
  WITH CHECK (
    public.is_org_member(org_id)
    AND (
      user_id = auth.uid()
      OR public.authorize('manager'::public.app_role, org_id)
    )
  );

CREATE POLICY "mri_analyses_delete_owner_or_admin"
  ON public.mri_analyses FOR DELETE
  TO authenticated
  USING (
    public.is_org_member(org_id)
    AND (
      user_id = auth.uid()
      OR public.authorize('org_admin'::public.app_role, org_id)
    )
  );

CREATE TRIGGER set_updated_at_mri_analyses
  BEFORE UPDATE ON public.mri_analyses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'mri-scans',
  'mri-scans',
  false,
  104857600,
  ARRAY['application/dicom', 'application/octet-stream', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 104857600,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "mri_scans_read_org_member"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'mri-scans'
    AND CASE
      WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN public.is_org_member(((storage.foldername(name))[1])::uuid)
      ELSE false
    END
  );

CREATE POLICY "mri_scans_insert_owner"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'mri-scans'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND CASE
      WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN public.is_org_member(((storage.foldername(name))[1])::uuid)
      ELSE false
    END
  );

CREATE POLICY "mri_scans_delete_owner_or_admin"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'mri-scans'
    AND CASE
      WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN (
        (storage.foldername(name))[2] = auth.uid()::text
        OR public.authorize('org_admin'::public.app_role, ((storage.foldername(name))[1])::uuid)
      )
      ELSE false
    END
  );
