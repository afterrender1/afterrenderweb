"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Plus_Jakarta_Sans, Playfair_Display } from "@/app/lib/fonts";
import { Play, X, Video } from "lucide-react";
import PlaybackVideo from "@/components/PlaybackVideo";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["italic", "normal"],
  weight: ["400", "600", "700"],
});


export { videosCategories, videosItems } from "@/app/lib/portfolioVideos";
import { videosCategories, videosItems } from "@/app/lib/portfolioVideos";

export const graphicsCategories = [
  "Ad creatives",
  "Ai generated graphics",
  "App graphic",
  "Blog thumbnails",
  "Brand Kits & Assets",
  "Custom Icons",
  "Ebook graphics for website",
  "Infographics",
  "Pdfs",
  "Presentations",
  "Slide decks",
  "Social media graphics",
];



export const graphicsItems = [
  {
    id: "g1",
    title: "Toner Organic Skincare",
    category: "Ad creatives",
    imageUrl:
      "https://images.unsplash.com/photo-1556228720-195a672e8a03?q=80&w=800&auto=format&fit=crop",
    aspect: "aspect-[4/3]",
    gridSpan: "col-span-12 sm:col-span-6 lg:col-span-3",
    tag: "Cosmetics",
  },
  {
    id: "g2",
    title: "Snuggle Blanket Kids Campaign",
    category: "Ad creatives",
    imageUrl:
      "https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?q=80&w=800&auto=format&fit=crop",
    aspect: "aspect-[4/3]",
    gridSpan: "col-span-12 sm:col-span-6 lg:col-span-3",
    tag: "E-Commerce",
  },
  {
    id: "g3",
    title: "Unique Time Pieces - For Unique People",
    category: "Ad creatives",
    imageUrl:
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=800&auto=format&fit=crop",
    aspect: "aspect-[3/4]",
    gridSpan: "col-span-12 sm:col-span-6 lg:col-span-3",
    tag: "Luxury",
  },
  {
    id: "g4",
    title: "Timeless Elegance - Gold Rings",
    category: "Ad creatives",
    imageUrl:
      "https://images.unsplash.com/photo-1605100804763-247f67b3557e?q=80&w=800&auto=format&fit=crop",
    aspect: "aspect-[9/16]",
    gridSpan: "col-span-12 sm:col-span-6 lg:col-span-3 row-span-2",
    tag: "Jewelry",
  },
  {
    id: "g5",
    title: "EKOUAER Classic Nightshirt",
    category: "Ad creatives",
    imageUrl:
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?q=80&w=800&auto=format&fit=crop",
    aspect: "aspect-square",
    gridSpan: "col-span-12 sm:col-span-6 lg:col-span-3",
    tag: "Fashion",
  },
  {
    id: "g6",
    title: "Soft as moss - Leather Oxford Shoes",
    category: "Ad creatives",
    imageUrl:
      "https://images.unsplash.com/photo-1614252369475-531eba835eb1?q=80&w=800&auto=format&fit=crop",
    aspect: "aspect-[16/10]",
    gridSpan: "col-span-12 sm:col-span-6 lg:col-span-3",
    tag: "Footwear",
  },
  {
    id: "g7",
    title: "JBL HEAR Everything - Wireless Headphones",
    category: "Ad creatives",
    imageUrl:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=800&auto=format&fit=crop",
    aspect: "aspect-[16/9]",
    gridSpan: "col-span-12 sm:col-span-6 lg:col-span-3",
    tag: "Tech Audio",
  },
];


