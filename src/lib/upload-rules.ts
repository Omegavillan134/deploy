export const MAX_UPLOAD_SIZE = 4 * 1024 * 1024;
export const MAX_UPLOAD_FILES = 10;
const mimeTypes: Record<string, string> = {
  pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain", csv: "text/csv", rtf: "application/rtf", xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet", odp: "application/vnd.oasis.opendocument.presentation",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp",
  tif: "image/tiff", tiff: "image/tiff", avif: "image/avif", heic: "image/heic", heif: "image/heif",
};
export const UPLOAD_ACCEPT = Object.keys(mimeTypes).map(value => `.${value}`).join(",");
type FileInfo = { name: string; size: number; webkitRelativePath?: string };
export const extension = (name: string) => name.toLowerCase().split(".").pop() ?? "";
export const uploadMimeType = (name: string) => mimeTypes[extension(name)] || "application/octet-stream";

export function uploadSelectionError(files: FileInfo[]) {
  if (files.length > MAX_UPLOAD_FILES) return "Choose up to 10 files at a time.";
  if (files.some(file => file.webkitRelativePath || /[\\/\x00-\x1f]/.test(file.name))) return "Folders are not allowed. Choose individual files.";
  if (files.some(file => !Object.hasOwn(mimeTypes, extension(file.name)))) return "Choose a supported document or image. Executables and other file types are not allowed.";
  if (files.some(file => file.size > MAX_UPLOAD_SIZE)) return "Each file must be 4 MB or smaller.";
  if (files.reduce((total, file) => total + file.size, 0) > MAX_UPLOAD_SIZE) return "The selected files must total 4 MB or less.";
  return null;
}

function officeArchive(bytes: Uint8Array, ext: string) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const names: string[] = [];
  let end = bytes.length - 22;
  for (; end >= Math.max(0, bytes.length - 65557); end--) if (view.getUint32(end, true) === 0x06054b50) break;
  if (end < 0 || end < bytes.length - 65557 || end + 22 > bytes.length) return false;
  const count = view.getUint16(end + 10, true);
  const size = view.getUint32(end + 12, true);
  let offset = view.getUint32(end + 16, true);
  const start = offset;
  if (!count || count > 4096 || offset + size !== end || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) return false;
  for (let index = 0; index < count; index++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) return false;
    const length = view.getUint16(offset + 28, true);
    const next = offset + 46 + length + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    const method = view.getUint16(offset + 10, true);
    if (next > end || view.getUint16(offset + 8, true) & 1 || ![0, 8].includes(method)) return false;
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + length));
    const local = view.getUint32(offset + 42, true);
    if (local + 30 > start || view.getUint32(local, true) !== 0x04034b50) return false;
    const localNameLength = view.getUint16(local + 26, true);
    const dataStart = local + 30 + localNameLength + view.getUint16(local + 28, true);
    if (dataStart + view.getUint32(offset + 20, true) > start ||
      new TextDecoder().decode(bytes.subarray(local + 30, local + 30 + localNameLength)) !== name) return false;
    if (name.includes("..") || name.includes("\\") || /(?:vbaproject|macros\/|embeddings\/)|\.(?:exe|dll|js|vbs|ps1|bat|cmd|jar|scr)$/i.test(name)) return false;
    names.push(name);
    offset = next;
  }
  if (offset !== end) return false;
  const main: Record<string, string> = { docx: "word/document.xml", xlsx: "xl/workbook.xml", pptx: "ppt/presentation.xml" };
  return main[ext] ? ["[Content_Types].xml", "_rels/.rels", main[ext]].every(name => names.includes(name))
    : ["mimetype", "content.xml", "META-INF/manifest.xml"].every(name => names.includes(name));
}

export function uploadContentError(name: string, bytes: Uint8Array) {
  const selectionError = uploadSelectionError([{ name, size: bytes.length }]);
  if (selectionError) return selectionError;
  const starts = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
  const ascii = (start: number, end: number) => new TextDecoder().decode(bytes.subarray(start, end));
  const ext = extension(name);
  let valid = false;
  if (ext === "pdf") valid = starts(0x25, 0x50, 0x44, 0x46, 0x2d);
  else if (ext === "png") valid = starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  else if (["jpg", "jpeg"].includes(ext)) valid = starts(0xff, 0xd8, 0xff);
  else if (ext === "gif") valid = ["GIF87a", "GIF89a"].includes(ascii(0, 6));
  else if (ext === "webp") valid = ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
  else if (ext === "bmp") valid = starts(0x42, 0x4d);
  else if (["tif", "tiff"].includes(ext)) valid = starts(0x49, 0x49, 0x2a, 0) || starts(0x4d, 0x4d, 0, 0x2a);
  else if (["avif", "heic", "heif"].includes(ext)) {
    const brands = ext === "avif" ? ["avif", "avis"] : ["heic", "heix", "hevc", "hevx", "mif1", "msf1"];
    valid = ascii(4, 8) === "ftyp" && brands.includes(ascii(8, 12));
  } else if (ext === "rtf") valid = ascii(0, 5) === "{\\rtf";
  else if (["txt", "csv"].includes(ext)) {
    try {
      const encoding = starts(0xff, 0xfe) ? "utf-16le" : starts(0xfe, 0xff) ? "utf-16be" : "utf-8";
      const content = new TextDecoder(encoding, { fatal: true }).decode(bytes);
      valid = !ascii(0, 5).startsWith("%PDF") && !starts(0x50, 0x4b) && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(content) && !starts(0x4d, 0x5a) && !starts(0x7f, 0x45, 0x4c, 0x46);
    } catch { valid = false; }
  } else if (["doc", "xls", "ppt"].includes(ext)) {
    const content = new TextDecoder("utf-16le").decode(bytes);
    const marker: Record<string, string[]> = { doc: ["WordDocument"], xls: ["Workbook", "Book"], ppt: ["PowerPoint Document"] };
    valid = starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1) && marker[ext].some(value => content.includes(value)) && !content.includes("VBA");
  } else {
    try { valid = officeArchive(bytes, ext); } catch { valid = false; }
  }
  return valid ? null : "File content does not match a supported document or image. Choose the original file.";
}

