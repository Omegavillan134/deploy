"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./SettingsClient.module.css";

export default function SettingsSecurityList({ label, children }: { label: string; children: ReactNode[] }) {
  const content = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  const scrollable = children.length > 4;
  useEffect(() => {
    const list = content.current;
    if (!list || !scrollable) { setHeight(undefined); return; }
    const rows = Array.from(list.children).slice(0, 4);
    const measure = () => {
      if (rows.length === 4) setHeight(rows[3].getBoundingClientRect().bottom - rows[0].getBoundingClientRect().top);
    };
    measure();
    const observer = new ResizeObserver(measure);
    rows.forEach(row => observer.observe(row));
    return () => observer.disconnect();
  }, [scrollable, children.length]);
  return <div className={`${styles.securityList} hide-scrollbar`} role="region" aria-label={label} tabIndex={scrollable ? 0 : undefined}
    style={scrollable ? { maxHeight: height ?? "28rem" } : undefined}>
    <div ref={content}>{children}</div>
  </div>;
}
