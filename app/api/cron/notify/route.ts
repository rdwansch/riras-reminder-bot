import { NextRequest, NextResponse } from "next/server";
import { getReminders } from "@/lib/storage";
import { sendRichMessage } from "@/lib/telegram";

const OWNER = process.env.TELEGRAM_OWNER_CHAT_ID!;
const CRON_SECRET = process.env.CRON_SECRET!;

export async function GET(req: NextRequest) {
  const secret = req.headers.get("x-cron-secret");
  if (secret !== CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const reminders = await getReminders();
  const due = reminders.filter((r) => r.time === now);

  for (const r of due) {
    await sendRichMessage(OWNER, `🔔 ${r.message}`);
  }

  return NextResponse.json({ ok: true, time: now, sent: due.length });
}
