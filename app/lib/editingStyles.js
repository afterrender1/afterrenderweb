// The four reel editing styles shown on the pricing page (old ReelEditingStyles section and the
// redesigned /pricing). Pure data: Cloudinary public ids and labels.
// Posters use the same Cloudinary transformation as before, so no new derived assets are created.
const CLOUDINARY_VIDEO = "https://res.cloudinary.com/dlurrugno/video/upload";

export const editingStyleVideo = (id) => `${CLOUDINARY_VIDEO}/${id}.mp4`;
export const editingStylePoster = (id) => `${CLOUDINARY_VIDEO}/so_0,w_360,c_limit,q_auto/${id}.jpg`;

export const EDITING_STYLES = [
  { id: "v1788183664/Adam_reel-1_phvxsx", label: "Short Form V1" },
  { id: "v1788183792/Matt_Short_03_jjo3qx", label: "Short Form V2" },
  { id: "v1789481156/Reel_04_c8woob", label: "Montage" },
  // From Our Work (What We Create → Motion Graphics & B-Roll)
  { id: "v1788184449/Reel-1_pxvgud", label: "Motion Graphics & B-Roll" },
];
