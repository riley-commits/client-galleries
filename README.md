# Client Galleries

A PixieSet-style site for a photography business: private client galleries plus a public portfolio homepage.

**Clients get**
- A private gallery link, optionally password protected, with a full-screen cover photo.
- Justified photo rows that keep your shooting order, and a full-screen viewer (arrow keys and swipe).
- Favourites: clients enter their email the first time, and their picks are marked with a red frame.
- Downloads of single photos, or the whole gallery as a zip.

**You get**
- A sign-in-protected admin area at `/admin`.
- Galleries that start as drafts and are published when ready, each with its own link, date, note, password and download/favourite switches.
- Drag-and-drop uploads. Photos are resized in your browser to a 2048px viewing copy and a thumbnail. Keeping full-resolution originals is optional.
- Each client's favourites, with "Copy file names" for Lightroom.
- Cover photo, delete, and a star to add any photo to your portfolio.
- Studio settings: name, tagline, about, contact email and Instagram.
- A storage meter against R2's 10 GB free tier.

## Stack

| Part | Service | Free tier used |
| --- | --- | --- |
| App | Next.js 16 on Vercel | Hobby |
| Database and sign-in | Supabase (project `client-galleries`, Canada Central) | Free |
| Photo files | Cloudflare R2 | 10 GB storage, free egress |

Photos never pass through Vercel. The browser uploads straight to R2 with short-lived signed links, and clients view photos through signed links as well, so the bucket stays private.

## Setup

The Supabase project already exists and has the schema applied (`supabase/schema.sql` is a copy). Three steps remain.

### 1. Cloudflare R2

1. In the Cloudflare dashboard, open **R2 Object Storage** and create a bucket named `client-galleries`. The first time, Cloudflare asks for a card to verify you; the free tier doesn't charge it.
2. Open the bucket's **Settings**, then **CORS Policy**, then **Add CORS policy**. Paste this, with your Vercel address in place of the placeholder:

   ```json
   [
     {
       "AllowedOrigins": ["https://YOUR-APP.vercel.app", "http://localhost:3000"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["content-type", "cache-control"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

3. Back on the R2 overview page, choose **Manage API tokens**, then **Create API token**. Pick **Object Read & Write**, limited to the `client-galleries` bucket. Copy the **Access Key ID**, **Secret Access Key** and your **Account ID**.

### 2. Vercel

1. In Vercel, choose **Add New**, then **Project**, and import this GitHub repo. The defaults are fine.
2. Under **Environment Variables**, add the following:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://dyjstiskubifhwkaoepx.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_lTmSIQXA386hi6By5sWfjg_p9xHDqCq` |
   | `R2_ACCOUNT_ID` | Your Cloudflare account ID |
   | `R2_ACCESS_KEY_ID` | From the R2 token |
   | `R2_SECRET_ACCESS_KEY` | From the R2 token |
   | `R2_BUCKET` | `client-galleries` |

3. Deploy. `vercel.json` adds a daily job that pings the database. Free Supabase projects pause after a week without activity, and the ping stops that from taking client galleries offline.
4. Put the final `https://….vercel.app` address into the R2 CORS policy from step 1.

### 3. Supabase sign-in links

In Supabase, open **Authentication**, then **URL Configuration**. Set **Site URL** to your Vercel address and add `https://YOUR-APP.vercel.app/auth/callback` under **Redirect URLs**. Without this, the confirmation email links to `localhost`.

### 4. Create your account

Open `https://YOUR-APP.vercel.app/admin/setup`, enter your studio name, email and password, then click the link in the confirmation email. The first account becomes the owner and sign-ups close after that, so do this right after deploying.

## Local development

```bash
cp .env.example .env.local   # add your R2 values
npm install
npm run dev                  # http://localhost:3000
```

## How access works

- Tables are locked with row level security. Only the signed-in owner can read or change galleries, photos, settings and favourites.
- Clients never touch tables. The site calls a small set of database functions (`gallery_meta`, `gallery_unlock`, `gallery_content` and the rest). These only return published galleries, and only after the right password.
- A correct password sets a cookie holding the gallery's access key. Changing or removing the password rotates that key, so old links stop working until clients enter the new one.
- A database trigger lets only the first account sign up.

## Known limits

- Uploads accept JPEG, PNG and WebP. RAW and HEIC files need exporting first.
- There's no limit on password attempts yet, so use passwords that aren't easy to guess.
- Photos are ordered by file name. Drag-to-reorder isn't built yet.
- On Safari and Firefox, "Download all" builds the zip in memory. Very large galleries are better downloaded in Chrome or Edge, which save it straight to disk.
- Vercel's Hobby plan is for non-commercial use only. A business site needs Vercel Pro, or a host whose free plan allows commercial use.
