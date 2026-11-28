import { describe, expect, it } from "vitest";
import { getMriFileFormat, validateMriFile } from "./mri-upload";

describe("MRI file validation", () => {
  it.each([
    ["scan.JPG", "jpeg"],
    ["scan.dcm", "dicom"],
    ["scan.nii", "nifti"],
    ["scan.NII.GZ", "nifti-gzip"],
  ])("recognizes %s", (name, format) => {
    expect(getMriFileFormat(name)).toBe(format);
    expect(validateMriFile({ name, size: 12 })).toBeNull();
  });

  it("rejects unsupported, empty, and oversized files", () => {
    expect(validateMriFile({ name: "scan.pdf", size: 12 })).toMatch(/Choose/);
    expect(validateMriFile({ name: "scan.nii.gz", size: 0 })).toMatch(/empty/);
    expect(validateMriFile({ name: "scan.png", size: 100 * 1024 * 1024 + 1 })).toMatch(/100 MB/);
  });
});
