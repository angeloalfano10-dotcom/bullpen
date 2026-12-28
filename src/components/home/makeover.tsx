"use client";

// Honest comparison of what Bullpen actually ships: replacing a generic placeholder page
// with a real 5-theme hosted Bullpen website + client-ready online quote.
import { Check } from "lucide-react";
import { BrowserFrame } from "@/components/kit/browser-frame";
import { Compare } from "@/components/kit/compare";
import { TiltIn } from "@/components/kit/tilt-in";

const Before = () => (
  <div className="flex h-full flex-col bg-[#e7e5df] p-5 text-[#33322e] md:p-8" style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif" }}>
    <div className="flex items-center justify-between border-b border-[#c9c6bd] pb-3 text-xs text-[#66645d]">
      <span>Apex Estimate Recovery</span>
      <span>Home · About · Contact</span>
    </div>
    <div className="my-auto max-w-xl py-6">
      <p className="text-xs uppercase tracking-widest text-[#7a7870]">Welcome to our website</p>
      <p className="mt-2 text-2xl font-semibold leading-tight text-[#22211e] md:text-3xl">We provide professional follow-up solutions for your business.</p>
      <p className="mt-3 text-xs leading-relaxed text-[#57554e] md:text-sm">
        Contact us today to learn more about our customized packages. Pricing available upon request. Please email info@example.com during office hours and we will get back to you when available.
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3 text-xs text-[#6e6c64]">
        <div className="border border-dashed border-[#b6b3aa] p-3">No packages or pricing shown</div>
        <div className="border border-dashed border-[#b6b3aa] p-3">No guarantee, FAQ, or online quote</div>
      </div>
      <span className="mt-5 inline-block border border-[#8f8d85] px-4 py-2 text-xs text-[#44423c]">Contact Us</span>
    </div>
    <p className="text-[11px] text-[#7c7a72]">Static page · Manual follow-ups · PDF quotes sent by hand</p>
  </div>
);

const After = () => (
  <div className="flex h-full flex-col justify-between bg-[#f6f1e9] p-5 text-[#1f1914] md:p-8">
    <div className="flex items-center justify-between border-b border-[#1f1914]/15 pb-3 text-xs md:text-sm">
      <span className="font-display text-base md:text-lg">Apex Recovery Desk</span>
      <div className="flex items-center gap-3 text-[#7c6e62]">
        <span className="hidden md:inline">Austin, TX</span>
        <span className="rounded bg-[#c2592b] px-3 py-1 text-xs font-medium text-[#fffdf9]">Book 10-day pilot</span>
      </div>
    </div>

    <div className="my-auto grid gap-4 py-3 md:grid-cols-[1.25fr_0.95fr] md:items-center md:gap-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1f1914]/20 bg-[#fffdf9] px-2.5 py-1 text-[11px] text-[#4c4137]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#c2592b]" /> Austin HVAC &amp; Roofing · 2 pilot slots open
        </span>
        <p className="font-display mt-3 text-2xl leading-[0.98] md:text-4xl">Turn dead estimates into booked installs this month.</p>
        <p className="mt-2.5 text-xs leading-relaxed text-[#4c4137] md:text-sm">
          Our team dials your cold 30-to-90-day quotes, answers financing questions, and puts confirmed jobs straight on your calendar.
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[["48 hrs", "Pilot live"], ["$0", "Setup fee"], ["12%", "Recovered cut"]].map(([v, l]) => (
            <div key={l} className="rounded-lg border border-[#1f1914]/12 bg-[#fffdf9] p-2.5">
              <p className="font-display text-lg leading-none md:text-xl">{v}</p>
              <p className="mt-1 text-[10px] text-[#7c6e62]">{l}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#1f1914]/15 bg-[#fffdf9] p-4 shadow-sm">
        <div className="flex items-center justify-between text-[11px] text-[#7c6e62]">
          <span>Hosted Quote · /q/pilot</span>
          <span className="font-medium text-[#c2592b]">Ready to accept</span>
        </div>
        <p className="font-display mt-2 text-lg leading-tight md:text-xl">30-Day Dead-Quote Pilot</p>
        <ul className="mt-3 space-y-1.5 border-t border-[#1f1914]/10 pt-2.5 text-xs text-[#4c4137]">
          <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[#c2592b]" /> Live phone follow-up on 50 cold quotes</li>
          <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[#c2592b]" /> Weekly recovered-revenue scorecard</li>
          <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[#c2592b]" /> 1-click accept + Stripe deposit link</li>
        </ul>
        <div className="mt-3 flex items-baseline justify-between border-t border-[#1f1914]/10 pt-2.5">
          <span className="text-xs text-[#7c6e62]">Pilot deposit</span>
          <span className="font-display text-2xl">$1,500</span>
        </div>
        <div className="mt-2.5 rounded bg-[#c2592b] py-2 text-center text-xs font-medium text-[#fffdf9]">Accept quote &amp; pay deposit</div>
      </div>
    </div>

    <p className="text-[11px] text-[#7c6e62]">Real Bullpen Warm Studio hosted site + live client quote link (5 themes included)</p>
  </div>
);

export function Makeover() {
  return (
    <figure className="mx-auto max-w-6xl px-4 md:px-10">
      <TiltIn>
        <BrowserFrame address="bullpen.app/s/apex-recovery-desk">
          <Compare className="h-[34rem] md:h-[36rem]" before={<Before />} after={<After />} />
        </BrowserFrame>
      </TiltIn>
      <figcaption className="mt-5 flex flex-wrap justify-between gap-x-8 gap-y-1 text-sm text-label">
        <span>Drag the handle to compare a vague placeholder page with what Bullpen actually hosts and sends.</span>
        <span>Built with Bullpen&rsquo;s 5-theme hosted site &amp; online quote engine.</span>
      </figcaption>
    </figure>
  );
}
