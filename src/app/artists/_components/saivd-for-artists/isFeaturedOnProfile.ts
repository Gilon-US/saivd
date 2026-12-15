/**
 * Re-export the profile featuring seam. Prefer importing from `onProfileFeatured`
 * for setters; this module keeps the historical `isFeaturedOnProfile` name.
 */

export {
  isFeaturedOnProfile,
  readServerOnProfileFlag,
  setFeaturedOnProfile,
  setFeaturedOnProfileBulk,
  useOnProfileFeatured,
  type OnProfileItem,
  type OnProfileMediaKind,
} from "./onProfileFeatured";
