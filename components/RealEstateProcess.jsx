import { Container, Heading } from "@/components/home/ui";

const steps = [
  {
    title: "We learn your business",
    description:
      "First, we get on a call and learn about your business: who your customers are, what you sell, and what's worked (or hasn't) before.",
  },
  {
    title: "We plan & write the scripts",
    description:
      "Then we plan the month and write the scripts. You see them before anything gets filmed.",
  },
  {
    title: "We film, twice a week",
    description:
      "Our camera operator comes by twice a week to shoot. Each visit usually takes a couple of hours.",
  },
  {
    title: "We edit, approve & post",
    description:
      "We edit, send you the videos to approve, and post them once you're happy.",
  },
];

// /real-estate "How it works": four numbered steps on the 2026 design
const RealEstateProcess = () => {
  return (
    <section aria-labelledby="re-process-title" className="pt-28 lg:pt-[150px]">
      <Container>
        <Heading id="re-process-title" light="From First Call To" bold="Posted Video." className="ar-reveal" />
        <ol className="ar-reveal mt-12 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:mt-[56px] lg:grid-cols-4">
          {steps.map(({ title, description }, i) => (
            <li key={title} className="flex gap-4 border-t border-white/25 pt-8">
              <span className="text-[24px] font-extralight leading-[1.2] text-ar-coral-deep">{i + 1}</span>
              <div>
                <h3 className="text-[24px] font-light leading-[1.2] tracking-[-0.03em]">{title}</h3>
                <p className="mt-3 max-w-[320px] text-[16.5px] font-light leading-[1.55] text-white/70">{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
};

export default RealEstateProcess;
