import { AdminNav } from "@/components/admin/AdminNav";
import { r2Configured } from "@/lib/r2";

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100svh]">
      <AdminNav />
      {!r2Configured ? (
        <div className="border-b border-marker/30 bg-marker/5 px-5 py-3 text-sm sm:px-10">
          Photo storage isn&apos;t connected yet, so uploads are turned off. Add the four R2 settings
          (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET) in Vercel, then redeploy.
        </div>
      ) : null}
      <div className="px-5 py-8 sm:px-10 sm:py-12">{children}</div>
    </div>
  );
}
