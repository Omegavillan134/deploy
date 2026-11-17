"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type State = { unreadCount: number; setUnreadCount: (count: number) => void };
const Context = createContext<State | null>(null);
export function useNotificationState() {
  const value = useContext(Context);
  if (!value) throw new Error("Notification state is unavailable.");
  return value;
}
export default function NotificationState({ groups, children }: {
  groups: { key: string; ids: string[] }[]; children: ReactNode;
}) {
  const [unreadCount, setUnreadCount] = useState(groups.length);
  useEffect(() => { setUnreadCount(groups.length); }, [groups]);
  return <Context.Provider value={{ unreadCount, setUnreadCount }}>{children}</Context.Provider>;
}
