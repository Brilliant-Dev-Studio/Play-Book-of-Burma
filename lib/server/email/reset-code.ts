import { send } from "./client";
import { esc, highlight, noticeBox, paragraph, sectionHeading, whiteBox } from "./parts";
import { shell } from "./shell";
import type { BuiltEmail } from "./welcome";

/** Builds the password-reset email (used by send + the dev preview). */
export function resetCodeEmail(code: string, expiry: Date, assetBase?: string): BuiltEmail {
  const subject = "Your Playbook of Burma password reset code";
  const expiryStr = expiry.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Yangon",
  });

  const body = `
${paragraph("Hi there,", 10)}
${paragraph(
  `We received ${highlight("a request to reset the password")} for your Playbook of Burma account.
   Use the code below to continue, it expires at ${highlight(`${esc(expiryStr)} MMT`)}.`,
  18,
)}
${sectionHeading("Your Reset Code", "#ffffff")}
${whiteBox(esc(code), { size: 42, font: "sans" })}
${noticeBox("This code is valid for a single use only. Don&rsquo;t share it with anyone.")}`;

  const text = [
    "Hi there,",
    "",
    "We received a request to reset your Playbook of Burma password.",
    "",
    `Reset code: ${code}`,
    `Expires at: ${expiryStr} MMT`,
    "",
    "This code is valid for a single use only. Never share it with anyone.",
    "",
    "If you didn't request this, you can safely ignore this email.",
  ].join("\n");

  return {
    subject,
    html: shell(body, {
      title: "Community Support",
      banner: { file: "reset-banner.jpg", width: 600, height: 249, fullBleed: true },
      assetBase,
    }),
    text,
  };
}

export async function sendResetCodeEmail(to: string, code: string, expiry: Date): Promise<void> {
  const { subject, html, text } = resetCodeEmail(code, expiry);
  await send(to, subject, html, text);
}
