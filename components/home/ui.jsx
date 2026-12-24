// Building blocks of the 2026 design system (homepage first, reusable on later pages).
// Presentational only: no hooks, so both server and client components can use them.

export const CALENDLY_URL = "https://calendly.com/afterrenderagency/new-meeting";

// Full-width frame with the reference's 80px side margins on desktop (wider screens scale the whole
// page up, see .ar-scale in globals.css, so the margins stay in proportion)
export function Container({ as: Tag = "div", className = "", children, ...props }) {
  return (
    <Tag className={`w-full px-5 sm:px-8 lg:px-20 ${className}`} {...props}>
      {children}
    </Tag>
  );
}

// Light display line with an emphasised bold phrase: <Heading light="Simple Plans." bold="No Contracts." />
// `breakBold` puts the bold phrase on its own line.
export function Heading({ as: Tag = "h2", light, bold, breakBold = false, className = "", id }) {
  return (
    <Tag id={id} className={`ar-display text-[40px] sm:text-[52px] lg:text-[60px] ${className}`}>
      {light}
      {bold && (breakBold ? <br /> : " ")}
      {bold && <strong>{bold}</strong>}
    </Tag>
  );
}

const btnBase =
  "group inline-flex h-[50px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-6 text-[15.5px] font-semibold tracking-[-0.01em] transition-[background-color,border-color,color,transform,box-shadow] duration-300 ease-[var(--ease-ar)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.98]";

export const btnPrimary = `${btnBase} bg-white text-[#0b0710] hover:bg-[#f3eef2] hover:shadow-[0_10px_30px_-12px_rgba(255,255,255,0.45)]`;
export const btnGhost = `${btnBase} border border-white/35 text-white hover:border-white/70 hover:bg-white/[0.06]`;

// Four-point spark used on the "$15" buttons
export function Spark({ className = "" }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`h-[18px] w-[18px] transition-transform duration-500 ease-[var(--ease-ar)] group-hover:rotate-90 ${className}`}>
      <path
        d="M12 2.5c.5 4.9 2.6 7 7.5 7.5v.01c-4.9.5-7 2.6-7.5 7.5h-.01c-.5-4.9-2.6-7-7.5-7.5V10c4.9-.5 7-2.6 7.5-7.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        transform="translate(0 2)"
      />
    </svg>
  );
}

// "Still have questions? Book a call" prompt for the FAQ `aside`
export function BookCallAside({ text = "Still have questions?" }) {
  return (
    <div className="mt-10 lg:mt-[44px]">
      <p className="text-[17px] font-light text-white/75">{text}</p>
      <a
        href={CALENDLY_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex h-[50px] items-center rounded-full border border-white/40 px-6 text-[15.5px] font-medium transition-[background-color,border-color] duration-300 hover:border-white/80 hover:bg-white/[0.06]"
      >
        Book a call
      </a>
    </div>
  );
}
