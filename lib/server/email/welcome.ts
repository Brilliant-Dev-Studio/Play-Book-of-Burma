import { send, SITE } from "./client";
import { button, esc, link, paragraph, sectionHeading, steps, whiteBox } from "./parts";
import { shell } from "./shell";

export type BuiltEmail = { subject: string; html: string; text: string };

/** Builds the welcome email (used by send + the dev preview). */
export function welcomeEmail(
  tempPassword: string,
  displayName?: string | null,
  assetBase?: string,
): BuiltEmail {
  const name = displayName?.trim() || "there";
  const loginUrl = `${SITE}/login`;
  const subject = `Welcome to Playbook of Burma, ${name}!`;

  const body = `
${paragraph(`Hi ${esc(name)},`, 10)}
${paragraph(
  "Congratulations on taking the courage to do something great and trying to be different from the crowd.",
  22,
)}
${sectionHeading("Your Login Password")}
${whiteBox(esc(tempPassword))}
${steps([
  `Click ${link("the link", loginUrl)} to log in with your email and password`,
  "Create your own password after you logged in",
  "You can now learn directly from Founders &amp; CEO in Myanmar",
])}
${button("Log In", loginUrl)}`;

  const text = [
    `Hi ${name},`,
    "",
    "Congratulations on taking the courage to do something great and trying to be different from the crowd.",
    "",
    `Your login password: ${tempPassword}`,
    "",
    `1. Log in with your email and password: ${loginUrl}`,
    "2. Create your own password after you logged in",
    "3. You can now learn directly from Founders & CEO in Myanmar",
    "",
    `© ${new Date().getFullYear()} Playbook of Burma`,
  ].join("\n");

  return { subject, html: shell(body, { title: "Welcome to Playbook of Burma", assetBase }), text };
}

export async function sendWelcomeEmail(
  to: string,
  tempPassword: string,
  displayName?: string | null,
): Promise<void> {
  const { subject, html, text } = welcomeEmail(tempPassword, displayName);
  await send(to, subject, html, text);
}
