import "server-only";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { UPLOAD_CACHE_CONTROL } from "@/lib/util";

// Trim pasted values, and accept the full endpoint URL where only the 32-character account ID belongs.
const rawAccountId = (process.env.R2_ACCOUNT_ID ?? "").trim();
const accountId = rawAccountId.match(/[0-9a-f]{32}/i)?.[0] ?? rawAccountId;
const accessKeyId = (process.env.R2_ACCESS_KEY_ID ?? "").trim();
const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY ?? "").trim();
const bucket = (process.env.R2_BUCKET ?? "").trim();

export const r2Configured = Boolean(accountId && accessKeyId && secretAccessKey && bucket);

let client: S3Client | null = null;

function r2() {
  if (!r2Configured) {
    throw new Error(
      "Photo storage isn't connected: set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET.",
    );
  }
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    // https://<account>.r2.cloudflarestorage.com/<bucket>/<key>: one subdomain level, which R2's
    // certificate always covers (bucket-as-subdomain addresses can fail the TLS check).
    forcePathStyle: true,
    // Newer AWS SDKs add checksum headers to every request; R2 presigned browser uploads break with them.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

// View links are signed against the start of a 6-hour window and stay valid for 12 hours,
// so the same photo keeps the same URL for hours and the browser cache actually works.
const WINDOW_MS = 6 * 60 * 60 * 1000;

export async function viewUrl(key: string) {
  if (!r2Configured) return "";
  const now = Date.now();
  const signingDate = new Date(now - (now % WINDOW_MS));
  return getSignedUrl(r2(), new GetObjectCommand({ Bucket: bucket, Key: key }), {
    expiresIn: 12 * 60 * 60,
    signingDate,
  });
}

/** Link that makes the browser save the file instead of opening it. */
export async function downloadUrl(key: string, filename: string) {
  return getSignedUrl(
    r2(),
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: contentDisposition(filename),
    }),
    { expiresIn: 60 * 60 },
  );
}

/** Short-lived link the browser fetches itself (used to build "Download all" zips). */
export async function fetchUrl(key: string) {
  return getSignedUrl(r2(), new GetObjectCommand({ Bucket: bucket, Key: key }), {
    expiresIn: 60 * 60,
  });
}

export async function uploadUrl(key: string, contentType: string) {
  return getSignedUrl(
    r2(),
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
      CacheControl: UPLOAD_CACHE_CONTROL,
    }),
    { expiresIn: 15 * 60 },
  );
}

export async function deleteKeys(keys: string[]) {
  const unique = [...new Set(keys.filter(Boolean))];
  for (let i = 0; i < unique.length; i += 1000) {
    const chunk = unique.slice(i, i + 1000);
    try {
      await r2().send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true },
        }),
      );
    } catch {
      // Fall back to one-by-one deletes if the batch call is rejected.
      for (let j = 0; j < chunk.length; j += 20) {
        await Promise.all(
          chunk
            .slice(j, j + 20)
            .map((Key) => r2().send(new DeleteObjectCommand({ Bucket: bucket, Key }))),
        );
      }
    }
  }
}

export async function deletePrefix(prefix: string) {
  let token: string | undefined;
  do {
    const page = await r2().send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }),
    );
    await deleteKeys((page.Contents ?? []).map((o) => o.Key ?? ""));
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
}

/**
 * Writes and deletes a tiny file from the server, where CORS doesn't apply, to pin down which
 * storage setting is wrong when browser uploads fail.
 */
export async function checkStorage(): Promise<{ ok: true } | { ok: false; problem: string }> {
  if (!r2Configured) return { ok: false, problem: "The R2 settings are missing in Vercel." };
  if (!/^[0-9a-f]{32}$/i.test(accountId)) {
    return {
      ok: false,
      problem: `R2_ACCOUNT_ID in Vercel should be the 32-character account ID (numbers and letters a–f). The current value is ${accountId.length} characters long.`,
    };
  }
  const Key = `_storage-check/${crypto.randomUUID()}.txt`;
  try {
    await r2().send(new PutObjectCommand({ Bucket: bucket, Key, Body: "ok", ContentType: "text/plain" }));
    await r2().send(new DeleteObjectCommand({ Bucket: bucket, Key })).catch(() => undefined);
    return { ok: true };
  } catch (error) {
    const e = error as {
      name?: string;
      code?: string;
      message?: string;
      cause?: { code?: string; message?: string };
      $metadata?: { httpStatusCode?: number };
    };
    console.error("R2 storage check failed", error);
    const name = e.name ?? "";
    const codes = [e.code, e.cause?.code].filter(Boolean).join(" ");
    const text = `${e.message ?? ""} ${e.cause?.message ?? ""}`;

    if (/ENOTFOUND|EAI_AGAIN/.test(codes) || /getaddrinfo|ENOTFOUND/i.test(text)) {
      return { ok: false, problem: "R2_ACCOUNT_ID in Vercel doesn't match a Cloudflare account. Copy the Account ID from the R2 overview page again." };
    }
    if (name === "NoSuchBucket") {
      return { ok: false, problem: `There's no bucket named "${bucket}" in that Cloudflare account. Make R2_BUCKET in Vercel match the bucket name exactly.` };
    }
    if (name === "InvalidAccessKeyId") {
      return { ok: false, problem: "R2_ACCESS_KEY_ID in Vercel isn't recognised. Copy the Access Key ID from your R2 API token again." };
    }
    if (name === "SignatureDoesNotMatch") {
      return { ok: false, problem: "R2_SECRET_ACCESS_KEY in Vercel doesn't match the access key. Cloudflare only shows the secret once, so create a new R2 API token and update both keys." };
    }
    if (name === "AccessDenied" || name === "Unauthorized" || name === "Forbidden") {
      return { ok: false, problem: "The R2 API token can't write to this bucket. Give it Object Read & Write access to the bucket." };
    }
    const detail = [
      name,
      codes,
      e.$metadata?.httpStatusCode ? `HTTP ${e.$metadata.httpStatusCode}` : "",
      text.trim().slice(0, 200),
    ]
      .filter(Boolean)
      .join(" | ");
    return { ok: false, problem: `Storage rejected a test upload: ${detail || "unknown error"}` };
  }
}

function contentDisposition(filename: string) {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
