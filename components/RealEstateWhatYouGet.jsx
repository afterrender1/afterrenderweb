import { FileText, Camera, UploadCloud } from "lucide-react";
import { Container, Heading } from "@/components/home/ui";

const highlights = [
  {
    icon: FileText,
    title: "A Script Before Every Shoot",
    description:
      "We send you a script ahead of time, so nobody's standing around wondering what to say.",
  },
  {
    icon: Camera,
    title: "On-Location, Twice a Week",
    description:
      "Our camera operator visits your business two days a week to film everything you need.",
  },
  {
    icon: UploadCloud,
    title: "Edited & Uploaded For You",
    description:
      "Our editors turn the footage into finished videos, and we upload them to your channels.",
  },
];

// /real-estate "What you get" on the 2026 design
const RealEstateWhatYouGet = () => {
  return (
    <section aria-labelledby="re-get-title" className="pt-28 lg:pt-[150px]">
      <Container className="grid gap-12 lg:grid-cols-2 lg:gap-20">
        <div className="ar-reveal">
          <Heading id="re-get-title" light="Consistent Video," bold="Off Your Plate." breakBold />
          <div className="mt-8 max-w-[560px] space-y-5 text-[17px] font-light leading-[1.65] text-white/75">
            <p>
              Most businesses know they should be posting video. The problem is finding the time to plan it, film it, edit
              it and actually get it online every week. That&apos;s the part we take off your plate.
            </p>
            <p>
              Our camera operator visits your business two days a week. Before every shoot, we send you a script, so
              nobody&apos;s standing around wondering what to say. After the shoot, our editors turn the footage into
              finished videos, and we upload them to your channels for you.
            </p>
          </div>
        </div>
        <ul className="flex flex-col gap-4">
          {highlights.map(({ icon: Icon, title, description }) => (
            <li key={title} className="ar-reveal flex items-start gap-5 rounded-[28px] border border-white/15 bg-ar-surface p-7">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ar-chip text-ar-coral">
                <Icon size={21} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-[22px] font-light tracking-[-0.03em]">{title}</h3>
                <p className="mt-2 text-[15.5px] font-light leading-[1.55] text-white/70">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
};

export default RealEstateWhatYouGet;
