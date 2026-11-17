import { createElement, type ReactNode } from "react";
import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/components/ui/FormDialog", () => ({ default: ({ children }: { children: ReactNode }) => createElement("div", null, children) }));

import LogoutDialog from "@/components/dashboard/LogoutDialog";

const { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server") as {
  renderToStaticMarkup(element: ReactNode): string;
};

describe("logout choices", () => {
  it("offers only logout and cancel for an already remembered device", () => {
    const html = renderToStaticMarkup(createElement(LogoutDialog, { open: true, onClose: vi.fn(), rememberedDevice: true }));
    expect(html.match(/<button\b/g)).toHaveLength(2);
    expect(html).toContain(">Log out</button>");
    expect(html).toContain(">Cancel</button>");
    expect(html).not.toContain("Remember &amp; log out");
  });
  it("offers a remember choice alongside plain logout and cancel on other devices", () => {
    const html = renderToStaticMarkup(createElement(LogoutDialog, { open: true, onClose: vi.fn(), rememberedDevice: false }));
    expect(html.match(/<button\b/g)).toHaveLength(3);
    expect(html).toContain(">Remember &amp; log out</button>");
    expect(html).toContain(">Log out</button>");
    expect(html).toContain(">Cancel</button>");
  });
});
