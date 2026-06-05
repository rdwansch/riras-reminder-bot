import { Reminder, getReminders, saveReminders, newId } from "./storage";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const SPECIAL_CHARS_RE = /[_*[\]()~`>#+\-=|{}.!]/;

export async function handleCommand(text: string): Promise<string> {
  const trimmed = text.trim();

  if (trimmed === "/start" || trimmed === "/help") {
    return helpText();
  }

  if (trimmed === "/list") {
    const reminders = await getReminders();
    if (reminders.length === 0) {
      return "No reminders yet.\nUse: /add HH:MM <message>";
    }
    return reminders
      .map((r) => `${r.id} | ${r.time} | ${r.message}`)
      .join("\n");
  }

  if (trimmed.startsWith("/add ")) {
    const rest = trimmed.slice(5).trim();
    const spaceIdx = rest.indexOf(" ");
    if (spaceIdx === -1) return "Usage: /add HH:MM <message>";
    const time = rest.slice(0, spaceIdx);
    const message = rest.slice(spaceIdx + 1).trim();
    if (!TIME_RE.test(time)) return "Invalid time format. Use HH:MM (24-hour). Example: 08:30";
    if (!message) return "Message cannot be empty.";
    const reminders = await getReminders();
    const r: Reminder = { id: newId(), time, message };
    reminders.push(r);
    await saveReminders(reminders);
    const warning = SPECIAL_CHARS_RE.test(message)
      ? "\n\nNote: Your message contains special characters. Make sure they are escaped with \\ for MarkdownV2 (e.g. \\. \\! \\-)."
      : "";
    return `Added reminder:\nID: ${r.id}\nTime: ${r.time}\nMessage: ${r.message}${warning}`;
  }

  if (trimmed.startsWith("/edit ")) {
    const parts = trimmed.slice(6).trim().split(" ");
    if (parts.length < 3) return "Usage: /edit <id> HH:MM <message>";
    const [id, time, ...msgParts] = parts;
    const message = msgParts.join(" ").trim();
    if (!TIME_RE.test(time)) return "Invalid time format. Use HH:MM (24-hour). Example: 08:30";
    if (!message) return "Message cannot be empty.";
    const reminders = await getReminders();
    const idx = reminders.findIndex((r) => r.id === id);
    if (idx === -1) return `Reminder not found: ${id}\nUse /list to see all IDs.`;
    reminders[idx] = { id, time, message };
    await saveReminders(reminders);
    const warning = SPECIAL_CHARS_RE.test(message)
      ? "\n\nNote: Your message contains special characters. Make sure they are escaped with \\ for MarkdownV2 (e.g. \\. \\! \\-)."
      : "";
    return `Updated reminder:\nID: ${id}\nTime: ${time}\nMessage: ${message}${warning}`;
  }

  if (trimmed.startsWith("/delete ")) {
    const id = trimmed.slice(8).trim();
    if (!id) return "Usage: /delete <id>";
    const reminders = await getReminders();
    const filtered = reminders.filter((r) => r.id !== id);
    if (filtered.length === reminders.length) {
      return `Reminder not found: ${id}\nUse /list to see all IDs.`;
    }
    await saveReminders(filtered);
    return `Deleted reminder: ${id}`;
  }

  return "Unknown command. Send /help to see available commands.";
}

function helpText(): string {
  return [
    "Reminder Bot",
    "",
    "Commands:",
    "/list — show all reminders",
    "/add HH:MM <message> — create a reminder",
    "/edit <id> HH:MM <message> — update a reminder",
    "/delete <id> — remove a reminder",
    "/help — show this message",
    "",
    "Messages support Telegram MarkdownV2 formatting:",
    "*bold* _italic_ `code` __underline__ ~strikethrough~",
    "",
    "Escape special characters with \\ in your message:",
    "Example: /add 08:00 *Morning checkin* \\- stay focused\\!",
  ].join("\n");
}
