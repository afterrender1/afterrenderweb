// Calendly booking as a plain iframe. Unlike Calendly's widget.js (which fills the div once when the script
// loads), an iframe is part of the markup, so it is still there after client-side navigation and re-renders,
// and no extra script has to download.
export default function CalendlyEmbed({ url, title = "Book a call with AfterRender", className = "" }) {
  const src = `${url}${url.includes("?") ? "&" : "?"}embed_type=Inline`;
  return <iframe src={src} title={title} loading="lazy" className={`block w-full border-0 ${className}`} style={{ minWidth: "300px" }} />;
}
