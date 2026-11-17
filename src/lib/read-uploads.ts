import { extension, uploadContentError, uploadSelectionError, uploadMimeType } from "./upload-rules";

export class UploadError extends Error {}

export async function readUploads(entries: FormDataEntryValue[]) {
  if (entries.some((entry) => !(entry instanceof File))) throw new UploadError("Invalid file upload.");
  const files = entries as File[];
  const selectionError = uploadSelectionError(files);
  if (selectionError) throw new UploadError(selectionError);
  return Promise.all(files.map(async (file) => {
    const bytes = Buffer.from(await file.arrayBuffer());
    const contentError = uploadContentError(file.name, bytes);
    if (contentError) throw new UploadError(contentError);
    return {
      kind: extension(file.name) === "pdf" ? "pdf" : "doc",
      attachment: { fileUrl: "db://", fileName: file.name, mimeType: uploadMimeType(file.name), sizeBytes: bytes.length, data: bytes.toString("base64") },
    };
  }));
}

