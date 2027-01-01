import { apiConfig, httpRequest } from "./api";
import { getAdminSession } from "./admin-auth";

export interface MediaItem { id: string; section: string; slot_key: string | null; title: string; alt_text: string; cloudinary_url: string; cloudinary_public_id: string; display_order: number; is_active: boolean; source_path?: string | null; updated_at: string | null; }
const token = () => {
  const session = getAdminSession();
  if (!session) throw new Error("Please sign in again.");
  return { Authorization: `Bearer ${session.access_token}` };
};
export const optimizedImageUrl = (url: string) => url.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
/** Public Cloudinary account name (it is part of every image link, not a secret). */
const cloudName = "dhosjpop2";
const stableId = (source: string) => "lakshmi-durga/" + source.slice("/images/".length).replace(/\.\w+$/, "");
/**
 * The site names its pictures "/images/…", but none are kept in the project: this
 * turns that name into the picture's Cloudinary link. Other links are unchanged.
 */
export const cloudImage = (source: string) =>
  /^\/images\/.+\.(png|jpe?g|webp)$/.test(source)
    ? `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto/${stableId(source)}`
    : source;
/** The picture saved for this name in the database, or its original upload. */
export function managedImage(source: string, media: MediaItem[] | undefined) {
  const record = media?.find((item) => item.source_path === source);
  // An unreplaced picture keeps its first link, so it is not downloaded twice.
  return record && record.cloudinary_public_id !== stableId(source)
    ? optimizedImageUrl(record.cloudinary_url)
    : cloudImage(source);
}
export const readMedia = (query = "") => httpRequest<MediaItem[]>(`/api/media${query}`);
export const readMediaEditor = () => httpRequest<MediaItem[]>("/api/media/editor", { headers: token(), cache: "no-store" });
export const uploadMedia = (data: FormData) => httpRequest<MediaItem>("/api/media/upload", { method: "POST", headers: token(), body: data });
export const updateMedia = (id: string, data: FormData) => httpRequest<MediaItem>(`/api/media/${id}`, { method: "PATCH", headers: token(), body: data });
export const deleteMedia = (id: string) => httpRequest<void>(`/api/media/${id}`, { method: "DELETE", headers: token() });
export const mediaEnabled = () => Boolean(apiConfig.baseUrl);
