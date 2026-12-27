import "server-only";
import { prisma } from "@/lib/prisma";
import { presignGetUrl } from "@/lib/server/s3";

/**
 * New-subscription alerts: an AdminNotification row (the bell in the admin top bar) plus a
 * Telegram message to the admin group.
 *
 * Telegram is optional — set both env vars to turn it on:
 *  - TELEGRAM_BOT_TOKEN: from @BotFather
 *  - TELEGRAM_CHAT_ID:   the admin group / channel id (add the bot to the group first)
 * SITE_URL (optional) is used for links in the Telegram message.
 */

const SITE_URL = (process.env.SITE_URL || "https://www.playbookofburma.com").replace(/\/$/, "");

export type SubmissionSource = "Website" | "Mobile app";

/** The app's native fetch sends a non-browser User-Agent (CFNetwork / okhttp). */
export function submissionSourceFromUserAgent(ua: string | null): SubmissionSource {
  return ua && /Mozilla\//.test(ua) ? "Website" : "Mobile app";
}

type SubmissionForNotice = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  plan: "SIX_MONTHS" | "TWELVE_MONTHS";
  paymentMethod: "KBZ_PAY" | "WAVE_MONEY";
  amountMmk: number;
  screenshotKey: string;
  note: string | null;
};

const PLAN_LABEL = { SIX_MONTHS: "6 Months", TWELVE_MONTHS: "12 Months" } as const;
const METHOD_LABEL = { KBZ_PAY: "KBZ Pay", WAVE_MONEY: "Wave Money" } as const;

export function submissionHref(submissionId: string): string {
  return `/admin/submissions?open=${encodeURIComponent(submissionId)}`;
}

/** Create the bell notification and send the Telegram alert. Never throws. */
export async function notifyNewSubmission(s: SubmissionForNotice, source: SubmissionSource) {
  const plan = PLAN_LABEL[s.plan];
  const amount = `${s.amountMmk.toLocaleString("en-US")} MMK`;
  const href = submissionHref(s.id);

  await Promise.all([
    prisma.adminNotification
      .create({
        data: {
          type: "NEW_SUBMISSION",
          title: `New subscription — ${s.fullName}`,
          body: `${plan} · ${amount} · ${METHOD_LABEL[s.paymentMethod]} · via ${source}`,
          href,
          submissionId: s.id,
        },
      })
      .catch((err) => console.error("notifyNewSubmission: create failed", err)),
    sendTelegramSubmission(s, source, href).catch((err) =>
      console.error("notifyNewSubmission: telegram failed", err),
    ),
  ]);
}

function escapeHtml(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function telegram(method: string, payload: Record<string, unknown>, token: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Telegram ${method} ${res.status}: ${detail.slice(0, 300)}`);
  }
}

async function sendTelegramSubmission(s: SubmissionForNotice, source: SubmissionSource, href: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  const lines = [
    "🔔 <b>New subscription</b>",
    "",
    `👤 <b>${escapeHtml(s.fullName)}</b>`,
    `✉️ ${escapeHtml(s.email)}`,
    `📞 ${escapeHtml(s.phone)}`,
    `📦 ${PLAN_LABEL[s.plan]} — ${s.amountMmk.toLocaleString("en-US")} MMK`,
    `💳 ${METHOD_LABEL[s.paymentMethod]}`,
    `📱 via ${source}`,
  ];
  if (s.note) lines.push(`📝 ${escapeHtml(s.note)}`);
  const text = lines.join("\n");
  const reply_markup = {
    inline_keyboard: [[{ text: "Review in Admin", url: `${SITE_URL}${href}` }]],
  };

  // Payment screenshot as a photo (Telegram fetches the presigned URL). HEIC and other formats
  // Telegram can't show fall back to a text-only message.
  try {
    const photo = await presignGetUrl(s.screenshotKey, 60 * 60);
    await telegram(
      "sendPhoto",
      { chat_id: chatId, photo, caption: text, parse_mode: "HTML", reply_markup },
      token,
    );
  } catch (err) {
    console.warn("sendTelegramSubmission: photo failed, sending text", err);
    await telegram(
      "sendMessage",
      { chat_id: chatId, text, parse_mode: "HTML", reply_markup, disable_web_page_preview: true },
      token,
    );
  }
}

/** Once a submission is approved / rejected its bell notification is no longer "new". */
export async function markSubmissionNoticesRead(submissionId: string) {
  await prisma.adminNotification
    .updateMany({ where: { submissionId, readAt: null }, data: { readAt: new Date() } })
    .catch((err) => console.error("markSubmissionNoticesRead failed", err));
}
