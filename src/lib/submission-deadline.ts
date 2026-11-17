export const SUBMISSION_CLOSED_MESSAGE = "The submission deadline has passed. Your teacher must extend it before you can make changes or hand in your work.";
export function isSubmissionClosed(dueAt: Date | string | null | undefined, now = Date.now()) {
  return !!dueAt && now >= new Date(dueAt).getTime();
}
