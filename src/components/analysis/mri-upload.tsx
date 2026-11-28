"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { FileImage, FilePlus2, LoaderCircle, UploadCloud, X } from "lucide-react";
import { getMriFileFormat, validateMriFile } from "@/lib/validations/mri-upload";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function MriUpload({ orgId, orgSlug }: { orgId: string; orgSlug: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function chooseFile(candidate?: File) {
    setError(null);
    if (!candidate) return;
    const validationError = validateMriFile(candidate);
    if (validationError) {
      setFile(null);
      setPreviewUrl(null);
      setError(validationError);
      return;
    }
    setFile(candidate);
    const format = getMriFileFormat(candidate.name);
    setPreviewUrl(format === "jpeg" || format === "png" ? URL.createObjectURL(candidate) : null);
  }

  function upload() {
    if (!file || isUploading) return;
    setError(null);
    setIsUploading(true);
    setProgress(0);

    const formData = new FormData();
    formData.append("scan", file);
    formData.append("organizationId", orgId);

    const request = new XMLHttpRequest();
    request.open("POST", "/api/analyses");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      let payload: Record<string, unknown>;
      try {
        const response: unknown = JSON.parse(request.responseText);
        if (!isRecord(response)) throw new Error("Response is not an object.");
        payload = response;
      } catch {
        setError("The server returned an unreadable response. Please try again.");
        setIsUploading(false);
        return;
      }

      if (request.status < 200 || request.status >= 300 || typeof payload.id !== "string") {
        setError(typeof payload.error === "string" ? payload.error : "The scan could not be uploaded.");
        setIsUploading(false);
        return;
      }
      router.push(`/${orgSlug}/history/${payload.id}`);
      router.refresh();
    };
    request.onerror = () => {
      setError("Network error while uploading. Check your connection and try again.");
      setIsUploading(false);
    };
    request.onabort = () => {
      setError("Upload was cancelled.");
      setIsUploading(false);
    };
    request.send(formData);
  }

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">MRI Analysis</h1>
        <p className="mt-1 text-sm text-muted-foreground">Upload a scan to validate and add it to your organization&apos;s research history.</p>
      </div>

      <div
        onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          chooseFile(event.dataTransfer.files[0]);
        }}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors sm:p-14 ${
          isDragging ? "border-primary bg-primary/5" : "border-border bg-card"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.dcm,.dicom,.nii,.nii.gz"
          className="sr-only"
          onChange={(event) => chooseFile(event.target.files?.[0])}
        />
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <UploadCloud className="h-7 w-7" />
        </div>
        <h2 className="mt-5 text-lg font-semibold">Add a brain MRI scan</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Drag and drop a file here, or browse your device. Supported: JPG, JPEG, PNG, DICOM, NIfTI, and NIfTI compressed.
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FilePlus2 className="h-4 w-4" /> Browse files
        </button>
        <p className="mt-3 text-xs text-muted-foreground">Maximum file size: 100 MB</p>
      </div>

      {file && (
        <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
          {previewUrl ? (
            <Image src={previewUrl} alt="Selected MRI preview" width={80} height={80} unoptimized className="h-20 w-20 rounded-lg bg-black object-cover" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <FileImage className="h-7 w-7" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{getMriFileFormat(file.name)?.toUpperCase()} · {formatBytes(file.size)}</p>
            {isUploading && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
              </div>
            )}
          </div>
          {!isUploading && (
            <button type="button" aria-label="Remove selected file" onClick={() => { setFile(null); setPreviewUrl(null); }} className="rounded-md p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={upload}
            disabled={isUploading}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
            {isUploading ? `Uploading ${progress}%` : "Upload scan"}
          </button>
        </div>
      )}

      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>}

      <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm leading-6">
        <p className="font-medium text-amber-800 dark:text-amber-300">Research use only</p>
        <p className="mt-1 text-muted-foreground">Do not upload identifiable patient information. Synapse is an experimental academic prototype, not a medical device or diagnostic service.</p>
      </div>
    </section>
  );
}
