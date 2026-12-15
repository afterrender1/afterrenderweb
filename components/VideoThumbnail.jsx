"use client";

// Static thumbnail for decorative video cards (showcase grids, marquees, carousels). It replaces the
// old muted autoplay loops: no <video> element and no video request at all, only the still frame.
// The image comes through next/image, so visitors get it from the site's own image cache, not
// from Cloudinary. A failed thumbnail falls back to the card's background colour.
import React, { useState } from "react";
import Image from "next/image";

// `poster`: Cloudinary still frame (…/video/upload/so_0,w_<width>,…/id.jpg) or a local image.
// `className`: same classes the video had (size/position/object-fit), applied to the <img>.
export default function VideoThumbnail({ poster, label = "", className = "", sizes, priority = false }) {
  const [failed, setFailed] = useState(false);
  if (!poster || failed) return <span aria-hidden="true" className={`${className} block bg-gray-200`} />;

  const width = Number(poster.match(/[,/]w_(\d+)/)?.[1]) || 640;
  return (
    <Image
      src={poster}
      alt={label}
      width={width}
      height={Math.round((width * 16) / 9)}
      sizes={sizes}
      priority={priority}
      draggable={false}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
