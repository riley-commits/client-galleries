"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Heart, ImageIcon, Star, Trash2 } from "lucide-react";
import { Uploader } from "@/components/admin/Uploader";
import { CopyLinkButton } from "@/components/admin/CopyLinkButton";
import * as ui from "@/components/admin/ui";
import { browserSupabase } from "@/lib/supabase/browser";
import type { AdminPhoto, AdminVisitor } from "@/lib/types";
import { baseName, formatBytes, formatDate, isSlug } from "@/lib/util";

type Gallery = {
  id: string;
  title: string;
  slug: string;
  eventDate: string | null;
  description: string | null;
  status: "draft" | "published";
  coverPhotoId: string | null;
  hasPassword: boolean;
  allowDownloads: boolean;
  allowFavorites: boolean;
};

type Props = {
  gallery: Gallery;
  photos: AdminPhoto[];
  visitors: AdminVisitor[];
  uploadsEnabled: boolean;
};

type Tab = "photos" | "favourites" | "settings";

export function GalleryManager(props: Props) {
  const router = useRouter();
  const supabase = browserSupabase();

  // Local copies so edits show instantly; refreshed whenever the server sends new props.
  const [source, setSource] = useState(props);
  const [gallery, setGallery] = useState(props.gallery);
  const [photos, setPhotos] = useState(props.photos);
  if (source !== props) {
    setSource(props);
    setGallery(props.gallery);
    setPhotos(props.photos);
  }

  const [tab, setTab] = useState<Tab>("photos");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const favouriteCounts = useMemo(() => {
    const counts = new Map<string, number>();
    props.visitors.forEach((v) => v.favoriteIds.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1)));
    return counts;
  }, [props.visitors]);
  const existingNames = useMemo(() => new Set(photos.map((p) => p.filename.toLowerCase())), [photos]);
  const totalBytes = photos.reduce((sum, p) => sum + p.sizeBytes, 0);

  function flash(message: string) {
    setNotice(message);
    setTimeout(() => setNotice((current) => (current === message ? null : current)), 4000);
  }

  async function updateGallery(patch: Record<string, unknown>, local: Partial<Gallery>, done?: string) {
    const { error } = await supabase.from("galleries").update(patch).eq("id", gallery.id);
    if (error) {
      flash(error.code === "23505" ? "That link is already used by another gallery." : error.message);
      return false;
    }
    setGallery((g) => ({ ...g, ...local }));
    if (done) flash(done);
    router.refresh();
    return true;
  }

  async function setStatus(status: "draft" | "published") {
    setBusy(true);
    await updateGallery({ status }, { status }, status === "published" ? "Published." : "Moved back to draft.");
    setBusy(false);
  }

  async function setCover(photoId: string) {
    await updateGallery({ cover_photo_id: photoId }, { coverPhotoId: photoId }, "Cover photo set.");
  }

  async function togglePortfolio(photo: AdminPhoto) {
    const next = !photo.inPortfolio;
    const { error } = await supabase.from("photos").update({ in_portfolio: next }).eq("id", photo.id);
    if (error) return flash(error.message);
    setPhotos((list) => list.map((p) => (p.id === photo.id ? { ...p, inPortfolio: next } : p)));
    flash(next ? "Added to your portfolio." : "Removed from your portfolio.");
  }

  async function deletePhotos(ids: string[]) {
    if (ids.length === 0) return;
    const label = ids.length === 1 ? "this photo" : `these ${ids.length} photos`;
    if (!window.confirm(`Delete ${label}? Clients' favourites of ${label} are removed too. This can't be undone.`)) {
      return;
    }
    setBusy(true);
    const response = await fetch("/api/admin/photos/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });
    setBusy(false);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      return flash(body?.error ?? "The photos couldn't be deleted.");
    }
    setPhotos((list) => list.filter((p) => !ids.includes(p.id)));
    setSelected(new Set());
    flash(ids.length === 1 ? "Photo deleted." : `${ids.length} photos deleted.`);
    router.refresh();
  }

  function toggleSelect(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "photos", label: "Photos", count: photos.length },
    { id: "favourites", label: "Favourites", count: props.visitors.length },
    { id: "settings", label: "Settings" },
  ];

  return (
    <>
      <Link href="/admin" className={ui.quiet}>
        <ArrowLeft className="size-4" /> All galleries
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className={`${ui.pageTitle} break-words`}>{gallery.title}</h1>
          <p className="mt-2 text-sm text-silver">
            {gallery.status === "published" ? "Published" : "Draft: only you can see it"}
            {gallery.eventDate ? `, shot ${formatDate(gallery.eventDate)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {gallery.status === "published" ? (
            <>
              <CopyLinkButton slug={gallery.slug} className={ui.primary} />
              <a href={`/g/${gallery.slug}`} target="_blank" rel="noopener" className={ui.secondary}>
                Open gallery
              </a>
              <button type="button" disabled={busy} onClick={() => setStatus("draft")} className={ui.quiet}>
                Unpublish
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy || photos.length === 0}
              onClick={() => setStatus("published")}
              className={ui.primary}
              title={photos.length === 0 ? "Upload photos before publishing" : undefined}
            >
              Publish gallery
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 flex gap-6 border-b border-rule text-sm" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 pb-3 ${tab === t.id ? "border-ink" : "border-transparent text-silver hover:text-ink"}`}
          >
            {t.label}
            {t.count !== undefined ? <span className="ml-1.5 tabular-nums text-silver">{t.count}</span> : null}
          </button>
        ))}
      </div>

      <div className="pt-8">
        {tab === "photos" ? (
          <>
            {props.uploadsEnabled ? (
              <Uploader
                galleryId={gallery.id}
                existingNames={existingNames}
                onUploaded={async (firstId) => {
                  if (!gallery.coverPhotoId && firstId) {
                    await supabase.from("galleries").update({ cover_photo_id: firstId }).eq("id", gallery.id);
                  }
                  router.refresh();
                }}
              />
            ) : (
              <p className="border border-rule bg-paper px-5 py-4 text-sm">
                Uploads are off until photo storage is connected. See the note at the top of the page.
              </p>
            )}

            <div className="mt-8 flex min-h-9 flex-wrap items-center justify-between gap-4 text-sm">
              {selected.size > 0 ? (
                <div className="flex items-center gap-4">
                  <span>{selected.size} selected</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => deletePhotos([...selected])}
                    className={ui.danger}
                  >
                    <Trash2 className="size-4" /> Delete selected
                  </button>
                  <button type="button" onClick={() => setSelected(new Set())} className={ui.quiet}>
                    Clear selection
                  </button>
                </div>
              ) : (
                <span className="text-silver">
                  {photos.length} {photos.length === 1 ? "photo" : "photos"}, {formatBytes(totalBytes)}
                </span>
              )}
              {photos.length > 0 && selected.size === 0 ? (
                <span className="text-silver">Click photos to select them.</span>
              ) : null}
            </div>

            {photos.length === 0 ? (
              <p className="mt-6 text-silver">No photos yet. Upload some above.</p>
            ) : (
              <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-3 gap-y-5">
                {photos.map((photo) => {
                  const isSelected = selected.has(photo.id);
                  const isCover = gallery.coverPhotoId === photo.id;
                  const hearts = favouriteCounts.get(photo.id) ?? 0;
                  return (
                    <li key={photo.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => toggleSelect(photo.id)}
                        aria-pressed={isSelected}
                        aria-label={`Select ${photo.filename}`}
                        className={`relative block aspect-[4/3] w-full bg-paper ${isSelected ? "ring-2 ring-ink ring-offset-2" : ""}`}
                      >
                        {photo.thumbUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- signed R2 link
                          <img src={photo.thumbUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
                        ) : null}
                        {isSelected ? (
                          <span className="absolute top-1.5 left-1.5 rounded-full bg-ink p-0.5 text-white">
                            <Check className="size-3.5" />
                          </span>
                        ) : null}
                        {isCover ? (
                          <span className="absolute bottom-1.5 left-1.5 bg-wall px-1.5 py-0.5 text-xs">Cover</span>
                        ) : null}
                      </button>
                      <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-100 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
                        <IconButton label={isCover ? "This is the cover photo" : "Set as cover"} onClick={() => setCover(photo.id)}>
                          <ImageIcon className="size-3.5" />
                        </IconButton>
                        <IconButton label="Delete photo" onClick={() => deletePhotos([photo.id])}>
                          <Trash2 className="size-3.5" />
                        </IconButton>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-xs">
                        <span className="min-w-0 flex-1 truncate text-silver" title={photo.filename}>
                          {photo.filename}
                        </span>
                        {hearts > 0 ? (
                          <span className="flex items-center gap-0.5 text-marker" title={`${hearts} client favourite${hearts > 1 ? "s" : ""}`}>
                            <Heart className="size-3" fill="currentColor" /> {hearts}
                          </span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => togglePortfolio(photo)}
                          aria-pressed={photo.inPortfolio}
                          aria-label={photo.inPortfolio ? "Remove from portfolio" : "Add to portfolio"}
                          title={photo.inPortfolio ? "In your portfolio" : "Add to portfolio"}
                          className={photo.inPortfolio ? "text-ink" : "text-silver/60 hover:text-ink"}
                        >
                          <Star className="size-3.5" fill={photo.inPortfolio ? "currentColor" : "none"} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : null}

        {tab === "favourites" ? <Favourites visitors={props.visitors} photos={photos} enabled={gallery.allowFavorites} /> : null}

        {tab === "settings" ? (
          <Settings
            gallery={gallery}
            photoCount={photos.length}
            onSave={(patch, local) => updateGallery(patch, local, "Changes saved.")}
            onPassword={async (password) => {
              const { error } = await supabase.rpc("set_gallery_password", {
                p_gallery_id: gallery.id,
                p_password: password,
              });
              if (error) return flash(error.message);
              setGallery((g) => ({ ...g, hasPassword: Boolean(password) }));
              flash(password ? "Password set." : "Password removed.");
              router.refresh();
            }}
            onDelete={async () => {
              const response = await fetch("/api/admin/galleries/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: gallery.id }),
              });
              if (!response.ok) {
                const body = await response.json().catch(() => null);
                return flash(body?.error ?? "The gallery couldn't be deleted.");
              }
              router.replace("/admin");
              router.refresh();
            }}
          />
        ) : null}
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
        {notice ? <p className="bg-ink px-4 py-2.5 text-sm text-white shadow-lg">{notice}</p> : null}
      </div>
    </>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-full bg-wall/90 p-1.5 text-ink shadow-sm hover:bg-ink hover:text-white"
    >
      {children}
    </button>
  );
}

function Favourites({ visitors, photos, enabled }: { visitors: AdminVisitor[]; photos: AdminPhoto[]; enabled: boolean }) {
  const byId = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos]);
  const [copied, setCopied] = useState<string | null>(null);

  if (visitors.length === 0) {
    return (
      <div>
        <p className="font-display text-2xl">No favourites yet</p>
        <p className="mt-2 max-w-[56ch] text-silver">
          {enabled
            ? "When a client hearts photos, their picks show up here with their email, ready to copy into Lightroom."
            : "Favourites are turned off for this gallery. Turn them on in Settings."}
        </p>
      </div>
    );
  }

  return (
    <ul className="border-t border-rule">
      {visitors.map((visitor) => {
        const picks = visitor.favoriteIds.map((id) => byId.get(id)).filter((p): p is AdminPhoto => Boolean(p));
        return (
          <li key={visitor.id} className="border-b border-rule py-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-display text-xl">{visitor.name || visitor.email}</p>
                <p className="text-sm text-silver">
                  {visitor.name ? `${visitor.email}, ` : ""}last visit {formatDate(visitor.lastSeenAt)}
                </p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span className="tabular-nums text-silver">
                  {picks.length} {picks.length === 1 ? "favourite" : "favourites"}
                </span>
                {picks.length > 0 ? (
                  <button
                    type="button"
                    className={ui.secondary}
                    onClick={async () => {
                      await navigator.clipboard.writeText(picks.map((p) => baseName(p.filename)).join(", "));
                      setCopied(visitor.id);
                      setTimeout(() => setCopied(null), 2000);
                    }}
                  >
                    {copied === visitor.id ? "Copied" : "Copy file names"}
                  </button>
                ) : null}
              </div>
            </div>
            {picks.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {picks.map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element -- signed R2 link
                  <img key={p.id} src={p.thumbUrl} alt={p.filename} title={p.filename} loading="lazy" className="h-20 w-auto bg-paper" />
                ))}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

type SettingsProps = {
  gallery: Gallery;
  photoCount: number;
  onSave: (patch: Record<string, unknown>, local: Partial<Gallery>) => Promise<boolean>;
  onPassword: (password: string | null) => Promise<void>;
  onDelete: () => Promise<void>;
};

function Settings({ gallery, photoCount, onSave, onPassword, onDelete }: SettingsProps) {
  const [title, setTitle] = useState(gallery.title);
  const [slug, setSlug] = useState(gallery.slug);
  const [date, setDate] = useState(gallery.eventDate ?? "");
  const [description, setDescription] = useState(gallery.description ?? "");
  const [allowDownloads, setAllowDownloads] = useState(gallery.allowDownloads);
  const [allowFavorites, setAllowFavorites] = useState(gallery.allowFavorites);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const slugOk = isSlug(slug);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!slugOk) return;
    setSaving(true);
    await onSave(
      {
        title: title.trim(),
        slug,
        event_date: date || null,
        description: description.trim() || null,
        allow_downloads: allowDownloads,
        allow_favorites: allowFavorites,
      },
      {
        title: title.trim(),
        slug,
        eventDate: date || null,
        description: description.trim() || null,
        allowDownloads,
        allowFavorites,
      },
    );
    setSaving(false);
  }

  return (
    <div className="grid max-w-2xl gap-14">
      <form onSubmit={save} className="space-y-6">
        <div>
          <label htmlFor="g-title" className={ui.label}>Gallery name</label>
          <input id="g-title" required value={title} onChange={(e) => setTitle(e.target.value)} className={ui.input} />
        </div>
        <div>
          <label htmlFor="g-slug" className={ui.label}>Link</label>
          <div className="mt-1.5 flex items-center border border-rule focus-within:border-ink">
            <span className="pl-3 text-silver">/g/</span>
            <input
              id="g-slug"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
              className="w-full px-1 py-2.5 outline-none"
            />
          </div>
          <p className={slugOk ? ui.hint : "mt-1.5 text-sm text-marker"}>
            {slugOk
              ? "Changing the link breaks the old one, so do it before you send it to your client."
              : "Use lowercase letters, numbers and single dashes."}
          </p>
        </div>
        <div>
          <label htmlFor="g-date" className={ui.label}>Shoot date</label>
          <input id="g-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={ui.input} />
        </div>
        <div>
          <label htmlFor="g-desc" className={ui.label}>Note to your client <span className="text-silver">(optional)</span></label>
          <textarea id="g-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={ui.input} />
          <p className={ui.hint}>Shown above the photos.</p>
        </div>
        <fieldset className="space-y-3">
          <legend className={ui.label}>What clients can do</legend>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" checked={allowDownloads} onChange={(e) => setAllowDownloads(e.target.checked)} className="accent-ink" />
            Download photos
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" checked={allowFavorites} onChange={(e) => setAllowFavorites(e.target.checked)} className="accent-ink" />
            Pick favourites (they enter their email the first time)
          </label>
        </fieldset>
        <button type="submit" disabled={saving || !slugOk} className={ui.primary}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </form>

      <section className="border-t border-rule pt-8">
        <h2 className="font-display text-2xl">Password</h2>
        <p className="mt-1 text-sm text-silver">
          {gallery.hasPassword
            ? "Clients need a password to open this gallery. Changing it means everyone has to enter the new one."
            : "Anyone with the link can open this gallery."}
        </p>
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!password) return;
            await onPassword(password);
            setPassword("");
          }}
        >
          <div className="min-w-56 flex-1">
            <label htmlFor="g-pass" className={ui.label}>{gallery.hasPassword ? "New password" : "Password"}</label>
            <input id="g-pass" type="text" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} className={ui.input} />
          </div>
          <button type="submit" disabled={!password} className={ui.secondary}>
            {gallery.hasPassword ? "Change password" : "Set password"}
          </button>
          {gallery.hasPassword ? (
            <button type="button" onClick={() => onPassword(null)} className={ui.quiet}>
              Remove password
            </button>
          ) : null}
        </form>
      </section>

      <section className="border-t border-rule pt-8">
        <h2 className="font-display text-2xl">Delete gallery</h2>
        <p className="mt-1 text-sm text-silver">
          Deletes the gallery, its {photoCount} {photoCount === 1 ? "photo" : "photos"} and all client favourites.
          Photos you added to your portfolio from this gallery are removed too.
        </p>
        <button
          type="button"
          disabled={deleting}
          onClick={async () => {
            if (!window.confirm(`Delete "${gallery.title}" and all its photos? This can't be undone.`)) return;
            setDeleting(true);
            await onDelete();
            setDeleting(false);
          }}
          className={`${ui.danger} mt-4`}
        >
          {deleting ? "Deleting…" : "Delete gallery"}
        </button>
      </section>
    </div>
  );
}
