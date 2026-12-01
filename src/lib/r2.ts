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

const accountId = process.env.R2_ACCOUNT_ID ?? "";
const accessKeyId = process.env.R2_ACCESS_KEY_ID ?? "";
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY ?? "";
const bucket = process.env.R2_BUCKET ?? "";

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

function contentDisposition(filename: string) {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
