import Link from "next/link";
import Image from "next/image";

export default function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <Link href="/" className="flex min-w-0 max-w-full items-center gap-3 group" aria-label="CVSU LMS home">
      <Image
        src="/logo.png"
        alt="CVSU LMS"
        width={40}
        height={40}
        className="shrink-0 rounded-xl shadow-card"
        priority
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span
          className={`block whitespace-nowrap font-extrabold tracking-tight text-lg leading-tight ${
            dark ? "text-white" : "text-forest-900"
          }`}
        >
          CVSU <span className="text-forest-800">LMS</span>
        </span>
        <span
          className={`block max-w-[calc(100vw-9rem)] text-sm leading-tight font-medium sm:max-w-none sm:whitespace-nowrap ${
            dark ? "text-mint-200" : "text-ink-soft"
          }`}
        >
          Learning Management System
        </span>
      </span>
    </Link>
  );
}
