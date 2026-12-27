"use client";

// One made-up shop, before and after. Every fact in the new version is already buried in the old one.
import { BrowserFrame } from "@/components/kit/browser-frame";
import { Compare } from "@/components/kit/compare";
import { TiltIn } from "@/components/kit/tilt-in";

const Wheel = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 190)`}>
    <circle r="82" /><circle r="74" strokeWidth="2" /><circle r="9" />
    <g strokeWidth="2">
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1="0" y1="-9" x2="0" y2="-74" transform={`rotate(${i * 30})`} />)}
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="14s" repeatCount="indefinite" />
    </g>
  </g>
);

const Bike = () => (
  <svg viewBox="0 0 480 290" className="w-full" fill="none" stroke="#16110f" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <Wheel x={98} /><Wheel x={382} />
    <path d="M98 190 170 84 332 84 232 190Z M170 84 232 190 M156 62 170 84" />
    <path d="M382 190 326 58 M326 58 352 44 374 52 M134 60 178 60" />
    <circle cx="232" cy="190" r="20" fill="#ff5a36" /><path d="M232 190 252 224 M242 224 264 224" />
  </svg>
);

const Before = () => (
  <div className="h-full bg-[#dedbd0] p-4 text-center text-[11px] leading-snug text-[#3a3a3a] md:p-7 md:text-[13px]" style={{ fontFamily: "Verdana, Geneva, sans-serif" }}>
    <p className="text-[#7a7a7a]" style={{ fontFamily: "'Times New Roman', serif", fontSize: "1.9em" }}>Welcome to Northside Cycles Website</p>
    <p className="mt-2 text-[#3b4f86] underline">Home | About Us | News | Links | Gallery (coming soon) | Contact</p>
    <div className="mx-auto mt-4 max-w-2xl border border-[#aaa79c] bg-[#ebe9e1] p-3 text-left md:p-5">
      <p>Northside Cycles was established in 1998 and is a family run business. We are passionate about cycling and pride ourselves on our service. We stock a range of parts and accessories for all types of bicycle.</p>
      <p className="mt-2">We also do repairs. Most repairs are done the same day if you bring it in before 11am, prices are from £25 depending on the job. We have reviews on the internet from our customers.</p>
      <p className="mt-2">Please ring during opening hours to enquire about availability. Opening hours are listed on the contact page.</p>
      <div className="mt-4 flex h-24 items-center justify-center border border-dashed border-[#aaa79c] text-[#8b887d]">shop_front_2.jpg</div>
    </div>
    <p className="mt-4 text-[#8b887d]">Last updated 14/03/2014</p>
  </div>
);

const After = () => (
  <div className="flex h-full flex-col bg-[#ff5a36] p-5 text-[#16110f] md:p-9">
    <div className="flex items-center justify-between text-sm font-semibold md:text-base"><span>Northside Cycles</span><span className="hidden md:inline">Family run since 1998</span></div>
    <div className="grid flex-1 items-center gap-2 md:grid-cols-[1.1fr_1fr]">
      <div className="relative z-10">
        <p className="text-[2.7rem] font-extrabold leading-[0.9] tracking-[-0.055em] md:text-[4.9rem]">In by 11.<br />Riding home tonight.</p>
        <p className="mt-4 max-w-xs text-sm font-medium md:text-lg">Most repairs done the same day, from £25.</p>
        <div className="mt-5 flex items-center gap-4"><span className="rounded-full bg-[#16110f] px-5 py-3 text-sm font-semibold text-white md:text-base">Book a repair</span><span className="text-sm font-semibold underline underline-offset-4 md:text-base">Call us</span></div>
      </div>
      <div className="mx-auto w-3/4 md:w-full"><Bike /></div>
    </div>
  </div>
);

export function Makeover() {
  return (
    <figure className="mx-auto max-w-6xl px-4 md:px-10">
      <TiltIn>
        <BrowserFrame address="northsidecycles.example">
          <Compare className="h-[34rem] md:h-[36rem]" before={<Before />} after={<After />} />
        </BrowserFrame>
      </TiltIn>
      <figcaption className="mt-5 flex flex-wrap justify-between gap-x-8 gap-y-1 text-sm text-label">
        <span>Whether you&rsquo;re launching a first offer page or sharpening an existing one. Drag the handle to compare.</span>
        <span>Northside Cycles is an example we made up.</span>
      </figcaption>
    </figure>
  );
}
