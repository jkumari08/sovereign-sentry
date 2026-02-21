"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Terminal" },
  { href: "/merchant", label: "Merchant" },
  { href: "/treasury", label: "Treasury" },
];

export default function Header() {
  const pathname = usePathname();

  return (
    <header className="h-[72px] bg-surface-0/70 backdrop-blur-2xl border-b border-stroke flex items-center justify-between px-8 sticky top-0 z-50">
      <div className="flex items-center gap-8">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-full bg-white/5 border border-stroke flex items-center justify-center group-hover:bg-white/10 transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M4 6L12 20L20 6" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M8 6L12 14L16 6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.4" />
            </svg>
          </div>
          <div>
            <div className="text-base font-bold text-label-1 leading-none tracking-tight">Vigil</div>
            <div className="text-xs text-label-3 leading-none mt-1 uppercase tracking-widest font-mono font-medium">audit protocol</div>
          </div>
        </Link>


        <nav className="flex items-center gap-2">
          {TABS.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`px-4 py-2 text-sm font-medium rounded-full transition-all ${active
                  ? "bg-white text-surface-0"
                  : "text-label-2 hover:text-label-1 hover:bg-white/5"
                  }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <ChainBadge name="Base" color="bg-blue" />
        <ChainBadge name="ADI" color="bg-yellow" />
        <div className="ml-2 mr-1 h-6 w-[1px] bg-stroke" />
        <button className="flex items-center gap-2 h-10 px-5 bg-white/5 hover:bg-white/15 border border-stroke rounded-full text-sm font-medium text-white transition-all">
          <div className="w-2 h-2 rounded-full bg-green shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
          Agent Active
        </button>
      </div>
    </header>
  );
}

function ChainBadge({ name, color }: { name: string; color: string }) {
  return (
    <div className="flex items-center gap-2 h-9 px-4 bg-surface-1 border border-stroke rounded-full">
      <div className={`w-2 h-2 rounded-full ${color}`} />
      <span className="text-xs font-semibold text-label-2">{name}</span>
    </div>
  );
}

