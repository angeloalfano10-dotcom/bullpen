import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Local Idea Validator", href: "/new" },
      { label: "Your AI Team", href: "/dashboard/team" },
      { label: "Pricing", href: "/pricing" },
      { label: "Today View", href: "/dashboard" },
    ],
  },
  {
    title: "Workspace",
    links: [
      { label: "Today", href: "/dashboard" },
      { label: "Business", href: "/dashboard/site" },
      { label: "Money", href: "/dashboard/analytics" },
      { label: "Activity", href: "/dashboard/tasks" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign in", href: "/login" },
      { label: "Create account", href: "/signup" },
      { label: "Billing & Credits", href: "/dashboard/billing" },
      { label: "Settings", href: "/dashboard/settings" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-[#E6E4E0] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2.5 text-[#0F0F0E]">
              <LogoMark />
              <span className="text-sm font-semibold tracking-tight">Bullpen</span>
            </Link>
            <p className="mt-3 max-w-[240px] text-xs leading-relaxed text-[#6F6C66]">
              The Autonomous AI Company OS. Six named AI employees running your business with 100% auto-refund protection.
            </p>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-semibold text-[#0F0F0E]">{col.title}</p>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-xs text-[#6F6C66] transition-colors hover:text-[#0F0F0E]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#E6E4E0] pt-6 text-xs text-[#6F6C66] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Bullpen. Autonomous AI Company OS.</p>
          <p className="tabular-nums">100% Auto-Refund on failed tasks · 0% revenue share</p>
        </div>
      </div>
    </footer>
  );
}
