// Builds the static images used by transactional emails into public/email/.
// Email clients can't render SVG/CSS gradients reliably, so everything is baked into PNG/JPG
// and served from the live site (absolute URLs). Run: npm run generate:email-assets
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const OUT = "public/email";
await mkdir(OUT, { recursive: true });

// ── Banners: designer artwork (app/assets/email/*-source.jpg, 16:9), cropped to the email's
//    aspect and faded to black at the bottom so the title below reads as overlaid. ──
async function banner(src, out, { width, height, top }) {
  // `top`: fraction of the source height where the crop starts.
  const meta = await sharp(src).metadata();
  const cropH = Math.round((meta.width * height) / width);
  const cropTop = Math.min(meta.height - cropH, Math.round(meta.height * top));
  const fade = Buffer.from(
    `<svg width="${width}" height="${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0.55" stop-color="#000" stop-opacity="0"/>` +
      `<stop offset="0.85" stop-color="#000" stop-opacity="0.7"/>` +
      `<stop offset="1" stop-color="#000" stop-opacity="1"/>` +
      `</linearGradient></defs><rect width="${width}" height="${height}" fill="url(#g)"/></svg>`,
  );
  await sharp(src)
    .extract({ left: 0, top: cropTop, width: meta.width, height: cropH })
    .resize(width, height)
    .composite([{ input: fade, left: 0, top: 0 }])
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(`${OUT}/${out}`);
}
// Rendered at 2× of their display size (see shell.ts).
await banner("app/assets/email/welcome-banner-source.jpg", "welcome-banner.jpg", { width: 1076, height: 538, top: 0.05 });
await banner("app/assets/email/reset-banner-source.jpg", "reset-banner.jpg", { width: 1200, height: 498, top: 0.17 });

// ── Logo + store badges (2× of their display size) ──
await sharp("app/assets/logo.png").resize({ width: 160 }).png().toFile(`${OUT}/logo.png`);
await sharp("app/assets/google-play-badge-logo-svgrepo-com.png")
  .resize({ height: 92 }).png().toFile(`${OUT}/badge-google-play.png`);
await sharp("app/assets/download-on-the-app-store-apple-logo-svgrepo-com.png")
  .resize({ height: 92 }).png().toFile(`${OUT}/badge-app-store.png`);

// ── Social icons: white outlined circle with a white glyph, transparent background ──
const S = 96; // 2× of 48px
const ring = `<circle cx="48" cy="48" r="45" fill="none" stroke="#fff" stroke-width="3"/>`;
const glyphs = {
  facebook:
    `<rect x="31" y="31" width="34" height="34" rx="6" fill="#fff"/>` +
    `<text x="52" y="66" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="32" fill="#000" text-anchor="middle">f</text>`,
  youtube:
    `<rect x="27" y="33" width="42" height="30" rx="9" fill="#fff"/>` +
    `<path d="M43 40 L57 48 L43 56 Z" fill="#000"/>`,
  tiktok:
    `<g transform="translate(30 29) scale(1.5)"><path fill="#fff" d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></g>`,
  linkedin:
    `<rect x="30" y="30" width="36" height="36" rx="6" fill="#fff"/>` +
    `<text x="48" y="59" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="25" fill="#000" text-anchor="middle">in</text>`,
};
for (const [name, glyph] of Object.entries(glyphs)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 96 96">${ring}${glyph}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(`${OUT}/icon-${name}.png`);
}

console.log("Email assets written to", OUT);
