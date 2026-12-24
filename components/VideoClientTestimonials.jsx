import { Suspense } from "react";
import { getAllVideoReviews } from "@/app/lib/videoReviews";
import { Testimonials } from "@/components/home/sections";
import VideoReviewsRow from "@/components/home/VideoReviewsRow";

// Client reviews on the 2026 design: the written reviews plus the admin-managed video row.
// The video reviews are read on the server so names and roles are in the HTML; the rest of the
// page never waits for them (Suspense). null from the loader = the row fetches in the browser.
async function LoadedVideoReviews() {
  const reviews = await getAllVideoReviews();
  return <VideoReviewsRow initialVideos={reviews} />;
}

export default function VideoClientTestimonials() {
  return (
    <Testimonials
      videoReviews={
        <Suspense fallback={<VideoReviewsRow pending />}>
          <LoadedVideoReviews />
        </Suspense>
      }
    />
  );
}
