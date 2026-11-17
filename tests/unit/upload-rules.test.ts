import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_SIZE, UPLOAD_ACCEPT, uploadContentError, uploadMimeType, uploadSelectionError } from "@/lib/upload-rules";

function office(names: string[]) {
  const locals: Buffer[] = [], entries: Buffer[] = [];
  let offset = 0;
  for (const name of names) {
    const filename = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(filename.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(filename.length, 28); entry.writeUInt32LE(offset, 42);
    locals.push(local, filename); entries.push(entry, filename); offset += local.length + filename.length;
  }
  const central = Buffer.concat(entries), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(names.length, 8); end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}

describe("class file upload rules", () => {
  it("accepts supported document and image selections", () => {
    for (const name of ["notes.pdf", "notes.DOCX", "photo.jpg", "notes.txt", "report.odt"]) {
      expect(uploadSelectionError([{ name, size: 100 }])).toBeNull();
    }
    expect(UPLOAD_ACCEPT).toContain(".docx");
    expect(UPLOAD_ACCEPT).not.toContain(".exe");
  });
  it.each(["RUN.EXE", "run.bat", "run.ps1", "script.js", "archive.zip", "macros.docm", "video.mp4", "image.svg", "unknown.bin", "noextension"])("rejects %s", name => {
    expect(uploadSelectionError([{ name, size: 10 }])).toMatch(/not allowed/);
  });
  it("rejects folder uploads and paths", () => {
    for (const file of [{ name: "notes.txt", size: 10, webkitRelativePath: "folder/notes.txt" }, { name: "folder/notes.txt", size: 10 }, { name: "folder\\notes.txt", size: 10 }]) {
      expect(uploadSelectionError([file])).toMatch(/Folders/);
    }
  });
  it("retains file count and size limits", () => {
    expect(uploadSelectionError(Array.from({ length: 11 }, (_, i) => ({ name: `${i}.txt`, size: 1 })))).toMatch(/10 files/);
    expect(uploadSelectionError([{ name: "large.pdf", size: MAX_UPLOAD_SIZE + 1 }])).toMatch(/4 MB/);
    expect(uploadSelectionError([{ name: "a.pdf", size: MAX_UPLOAD_SIZE }, { name: "b.txt", size: 1 }])).toMatch(/total/);
  });
  it("checks content signatures instead of trusting names or MIME", () => {
    expect(uploadContentError("notes.pdf", Buffer.from("%PDF-1.7"))).toBeNull();
    expect(uploadContentError("notes.txt", Buffer.from("%PDF-1.7"))).toBeTruthy();
    expect(uploadContentError("photo.png", Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBeNull();
    expect(uploadContentError("photo.jpg", Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBeTruthy();
    for (const name of ["renamed.pdf", "renamed.docx", "renamed.txt", "renamed.png"]) expect(uploadContentError(name, Buffer.from("MZ executable"))).toBeTruthy();
    expect(uploadMimeType("notes.TXT")).toBe("text/plain");
  });
  it("accepts readable text and rejects binary text", () => {
    expect(uploadContentError("notes.txt", Buffer.from("Class notes\nRésumé\t2026"))).toBeNull();
    expect(uploadContentError("data.csv", Buffer.from("name,grade\nA,95"))).toBeNull();
    expect(uploadContentError("notes.txt", Buffer.from([0, 1, 2, 255]))).toBeTruthy();
  });
  it("requires Office structure, excluding standalone archives and embedded executables", () => {
    const names = ["[Content_Types].xml", "_rels/.rels", "ppt/presentation.xml"];
    expect(uploadContentError("slides.pptx", office(names))).toBeNull();
    expect(uploadContentError("slides.docx", office(names))).toBeTruthy();
    expect(uploadContentError("slides.pptx", new Uint8Array([0x50, 0x4b]))).toBeTruthy();
    expect(uploadContentError("slides.pptx", office([...names, "ppt/vbaProject.bin"]))).toBeTruthy();
    expect(uploadContentError("slides.pptx", office([...names, "run.exe"]))).toBeTruthy();
    expect(uploadContentError("slides.pdf", office(names))).toBeTruthy();
  });
});
