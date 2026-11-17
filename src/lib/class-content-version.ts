import { createHash } from "crypto";

type File = { id: string; fileName: string };
type Snapshot = {
  assignments: { id: string; title: string; instructions: string | null; points: number; dueAt: Date | null; attachments: File[] }[];
  announcements: { id: string; title: string; body: string; attachments: File[] }[];
  materials: { id: string; title: string; kind: string; url: string }[];
  enrollments: { userId: string; user: { firstName: string; lastName: string; email: string } }[];
};
const ordered = <T extends { id: string }>(items: T[]) => [...items].sort((a, b) => a.id.localeCompare(b.id));
const files = (items: File[]) => ordered(items).map(file => [file.id, file.fileName]);
export function classContentVersion(data: Snapshot) {
  const content = {
    assignments: ordered(data.assignments).map(item => [item.id, item.title, item.instructions, item.points, item.dueAt?.toISOString() ?? null, files(item.attachments)]),
    announcements: ordered(data.announcements).map(item => [item.id, item.title, item.body, files(item.attachments)]),
    materials: ordered(data.materials).map(item => [item.id, item.title, item.kind, item.url]),
    enrollments: [...data.enrollments].sort((a, b) => a.userId.localeCompare(b.userId)).map(item => [item.userId, item.user.firstName, item.user.lastName, item.user.email]),
  };
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}
