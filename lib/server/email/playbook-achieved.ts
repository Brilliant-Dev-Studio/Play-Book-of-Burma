import { send, SITE } from "./client";
import { button, esc, paragraph, sectionHeading, whiteBox } from "./parts";
import { shell } from "./shell";
import type { BuiltEmail } from "./welcome";

/** Builds the "playbook completed" email (used by send + the dev preview). */
export function playbookAchievedEmail(
  playbookTitle: string,
  displayName?: string | null,
  assetBase?: string,
): BuiltEmail {
  const name = displayName?.trim() || "there";
  const subject = `You've completed "${playbookTitle}" 🎉`;

  const body = `
${paragraph(`Hi ${esc(name)},`, 10)}
${paragraph(
  `<strong>Congratulations!</strong> You've just finished a full playbook — that's a real
   achievement. There are more playbooks waiting for you, with insights from Myanmar's best
   founders and entrepreneurs.`,
  22,
)}
${sectionHeading("Completed Playbook")}
${whiteBox(esc(playbookTitle), { spaced: false, size: 24 })}
${button("Explore More Playbooks", `${SITE}/user-portal`)}`;

  const text = [
    `Hi ${name},`,
    "",
    `Congratulations! You've completed: ${playbookTitle}`,
    "",
    "That's a real achievement. There are more playbooks waiting for you.",
    "",
    `Explore more: ${SITE}/user-portal`,
    "",
    `© ${new Date().getFullYear()} Playbook of Burma`,
  ].join("\n");

  return { subject, html: shell(body, { title: "Congratulations!", assetBase }), text };
}

export async function sendPlaybookAchievedEmail(
  to: string,
  playbookTitle: string,
  displayName?: string | null,
): Promise<void> {
  const { subject, html, text } = playbookAchievedEmail(playbookTitle, displayName);
  await send(to, subject, html, text);
}
