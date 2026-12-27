// A plain browser window. Adapted from Cult UI's mock browser (cult-ui.com).
export function BrowserFrame({ address, children }: { address: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl border border-strong bg-night shadow-[0_60px_120px_-30px_rgb(0_0_0/0.6)]">
      <div className="flex items-center gap-4 border-b border-line px-4 py-3">
        <div className="flex gap-1.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full border border-strong" />)}</div>
        <p className="mx-auto rounded border border-line px-6 py-1 text-xs text-muted md:px-16">{address}</p>
        <span className="w-10" />
      </div>
      {children}
    </div>
  );
}
