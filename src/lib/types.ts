export type Studio = {
  studio_name: string;
  tagline: string | null;
  about: string | null;
  contact_email: string | null;
  instagram: string | null;
  portfolio_enabled: boolean;
  has_owner: boolean;
};

/** A photo as the browser sees it: signed R2 links, never storage keys. */
export type Frame = {
  id: string;
  filename: string;
  width: number | null;
  height: number | null;
  thumbUrl: string;
  webUrl: string;
};

export type GalleryRow = {
  id: string;
  title: string;
  slug: string;
  event_date: string | null;
  description: string | null;
  cover_photo_id: string | null;
  status: "draft" | "published";
  password_hash: string | null;
  allow_downloads: boolean;
  allow_favorites: boolean;
  created_at: string;
  updated_at: string;
};

export type PhotoRow = {
  id: string;
  gallery_id: string;
  filename: string;
  key_thumb: string;
  key_web: string;
  key_original: string | null;
  width: number | null;
  height: number | null;
  size_bytes: number;
  sort_order: number;
  in_portfolio: boolean;
  created_at: string;
};

export type AdminPhoto = {
  id: string;
  filename: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  hasOriginal: boolean;
  inPortfolio: boolean;
  thumbUrl: string;
};

export type AdminVisitor = {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
  lastSeenAt: string;
  favoriteIds: string[];
};
