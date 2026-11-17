export type RosterStudent = { id: string; firstName: string; lastName: string; email: string };
type SubmissionProgress = { studentId: string; status: string; grade: number | null };

export function assignmentProgress(students: RosterStudent[], submissions: SubmissionProgress[]) {
  const roster = [...new Map(students.map(student => [student.id, student])).values()];
  const byStudent = new Map(submissions.map(submission => [submission.studentId, submission]));
  const submitted = roster.filter(student => {
    const work = byStudent.get(student.id);
    return work && ["SUBMITTED", "LATE", "GRADED", "RETURNED"].includes(work.status);
  });
  const graded = roster.filter(student => {
    const work = byStudent.get(student.id);
    return work?.status === "GRADED" && work.grade !== null;
  });
  const submittedIds = new Set(submitted.map(student => student.id));
  const missing = roster.filter(student => !submittedIds.has(student.id));
  return { total: roster.length, submitted, graded, missing: missing.map(student => ({ ...student, draft: byStudent.get(student.id)?.status === "DRAFT" })) };
}

export function searchStudents<T extends RosterStudent>(students: T[], query: string): T[] {
  const text = query.trim().toLocaleLowerCase();
  return !text ? students : students.filter(student => `${student.firstName} ${student.lastName} ${student.email}`.toLocaleLowerCase().includes(text));
}

export type SubmissionFilter = "submitted" | "graded" | "returned" | "all";
export function filterSubmissions<T extends { status: string }>(submissions: T[], filter: SubmissionFilter): T[] {
  return submissions.filter(submission => {
    if (filter === "submitted") return submission.status === "SUBMITTED" || submission.status === "LATE";
    if (filter === "graded") return submission.status === "GRADED";
    if (filter === "returned") return submission.status === "RETURNED";
    return ["SUBMITTED", "LATE", "GRADED", "RETURNED"].includes(submission.status);
  });
}
