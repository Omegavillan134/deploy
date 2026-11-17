"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { wrapWheelIndex } from "@/lib/time-picker";

const ROW_HEIGHT = 36;
const MIDDLE_COPY = 3;
const COPIES = 7;

export default function WheelPicker({ label, value, options, onChange }: {
  label: string; value: string; options: string[]; onChange: (value: string) => void;
}) {
  const initialIndex = MIDDLE_COPY * options.length + Math.max(0, options.indexOf(value));
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const scroller = useRef<HTMLDivElement>(null);
  const settled = useRef<ReturnType<typeof setTimeout>>();
  const currentValue = useRef(value);
  const change = useRef(onChange);
  currentValue.current = value;
  change.current = onChange;

  useLayoutEffect(() => {
    if (!scroller.current) return;
    const index = MIDDLE_COPY * options.length + Math.max(0, options.indexOf(value));
    const actual = Math.round(scroller.current.scrollTop / ROW_HEIGHT);
    if (options[wrapWheelIndex(actual, options.length)] !== value || scroller.current.scrollTop === 0) {
      scroller.current.scrollTop = index * ROW_HEIGHT;
      setActiveIndex(index);
    }
  }, [value, options]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    let lastStep = -Infinity;
    const wheel = (event: WheelEvent) => {
      if (!event.deltaY || event.ctrlKey) return;
      event.preventDefault();
      const now = performance.now();
      if (now - lastStep < 80) return;
      lastStep = now;
       
      const index = Math.round(node.scrollTop / ROW_HEIGHT) + Math.sign(event.deltaY);
      node.scrollTop = (MIDDLE_COPY * options.length + wrapWheelIndex(index, options.length)) * ROW_HEIGHT;
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => {
      node.removeEventListener("wheel", wheel);
      if (settled.current) clearTimeout(settled.current);
    };
  }, [options.length]);

  const numeric = options.every((option) => /^\d+$/.test(option));
  const scrollTo = (index: number, smooth = true) => {
    scroller.current?.scrollTo({ top: index * ROW_HEIGHT, behavior: smooth ? "smooth" : "instant" });
  };

  return (
    <div className="min-w-0">
      <p className="mb-2 text-center text-xs font-semibold text-ink-soft">{label}</p>
      <div className="relative overflow-hidden rounded-xl border border-mint-100 bg-mint-50/30">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-1 top-1/2 h-[36px] -translate-y-1/2 rounded-lg border border-forest-700/25 bg-mint-100" />
        <div ref={scroller} role="spinbutton" tabIndex={0} aria-label={label}
          aria-valuemin={numeric ? Math.min(...options.map(Number)) : 1}
          aria-valuemax={numeric ? Math.max(...options.map(Number)) : options.length}
          aria-valuenow={numeric ? Number(value) : options.indexOf(value) + 1}
          aria-valuetext={value}
          className="relative snap-y snap-mandatory overflow-y-auto overflow-x-hidden overscroll-contain hide-scrollbar outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest-700"
          style={{ height: "var(--wheel-height, 180px)", paddingBlock: "calc((var(--wheel-height, 180px) - 36px) / 2)", touchAction: "pan-y" }}
          onScroll={(event) => {
            const node = event.currentTarget;
            const index = Math.round(node.scrollTop / ROW_HEIGHT);
            const next = options[wrapWheelIndex(index, options.length)];
            setActiveIndex(index);
            if (next !== currentValue.current) {
              currentValue.current = next;
              change.current(next);
            }
            if (settled.current) clearTimeout(settled.current);
            settled.current = setTimeout(() => {
              const centered = MIDDLE_COPY * options.length + wrapWheelIndex(Math.round(node.scrollTop / ROW_HEIGHT), options.length);
              if (Math.abs(node.scrollTop - centered * ROW_HEIGHT) > 1) node.scrollTop = centered * ROW_HEIGHT;
            }, 140);
          }}
          onKeyDown={(event) => {
            if (!["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(event.key)) return;
            event.preventDefault();
            const index = Math.round(event.currentTarget.scrollTop / ROW_HEIGHT);
            const next = event.key === "Home" ? (numeric ? options.length - 1 : 0)
              : event.key === "End" ? (numeric ? 0 : options.length - 1)
              : wrapWheelIndex(index + (event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : event.key === "PageUp" ? -5 : 5), options.length);
            scrollTo(MIDDLE_COPY * options.length + next, false);
          }}
        >
          {Array.from({ length: COPIES * options.length }, (_, index) => (
            <button key={index} type="button" tabIndex={-1} aria-hidden="true"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => scrollTo(index)}
              className={`flex h-[36px] w-full shrink-0 snap-center items-center justify-center text-lg tabular-nums transition-colors ${index === activeIndex ? "font-extrabold text-forest-900" : Math.abs(index - activeIndex) === 1 ? "font-medium text-ink" : "text-ink-soft"}`}
            >{options[wrapWheelIndex(index, options.length)]}</button>
          ))}
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-9 bg-gradient-to-b from-white/90 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-white/90 to-transparent" />
      </div>
    </div>
  );
}
