import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import ClickToPlayVideo from "@/components/ClickToPlayVideo";
import { EDITING_STYLES, editingStylePoster, editingStyleVideo } from "@/app/lib/editingStyles";
import { Container, Heading } from "@/components/home/ui";

// The four reel styles: a still frame with a play button; the reel itself loads only on play
// (its pre-generated 720p rendition, same as before).
export default function EditingStyles() {
  return (
    <section aria-labelledby="styles-title" className="pt-28 lg:pt-[150px]">
      <Container>
        <div className="ar-reveal flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
          <Heading
            id="styles-title"
            light="Take Your Pick From"
            bold="4 Editing Styles."
            className="max-w-[700px] lg:!text-[60px]"
          />
          <Link
            href="/our-work"
            className="group inline-flex h-[50px] shrink-0 items-center gap-2 self-start rounded-full border border-white/40 px-6 text-[15.5px] font-medium transition-[background-color,border-color] duration-300 hover:border-white/80 hover:bg-white/[0.06] sm:mb-2 sm:self-auto"
          >
            See all our work
            <ArrowUpRight size={17} strokeWidth={1.75} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>

        <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-5 lg:mt-[56px] lg:grid-cols-4">
          {EDITING_STYLES.map(({ id, label }) => (
            <li key={id} className="ar-reveal overflow-hidden rounded-[22px] border border-white/15 bg-ar-surface sm:rounded-[28px]">
              <h3 className="flex min-h-[64px] items-center px-4 py-3 text-[14.5px] font-normal leading-tight tracking-[-0.01em] sm:min-h-0 sm:px-6 sm:py-5 sm:text-[17.5px]">{label}</h3>
              <div className="relative aspect-[9/16] overflow-hidden rounded-t-[22px] border-t border-white/15 bg-[linear-gradient(180deg,#3b2233_0%,#7d4a68_60%,#a86a86_100%)] sm:rounded-t-[28px]">
                <ClickToPlayVideo
                  src={editingStyleVideo(id)}
                  poster={editingStylePoster(id)}
                  posterAlt={`${label} reel`}
                  posterSizes="(min-width: 1024px) 23vw, 46vw"
                  title={`${label} reel`}
                  playLabel={`Play the ${label} reel`}
                  fit="cover"
                  size="sm"
                  // 720p H.264 renditions already generated for these four reels
                  preferRendition
                  loop
                  className="absolute inset-0 h-full w-full"
                />
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
