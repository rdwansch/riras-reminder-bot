import { NextRequest, NextResponse } from "next/server";
import { sendMessage } from "@/lib/telegram";
import { handleCommand } from "@/lib/commands";

const OWNER = process.env.TELEGRAM_OWNER_CHAT_ID!;

export async function POST(req: NextRequest) {
  const body = await req.json();
  const message = body?.message;

  if (!message?.text) {
    return NextResponse.json({ ok: true });
  }

  const chatId = String(message.chat.id);

  if (chatId !== OWNER) {
    return NextResponse.json({ ok: true });
  }

  const reply = await handleCommand(message.text);
  await sendMessage(chatId, reply);

  return NextResponse.json({ ok: true });
}
