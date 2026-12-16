// Shared building blocks for the dark email design (inline styles only — email clients
// ignore most <style> rules, and tables are the only layout Outlook respects).

/**
 * Body copy: Calibri (Windows/Outlook), else Carlito — a free Calibri look-alike loaded from
 * Google Fonts in the shell (Apple Mail/iOS honour it; Gmail falls back to Arial).
 */
export const SANS = "Calibri,Carlito,'Segoe UI',Arial,Helvetica,sans-serif";
/** Display headings + the password/code box (bold italic serif). */
export const SERIF = "'Times New Roman',Times,Georgia,serif";

export const CORAL = "#ec7147";

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function paragraph(html: string, padBottom = 14): string {
  return `
<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%">
  <tr>
    <td style="padding:0 0 ${padBottom}px;font-family:${SANS};font-size:17px;font-weight:400;line-height:1.4;color:#ffffff;">
      ${html}
    </td>
  </tr>
</table>`;
}

/** Section heading, e.g. "Your Login Password" (orange) or "Your Reset Code" (white). */
export function sectionHeading(text: string, color: string = CORAL): string {
  return `
<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%">
  <tr>
    <td style="padding:8px 0 12px;font-family:${SANS};font-size:27px;font-weight:700;line-height:1.25;color:${color};">
      ${text}
    </td>
  </tr>
</table>`;
}

/** Orange bold inline highlight inside body copy. */
export function highlight(html: string): string {
  return `<strong style="color:${CORAL};font-weight:700;">${html}</strong>`;
}

/** White box with large bold-italic text (password, reset code, playbook title). */
export function whiteBox(
  html: string,
  opts: { spaced?: boolean; size?: number; font?: "serif" | "sans" } = {},
): string {
  const { spaced = true, size = 28, font = "serif" } = opts;
  const family = font === "sans" ? SANS : SERIF;
  // Short numeric codes (reset code) must stay on one line; the `.code` class shrinks them on
  // phones. Longer values (temp passwords, titles) may still wrap.
  const isCode = spaced && font === "sans";
  return `
<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="margin:0 0 22px;">
  <tr>
    <td align="center" bgcolor="#ffffff" class="${isCode ? "code" : ""}"
        style="background-color:#ffffff;padding:20px 16px;font-family:${family};font-size:${size}px;
               font-weight:700;font-style:italic;line-height:1.25;color:#000000;text-align:center;
               letter-spacing:${spaced ? (font === "sans" ? "0.55em" : "0.4em") : "0"};
               ${isCode ? "white-space:nowrap;" : "word-break:break-all;"}">
      ${html}
    </td>
  </tr>
</table>`;
}

/** Small white notice strip with dark centered text (e.g. "single use only"). */
export function noticeBox(html: string): string {
  return `
<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="margin:0 0 6px;">
  <tr>
    <td align="center" bgcolor="#ffffff"
        style="background-color:#ffffff;padding:13px 16px;font-family:${SANS};font-size:14px;
               line-height:1.45;color:#111111;text-align:center;">
      ${html}
    </td>
  </tr>
</table>`;
}

/** Numbered steps (table rows instead of <ol> so numbers align the same in every client). */
export function steps(items: string[]): string {
  const rows = items
    .map(
      (item, i) => `
  <tr>
    <td valign="top" style="width:34px;padding:0 0 10px;font-family:${SANS};font-size:17px;font-weight:400;line-height:1.45;color:#ffffff;">${i + 1}.</td>
    <td valign="top" style="padding:0 0 10px;font-family:${SANS};font-size:17px;font-weight:400;line-height:1.45;color:#ffffff;">${item}</td>
  </tr>`,
    )
    .join("");
  return `
<table border="0" cellpadding="0" cellspacing="0" role="presentation" width="100%" style="margin:0 0 12px;">${rows}
</table>`;
}

/** Centered orange button. The bgcolor cell keeps the colour in Outlook. */
export function button(label: string, href: string): string {
  return `
<table border="0" cellpadding="0" cellspacing="0" role="presentation" align="center" style="margin:8px auto 4px;">
  <tr>
    <td align="center" bgcolor="${CORAL}" style="background-color:${CORAL};border-radius:6px;">
      <a href="${href}" target="_blank"
         style="display:inline-block;padding:13px 52px;font-family:${SANS};font-size:18px;font-weight:700;
                line-height:1.2;color:#ffffff;text-decoration:none;border-radius:6px;">
        ${label}
      </a>
    </td>
  </tr>
</table>`;
}

export function link(label: string, href: string): string {
  return `<a href="${href}" target="_blank" style="color:${CORAL};font-weight:400;text-decoration:underline;">${label}</a>`;
}
