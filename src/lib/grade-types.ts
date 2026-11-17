export type GradeEntry = { id: string; assignmentId: string; classId: string; title: string; className: string; grade: number; points: number };
export type GradePage = { items: GradeEntry[]; nextCursor: string | null };