function VideoThumb({ video, onOpen }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <button
      type="button"
      onClick={() => video.videoUrl && onOpen(video)}
      aria-label={`Play video: ${video.title}`}
      className="group block w-full text-left cursor-pointer self-start"
    >
      <span
        className={`relative block w-full ${
          video.aspect || (video.isVertical ? "aspect-[9/16]" : "aspect-[16/9]")
        } overflow-hidden rounded-lg bg-gray-200`}
      >
        {!loaded && <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-black/[0.07]" />}
        <Image
          src={video.posterUrl}
          alt={`${video.title} (${video.category}): video editing sample by AfterRender`}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          onLoad={() => setLoaded(true)}
          className={`object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
        />
        <span className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors" />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black transition-transform duration-200 group-hover:scale-105">
            <Play className="h-4 w-4 fill-black ml-0.5" />
          </span>
        </span>
      </span>
      <span className="mt-2 block text-[13px] font-medium text-gray-700 line-clamp-1">{video.title}</span>
    </button>
  );
}

export default function CollectionPortfolio() {
  const [activeTab] = useState("videos");
  const [activeCategory, setActiveCategory] = useState("Long form edits");
  const [selectedVideo, setSelectedVideo] = useState(null);

  // Lock page scroll and allow Esc to close while the video popup is open
  useEffect(() => {
    if (!selectedVideo) return;
    const html = document.documentElement;
    const prevHtml = html.style.overflow;
    const prevBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") setSelectedVideo(null);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      html.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedVideo]);

  const currentCategories =
    activeTab === "graphics" ? graphicsCategories : videosCategories;

  const filteredVideos = videosItems.filter(
    (item) => item.category.toLowerCase().trim() === activeCategory.toLowerCase().trim()
  );

  const hasMixedVideos =
    filteredVideos.some((v) => !v.isVertical) &&
    filteredVideos.some((v) => v.isVertical);
  const longVideos = filteredVideos.filter((v) => !v.isVertical);
  const shortVideos = filteredVideos.filter((v) => v.isVertical);

  const renderVideoCard = (video) => (
    <VideoThumb key={video.id} video={video} onOpen={setSelectedVideo} />
  );

  const filteredGraphics = graphicsItems.filter(
    (item) => item.category.toLowerCase().trim() === activeCategory.toLowerCase().trim()
  );

  return (
    <section
      id="portfolio"
      className={`${jakarta.className} relative w-full bg-[#FAFAFA] text-black pt-12 sm:pt-16 pb-20 sm:pb-28 px-4 sm:px-6 lg:px-8 overflow-hidden scroll-mt-20`}
    >
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 sm:mb-10">
          <p className="mb-2 text-xs font-semibold tracking-[0.2em] uppercase text-gray-500">
            Portfolio
          </p>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-gray-950 tracking-tight">
            <span>Featured </span>
            <span className={`${playfair.className} italic font-normal text-gray-900`}>
              Projects
            </span>
          </h2>
          <p className="mt-3 text-gray-600 text-sm sm:text-base max-w-xl">
            A curated look at standout creations across industries and formats.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-12">
          {/* Categories: swipeable chips on mobile, plain list on desktop */}
          <nav aria-label="Work categories" className="w-full lg:w-56 shrink-0 lg:sticky lg:top-24 min-w-0">
            <h3 className="hidden lg:block mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">
              Our Work
            </h3>

            <ul className="flex lg:flex-col gap-2 lg:gap-0 overflow-x-auto lg:overflow-visible no-scrollbar -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 pb-1 lg:pb-0 lg:border-l lg:border-gray-200">
              {currentCategories.map((category) => {
                const isActive = activeCategory === category;
                return (
                  <li key={category} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      aria-pressed={isActive}
                      className={`whitespace-nowrap cursor-pointer text-sm transition-colors rounded-full px-4 py-2 border lg:rounded-none lg:border-0 lg:border-l-2 lg:-ml-px lg:px-4 lg:py-2.5 lg:text-left lg:w-full ${
                        isActive
                          ? "bg-gray-950 text-white border-gray-950 font-semibold lg:bg-transparent lg:text-gray-950 lg:border-gray-950"
                          : "bg-white text-gray-700 border-gray-300 hover:text-black lg:bg-transparent lg:border-transparent lg:text-gray-500 lg:hover:border-gray-400"
                      }`}
                    >
                      {category}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

    
          <main className="flex-1 w-full min-w-0">
            
            {activeTab === "videos" && (
              <motion.div
                key={`videos-${activeCategory}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="w-full"
              >
                {filteredVideos.length > 0 ? (
                  hasMixedVideos ? (
                    <div className="space-y-10">
                      <div>
                        <h4 className="mb-4 text-base font-semibold text-gray-950">Long form <span className="text-gray-400 font-normal">({longVideos.length})</span></h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-6">
                          {longVideos.map(renderVideoCard)}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-200">
                        <h4 className="mb-4 mt-8 text-base font-semibold text-gray-950">Shorts <span className="text-gray-400 font-normal">({shortVideos.length})</span></h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-x-3 sm:gap-x-4 gap-y-5">
                          {shortVideos.map(renderVideoCard)}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-x-3 sm:gap-x-4 gap-y-5">
                      {filteredVideos.map(renderVideoCard)}
                    </div>
                  )
                ) : (
                  <div className="w-full py-16 sm:py-20 px-6 rounded-lg border border-dashed border-gray-300 flex flex-col items-center justify-center text-center">
                    <Video className="w-6 h-6 text-gray-400 mb-3" />
                    <h3 className="text-gray-950 text-lg sm:text-xl font-bold mb-1.5">
                      {activeCategory}
                    </h3>
                    <p className="text-gray-500 text-xs sm:text-sm max-w-md mb-5 font-medium">
                      No videos uploaded yet in this category. Content will be added here soon.
                    </p>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === "graphics" && (
              <motion.div
                key={`graphics-${activeCategory}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="w-full"
              >
                {filteredGraphics.length > 0 ? (
                  <div className="grid grid-cols-12 gap-4 sm:gap-5">
                    {filteredGraphics.map((item) => (
                      <div
                        key={item.id}
                        className={`${item.gridSpan} group relative rounded-2xl overflow-hidden bg-white border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.05)] hover:border-gray-300 hover:shadow-[0_12px_32px_rgba(0,0,0,0.12)] transition-all duration-300 hover:-translate-y-1`}
                      >
                        <div className={`relative w-full ${item.aspect} overflow-hidden bg-gray-100`}>
                          <Image
                            src={item.imageUrl}
                            alt={item.title}
                            fill
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />

                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 p-4 flex flex-col justify-end">
                            <span className="text-[11px] font-bold text-[#48A2FF] uppercase tracking-wider">
                              {item.tag}
                            </span>
                            <h4 className="text-white text-xs sm:text-sm font-bold line-clamp-1">
                              {item.title}
                            </h4>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="w-full py-16 sm:py-20 px-6 rounded-2xl bg-white border border-gray-200/80 shadow-xs flex flex-col items-center justify-center text-center">
                    <h3 className="text-gray-950 text-lg sm:text-xl font-bold mb-1.5">
                      {activeCategory}
                    </h3>
                    <p className="text-gray-500 text-xs sm:text-sm max-w-md font-medium">
                      No graphics uploaded yet in this category.
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </main>
        </div>
      </div>

      <AnimatePresence>
        {selectedVideo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 overscroll-contain"
            onClick={() => setSelectedVideo(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className={`relative bg-black rounded-2xl overflow-hidden shadow-2xl border border-white/15 ${
                selectedVideo.isVertical
                  ? "w-full max-w-sm aspect-[9/16] max-h-[90dvh]"
                  : "w-full max-w-4xl aspect-video"
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedVideo(null)}
                className="absolute top-3 right-3 z-30 p-2 rounded-full bg-black/70 hover:bg-black text-white transition-colors cursor-pointer"
                aria-label="Close video player"
              >
                <X size={20} />
              </button>

              <PlaybackVideo
                key={selectedVideo.videoUrl}
                src={selectedVideo.videoUrl}
                autoPlay
                controls
                controlsList="nodownload"
                disablePictureInPicture
                onContextMenu={(e) => e.preventDefault()}
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
