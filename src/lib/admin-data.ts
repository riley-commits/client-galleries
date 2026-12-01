import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PhotoRow } from "@/lib/types";

/** Supabase returns at most 1,000 rows per request, so page through big galleries. */
export async function allPhotos(supabase: SupabaseClient, galleryId: string) {
  const pageSize = 1000;
  const rows: PhotoRow[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("photos")
      .select("*")
      .eq("gallery_id", galleryId)
      .order("sort_order")
      .order("filename")
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data as PhotoRow[]) ?? []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}
