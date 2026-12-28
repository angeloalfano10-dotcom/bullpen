import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Backdrop } from "@/components/backdrop";
import { ThemeToggle } from "@/components/theme";

export default function NotFound() {
  return (
    <>
      <Backdrop />
      <main className="flex min-h-dvh flex-col px-5 py-6 md:px-10">
        <header className="flex items-center justify-between">
          <Link href="/" className="font-display text-3xl">Bullpen</Link>
          <ThemeToggle />
        </header>

        <div className="card m-auto w-full max-w-md p-8 text-center">
          <p className="text-sm text-muted">404</p>
          <h1 className="mt-2 text-4xl">Page not found</h1>
          <p className="mt-3 text-label">
            That link may have been moved, unpublished, or removed.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn btn-accent">
              <ArrowLeft className="h-4 w-4" /> Back home
            </Link>
            <Link href="/app" className="btn btn-quiet">Open workspace</Link>
          </div>
        </div>
      </main>
    </>
  );
}
