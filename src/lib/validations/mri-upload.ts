export const MAX_MRI_FILE_SIZE = 100 * 1024 * 1024;

const MRI_EXTENSIONS = [
  [".nii.gz", "nifti-gzip"],
  [".nii", "nifti"],
  [".dcm", "dicom"],
  [".dicom", "dicom"],
  [".jpeg", "jpeg"],
  [".jpg", "jpeg"],
  [".png", "png"],
] as const;

export type MriFileFormat = (typeof MRI_EXTENSIONS)[number][1];

export function getMriFileFormat(name: string): MriFileFormat | null {
  const lowerName = name.toLowerCase();
  return MRI_EXTENSIONS.find(([extension]) => lowerName.endsWith(extension))?.[1] ?? null;
}

export function validateMriFile(file: Pick<File, "name" | "size">): string | null {
  if (!getMriFileFormat(file.name)) {
    return "Choose a JPG, JPEG, PNG, DICOM, NIfTI, or compressed NIfTI file.";
  }
  if (file.size === 0) return "The selected file is empty.";
  if (file.size > MAX_MRI_FILE_SIZE) return "Files must be 100 MB or smaller.";
  return null;
}
