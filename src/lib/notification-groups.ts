export type InboxNotification = {
  id: string; title: string; body: string; link: string | null;
  classId: string | null; createdAt: string; readAt: string | null;
};
export type NotificationGroup = InboxNotification & { ids: string[]; key: string };
 
export function groupNotifications(items: InboxNotification[], teacher: boolean): NotificationGroup[] {
  const result: NotificationGroup[] = [];
  const groups = new Map<string, { row: NotificationGroup; names: Map<string, string>; assignment: string }>();
  for (const n of [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))) {
    const row: NotificationGroup = { ...n, ids: [n.id], key: `notification:${n.id}` };
    const assignment = n.link?.match(/^\/dashboard\/classes\/([^/?#]+)\/assignments\/([^/?#]+)(?:[/?#]|$)/);
    const submission = n.body.match(/^(.+?) (?:submitted|handed in) "(.+)"(?: \(late\))?$/);
    if (!teacher || n.title !== "Submission received" || !assignment || !submission) {
      result.push(row); continue;
    }
    const key = JSON.stringify([assignment[1], assignment[2]]);
    row.key = key;
    let stack = groups.get(key);
    if (!stack) {
      stack = { row, names: new Map(), assignment: submission[2] };
      groups.set(key, stack); result.push(row);
    } else {
      stack.row.ids.push(n.id);
      if (!n.readAt) stack.row.readAt = null;
    }
    const name = submission[1].trim();
    if (!stack.names.has(name.toLocaleLowerCase())) stack.names.set(name.toLocaleLowerCase(), name);
    const first = stack.names.values().next().value!;
    const others = stack.names.size - 1;
    stack.row.title = others ? "Submissions received" : "Submission received";
    stack.row.body = `${first}${others ? ` and ${others} ${others === 1 ? "other" : "others"}` : ""} submitted "${stack.assignment}"`;
  }
  return result;
}
