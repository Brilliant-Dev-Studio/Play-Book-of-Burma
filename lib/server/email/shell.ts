import { SITE } from "./client";
import { CORAL, SANS, SERIF, esc } from "./parts";

const APP_STORE_URL = "https://apps.apple.com/sg/app/playbookofburma/id6802000866";
const GOOGLE_PLAY_URL =
  "https://play.google.com/store/apps/details?id=com.playbookofburma.app&hl=en";

const SOCIALS = [
  { key: "facebook", label: "Facebook", href: "https://www.facebook.com/share/1AHGdAwW37/" },
  { key: "youtube", label: "YouTube", href: "https://www.youtube.com/@storyofburmapodcast" },
  { key: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@storyofburmapodcast" },
  { key: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/company/playbook-of-burma/posts" },
];

export type ShellOptions = {
  /** Bold-italic serif heading under the banner, e.g. "Welcome to Playbook of Burma". */
  title: string;
  /**
   * Banner image in public/email (fades to black at the bottom). Default: the founders banner,
   * inset with side margins. `fullBleed` banners span the card edge to edge (reset email).
   */
  banner?: { file: string; width: number; height: number; fullBleed?: boolean };
  /**
   * Where public/email/* images are served from. Defaults to the live site; the dev preview
   * passes its own origin so images that aren't deployed yet still show.
   */
  assetBase?: string;
};

/**
 * Dark email layout: logo, banner, title, body, then "Download Now" with store badges,
 * social icons and the footer line. Images are built by `npm run generate:email-assets`.
 */
export function shell(
  body: string,
  {
    title,
    banner = { file: "welcome-banner.jpg", width: 538, height: 269 },
    assetBase = SITE,
  }: ShellOptions,
): string {
  const img = (file: string) => `${assetBase}/email/${file}`;
  const yr = new Date().getFullYear();
  const socials = SOCIALS.map(
    (s) => `
              <td style="padding:0 12px;">
                <a href="${s.href}" target="_blank" style="text-decoration:none;">
                  <img src="${img(`icon-${s.key}.png`)}" width="44" height="44" alt="${s.label}"
                       style="display:block;width:44px;height:44px;border:0;outline:0;"/>
                </a>
              </td>`,
  ).join("");

  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="UTF-8"/>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no"/>
<meta name="x-apple-disable-message-reformatting"/>
<meta name="color-scheme" content="light only"/>
<meta name="supported-color-schemes" content="light"/>
<link href="https://fonts.googleapis.com/css2?family=Carlito:ital,wght@0,400;0,700;1,700&display=swap" rel="stylesheet"/>
<title>Playbook of Burma</title>
<style>
html,body{margin:0!important;padding:0!important;width:100%!important;-webkit-font-smoothing:antialiased;}
table,td{mso-table-lspace:0;mso-table-rspace:0;border-collapse:collapse;}
img{border:0;outline:0;line-height:100%;text-decoration:none;-ms-interpolation-mode:bicubic;}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}
@media (max-width:620px){
  .outer{padding:16px 0!important;}
  .card{width:100%!important;}
  .code{font-size:34px!important;letter-spacing:0.3em!important;padding:18px 8px!important;}
  .px{padding-left:22px!important;padding-right:22px!important;}
  .banner{width:100%!important;height:auto!important;}
  .title{font-size:26px!important;}
  .badge td{display:block!important;padding:0 0 10px!important;}
}
</style>
<!--[if gte mso 9]><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
</head>
<body style="margin:0;padding:0;background-color:#f4f4f4;" bgcolor="#f4f4f4">
<table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#f4f4f4" style="background-color:#f4f4f4;">
<tr><td class="outer" align="center" style="padding:24px 10px;">

<table class="card" width="600" border="0" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#000000"
       style="width:600px;max-width:600px;background-color:#000000;">

  <!-- Logo -->
  <tr>
    <td align="center" style="padding:26px 0 18px;">
      <img src="${img("logo.png")}" width="72" alt="Playbook of Burma"
           style="display:block;width:72px;height:auto;border:0;outline:0;"/>
    </td>
  </tr>

  <!-- Banner (fades to black at the bottom, baked into the image) -->
  <tr>
    <td align="center" class="${banner.fullBleed ? "" : "px"}" style="padding:0 ${banner.fullBleed ? 0 : 30}px;">
      <img class="banner" src="${img(banner.file)}" width="${banner.width}" height="${banner.height}" alt=""
           style="display:block;width:${banner.width}px;height:${banner.height}px;max-width:100%;border:0;outline:0;"/>
    </td>
  </tr>

  <!-- Title + rule -->
  <tr>
    <td class="px" style="padding:4px 36px 0;">
      <div class="title" style="font-family:${SERIF};font-size:30px;font-weight:700;font-style:italic;
                                line-height:1.2;color:#ffffff;padding:0 0 12px;">
        ${esc(title)}
      </div>
      <div style="border-top:1px solid #d9d9d9;font-size:0;line-height:0;">&nbsp;</div>
    </td>
  </tr>

  <!-- Body -->
  <tr>
    <td class="px" style="padding:26px 40px 22px;">
      ${body}
    </td>
  </tr>

  <!-- Download Now -->
  <tr>
    <td class="px" style="padding:0 36px;">
      <div style="border-top:1px solid #d9d9d9;font-size:0;line-height:0;">&nbsp;</div>
    </td>
  </tr>
  <tr>
    <td align="center" style="padding:22px 20px 14px;font-family:${SANS};font-size:28px;font-weight:700;color:#ffffff;">
      Download Now
    </td>
  </tr>
  <tr>
    <td align="center" style="padding:0 20px 20px;">
      <table class="badge" border="0" cellpadding="0" cellspacing="0" role="presentation" align="center">
        <tr>
          <td style="padding:0 6px;">
            <a href="${GOOGLE_PLAY_URL}" target="_blank">
              <img src="${img("badge-google-play.png")}" height="46" alt="Get it on Google Play"
                   style="display:block;height:46px;width:auto;border:0;outline:0;"/>
            </a>
          </td>
          <td style="padding:0 6px;">
            <a href="${APP_STORE_URL}" target="_blank">
              <img src="${img("badge-app-store.png")}" height="46" alt="Download on the App Store"
                   style="display:block;height:46px;width:auto;border:0;outline:0;"/>
            </a>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <!-- Socials -->
  <tr>
    <td align="center" style="padding:0 20px 18px;">
      <table border="0" cellpadding="0" cellspacing="0" role="presentation" align="center">
        <tr>${socials}
        </tr>
      </table>
    </td>
  </tr>

  <!-- Footer -->
  <tr>
    <td align="center" style="padding:0 20px 26px;font-family:${SANS};font-size:15px;font-weight:400;line-height:1.4;color:#ffffff;">
      &copy;${yr} Playbook of Burma<br/>
      24/7 Access to Playbook behind Founders &amp; CEO in Myanmar<br/>
      <a href="${SITE}" target="_blank" style="color:${CORAL};text-decoration:none;">Visit playbookofburma.com</a>
    </td>
  </tr>

</table>

</td></tr>
</table>
</body>
</html>`;
}
