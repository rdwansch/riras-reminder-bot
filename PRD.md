# PRD: Personal Telegram Notification Bot

**Owner:** Ridhwan
**Status:** Draft v2
**Last Updated:** June 06, 2026

---

## 1. Overview

A minimal personal reminder system that sends scheduled messages to the user via a Telegram bot. The user manages reminders (text + schedule) through bot commands. Messages support Telegram MarkdownV2 rich text formatting. Built with Next.js 15 (App Router) on Vercel. Scheduling is handled by **cron-job.org** (free, external) which pings the notify endpoint every minute.

**Not a multi-user product.** Single user (the owner) only.

---

## 2. Goals

- Receive scheduled reminder messages on Telegram automatically, with rich text formatting support.
- Manage reminders (list, add, edit, delete) directly through bot commands — no separate UI.
- Stay at $0 cost permanently: Vercel Hobby + Upstash Redis free tier + cron-job.org free tier.
- Build it fast (target: working in 1 day).

---

## 3. Non-Goals

- No web dashboard.
- No multi-user support, authentication, or accounts.
- No analytics, logs UI, or admin panel.
- No timezone handling beyond a single hardcoded timezone (Asia/Jakarta).
- No recurring complex schedules (no "every 3rd Tuesday" logic). Only daily-at-time schedules.
- No inline keyboard buttons or Telegram interactive components.

---

## 4. User Stories

1. As the user, I want to receive a Telegram message at scheduled times so I'm reminded to do tasks.
2. As the user, I want messages to support bold, italic, code, and other Telegram rich text so I can format reminders clearly.
3. As the user, I want to send `/list` to the bot to see all my current reminders.
4. As the user, I want to send `/add <time> <message>` to the bot to create a new reminder.
5. As the user, I want to send `/edit <id> <time> <message>` to update an existing reminder.
6. As the user, I want to send `/delete <id>` to remove a reminder.

---

## 5. Functional Requirements

### 5.1 Reminder Data Model

Each reminder has:
- `id`: string (unique short random, e.g. `a3f9x2`)
- `time`: string in `HH:MM` format, 24-hour (e.g. `08:00`, `21:30`)
- `message`: string — stores raw MarkdownV2 text as written by the user

Reminders run **daily** at the specified time. No date logic, no day-of-week filtering.

### 5.2 Telegram MarkdownV2 Rich Text

Telegram supports **MarkdownV2** parse mode. The message stored in each reminder is treated as raw MarkdownV2 and sent as-is to Telegram.

**MarkdownV2 formatting the user can use in messages:**

| Format | Syntax | Example |
|---|---|---|
| Bold | `*text*` | `*Check portfolio*` |
| Italic | `_text_` | `_gentle reminder_` |
| Underline | `__text__` | `__important__` |
| Strikethrough | `~text~` | `~skip this~` |
| Inline code | `` `text` `` | `` `npm run dev` `` |
| Code block | ` ```text``` ` | multiline code |
| Spoiler | `\|\|text\|\|` | hidden text |
| Link | `[text](url)` | `[Google](https://google.com)` |

**Escaping rule (important):** In MarkdownV2, the following characters must be escaped with `\` when used as literal text (not as formatting): `. , ! ? ( ) [ ] { } # + - = | > ~`

The bot does **not** auto-escape user input. The user is responsible for escaping special characters in their message. The bot reply for `/add` and `/edit` should include a one-line reminder about escaping if the message contains unescaped special characters — detected by a simple check.

**The notify endpoint sends all reminder messages with `parse_mode: "MarkdownV2"`.**
**Bot command replies (e.g. `/list` output, confirmations) use plain text — no parse mode — to avoid formatting conflicts.**

### 5.3 Bot Commands

The bot accepts the following commands from the **owner's Telegram chat ID only**. Messages from any other chat ID are silently ignored.

| Command | Behavior |
|---|---|
| `/start` | Replies with a welcome message and lists available commands. Plain text. |
| `/list` | Replies with all reminders, one per line: `ID \| TIME \| MESSAGE`. Plain text. |
| `/add HH:MM <message>` | Creates a new reminder. Validates time format. Replies with new ID. Plain text confirmation. |
| `/edit <id> HH:MM <message>` | Updates an existing reminder. Replies with confirmation or "not found". Plain text. |
| `/delete <id>` | Deletes a reminder. Replies with confirmation or "not found". Plain text. |
| `/help` | Same output as `/start`. Plain text. |

### 5.4 Scheduled Notification Behavior

- **cron-job.org** sends a GET request to `/api/cron/notify` every minute (configured in cron-job.org dashboard).
- The endpoint verifies the request using a `CRON_SECRET` header.
- It loads all reminders, compares current time (in `Asia/Jakarta`) to each reminder's `time`.
- If a reminder's `time` matches the current `HH:MM`, it sends the reminder's `message` to the owner's chat ID using `parse_mode: "MarkdownV2"`.

### 5.5 Storage

Use **Upstash Redis** free tier. Single key `reminders` stores a JSON array of reminder objects.

Upstash free tier limits (as of 2026): 10,000 commands/day, 256MB storage. This bot uses ~3 commands per cron tick (get) + a few writes per day from commands. Well within limits permanently.

---

## 6. Technical Architecture

### 6.1 Stack

- **Framework:** Next.js 15 (App Router, latest stable)
- **Hosting:** Vercel (Hobby plan, free)
- **Database:** Upstash Redis (free tier, permanent)
- **Scheduling:** cron-job.org (free, permanent) — pings `/api/cron/notify` every minute
- **Telegram API:** Direct HTTP calls using `fetch` (no SDK — keeps it lean)

### 6.2 Endpoints

```
POST /api/telegram/webhook    → Receives Telegram messages (bot commands)
GET  /api/cron/notify         → Triggered by cron-job.org every minute
```

### 6.3 Environment Variables

```
TELEGRAM_BOT_TOKEN=<from @BotFather>
TELEGRAM_OWNER_CHAT_ID=<your personal chat ID>
CRON_SECRET=<random string, must match what cron-job.org sends>
UPSTASH_REDIS_REST_URL=<from Upstash dashboard>
UPSTASH_REDIS_REST_TOKEN=<from Upstash dashboard>
```

### 6.4 Project Structure

```
/app
  /api
    /telegram
      /webhook
        route.ts          # Handles incoming bot commands
    /cron
      /notify
        route.ts          # Sends scheduled notifications
/lib
  telegram.ts             # sendMessage() helper
  storage.ts              # getReminders(), saveReminders(), newId()
  commands.ts             # handleCommand() — parses and executes bot commands
package.json
.env.local                # Local env vars (gitignored)
```

No `vercel.json` cron config needed — cron-job.org handles scheduling externally.

---

## 7. Step-by-Step Build Instructions

### Step 1: Create the Telegram Bot

1. Open Telegram, search for **@BotFather**.
2. Send `/newbot`, follow prompts to name your bot.
3. Save the **bot token** BotFather gives you (format: `123456:ABC-DEF...`).
4. Send any message to your new bot.
5. Visit `https://api.telegram.org/bot<TOKEN>/getUpdates` in your browser.
6. Find `result[0].message.chat.id` in the JSON response. Save it — this is your `TELEGRAM_OWNER_CHAT_ID`.

### Step 2: Set Up Upstash Redis

1. Go to https://upstash.com → sign up (free, no credit card).
2. Create a new Redis database. Pick region: **Singapore** (closest to Jakarta, closest to Vercel Singapore region).
3. From the database dashboard, copy:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

### Step 3: Create Next.js 15 Project

```bash
npx create-next-app@latest telegram-reminder-bot
cd telegram-reminder-bot
npm install @upstash/redis
```

When prompted by create-next-app, choose:
- TypeScript: **Yes**
- App Router: **Yes**
- Tailwind CSS: **No** (not needed)
- `src/` directory: **No**
- Import alias: **Yes** (`@/*`)

### Step 4: Add Environment Variables

Create `.env.local` in the project root:

```
TELEGRAM_BOT_TOKEN=your_token_here
TELEGRAM_OWNER_CHAT_ID=your_chat_id_here
CRON_SECRET=pick_any_random_string_here
UPSTASH_REDIS_REST_URL=https://...upstash.io
UPSTASH_REDIS_REST_TOKEN=your_token_here
```

### Step 5: Create `lib/telegram.ts`

This file contains the helper to send messages to Telegram.

- `sendMessage` sends a plain text message (used for bot command replies).
- `sendRichMessage` sends a MarkdownV2-formatted message (used for scheduled notifications).

```typescript
const TOKEN = process.env.TELEGRAM_BOT_TOKEN!;
const API = `https://api.telegram.org/bot${TOKEN}`;

export async function sendMessage(chatId: string | number, text: string) {
  await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
}

export async function sendRichMessage(chatId: string | number, text: string) {
  await fetch(`${API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "MarkdownV2",
    }),
  });
}
```

### Step 6: Create `lib/storage.ts`

Handles reading and writing reminders to Upstash Redis.

```typescript
import { Redis } from "@upstash/redis";

const redis = Redis.fromEnv();
const KEY = "reminders";

export type Reminder = {
  id: string;
  time: string;     // "HH:MM" 24-hour format
  message: string;  // Raw MarkdownV2 text
};

export async function getReminders(): Promise<Reminder[]> {
  const data = await redis.get<Reminder[]>(KEY);
  return data ?? [];
}

export async function saveReminders(reminders: Reminder[]): Promise<void> {
  await redis.set(KEY, reminders);
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 8);
}
```

### Step 7: Create `lib/commands.ts`

Parses bot commands and returns plain text reply strings.

```typescript
import { Reminder, getReminders, saveReminders, newId } from "./storage";

// Validates HH:MM 24-hour format
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// MarkdownV2 special characters that need escaping in plain text contexts
const SPECIAL_CHARS_RE = /[_*[\]()~`>#+\-=|{}.!]/;

export async function handleCommand(text: string): Promise<string> {
  const trimmed = text.trim();

  // /start or /help
  if (trimmed === "/start" || trimmed === "/help") {
    return helpText();
  }

  // /list
  if (trimmed === "/list") {
    const reminders = await getReminders();
    if (reminders.length === 0) {
      return "No reminders yet.\nUse: /add HH:MM <message>";
    }
    return reminders
      .map((r) => `${r.id} | ${r.time} | ${r.message}`)
      .join("\n");
  }

  // /add HH:MM <message>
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

  // /edit <id> HH:MM <message>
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

  // /delete <id>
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
    "📋 Reminder Bot",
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
```

### Step 8: Create `app/api/telegram/webhook/route.ts`

Receives incoming Telegram messages and routes them to command handlers.

```typescript
import { NextRequest, NextResponse } from "next/server";
import { sendMessage } from "@/lib/telegram";
import { handleCommand } from "@/lib/commands";

const OWNER = process.env.TELEGRAM_OWNER_CHAT_ID!;

export async function POST(req: NextRequest) {
  const body = await req.json();
  const message = body?.message;

  // Ignore non-text messages (stickers, photos, etc.)
  if (!message?.text) {
    return NextResponse.json({ ok: true });
  }

  const chatId = String(message.chat.id);

  // Silently ignore messages from non-owners
  if (chatId !== OWNER) {
    return NextResponse.json({ ok: true });
  }

  const reply = await handleCommand(message.text);
  await sendMessage(chatId, reply);

  return NextResponse.json({ ok: true });
}
```

### Step 9: Create `app/api/cron/notify/route.ts`

Called by cron-job.org every minute. Checks for due reminders and sends them as rich text.

```typescript
import { NextRequest, NextResponse } from "next/server";
import { getReminders } from "@/lib/storage";
import { sendRichMessage } from "@/lib/telegram";

const OWNER = process.env.TELEGRAM_OWNER_CHAT_ID!;
const CRON_SECRET = process.env.CRON_SECRET!;

export async function GET(req: NextRequest) {
  // Verify the request is from cron-job.org using the secret header
  const secret = req.headers.get("x-cron-secret");
  if (secret !== CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  // Get current time in Asia/Jakarta as HH:MM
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
```

**Note:** `🔔` is prepended to the message. If the emoji causes MarkdownV2 parse issues, the user can remove it from the code or escape it. Emojis do not need escaping in MarkdownV2.

### Step 10: Deploy to Vercel

1. Push the project to a GitHub repository.
2. Go to https://vercel.com → import the repo.
3. In **Project Settings → Environment Variables**, add all 5 variables from `.env.local`.
4. Deploy. Note your production URL (e.g. `https://telegram-reminder-bot.vercel.app`).

### Step 11: Register Telegram Webhook

Tell Telegram to forward incoming bot messages to your Vercel endpoint:

```bash
curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<your-vercel-domain>/api/telegram/webhook"
```

Verify it worked:

```bash
curl "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"
```

You should see `"url": "https://..."` and `"pending_update_count": 0` in the response.

### Step 12: Set Up cron-job.org

1. Go to https://cron-job.org → sign up (free, permanent).
2. Create a new cron job:
   - **URL:** `https://<your-vercel-domain>/api/cron/notify`
   - **Schedule:** Every 1 minute (`* * * * *`)
   - **Request method:** GET
   - **Add custom header:**
     - Header name: `x-cron-secret`
     - Header value: the value of your `CRON_SECRET` env var
3. Save and enable the cron job.

### Step 13: Test End-to-End

1. Send `/start` to the bot in Telegram → should reply with the help message.
2. Send `/add 08:00 *Morning check\-in* \\- review your task list` → should confirm with an ID.
3. Send `/list` → should show the reminder.
4. Set a reminder 1-2 minutes from now: `/add HH:MM test message` → wait → should receive `🔔 test message` as a rich text notification.
5. Send `/edit <id> 09:00 *Updated message*` → confirm updated.
6. Send `/delete <id>` → confirm deleted.
7. Send `/list` → should show empty or remaining reminders.

---

## 8. Acceptance Criteria

- [ ] Bot responds to all 6 commands (`/start`, `/help`, `/list`, `/add`, `/edit`, `/delete`) correctly.
- [ ] Commands from non-owner chat IDs are silently ignored.
- [ ] Notifications fire at the correct `HH:MM` (Jakarta time) within a 1-minute window.
- [ ] Notifications render with MarkdownV2 formatting (bold, italic, etc.) visible in Telegram.
- [ ] Reminders persist across deployments (Upstash Redis works).
- [ ] Total cost is $0 (Vercel Hobby + Upstash free + cron-job.org free).

---

## 9. Constraints & Risks

- **MarkdownV2 escaping:** If the user forgets to escape special characters (e.g. `.`, `!`, `-`), Telegram will reject the message silently or throw a parse error. The bot warns about this on `/add` and `/edit`, but won't auto-fix it.
- **1-minute precision:** Notifications fire within a 1-minute window, not at exact seconds. Acceptable for personal reminders.
- **Timezone hardcoded:** Reminders always fire on `Asia/Jakarta` time. Acceptable for V1.
- **Single point of failure:** If Upstash, Vercel, or cron-job.org is down, notifications are missed. Acceptable for personal use — no retry logic needed in V1.
- **cron-job.org reliability:** Free tier is reliable but not SLA-guaranteed. Acceptable for personal reminders.

---

## 10. Out of Scope (Future)

- Web UI for managing reminders.
- Snooze / mark-as-done functionality.
- Day-of-week filtering ("only on weekdays").
- Multiple timezones or multi-user support.
- Inline keyboard buttons or interactive Telegram components.
- Retry logic for failed Telegram API calls.

---

## 11. Estimated Build Time

- Telegram bot setup + Upstash + cron-job.org: 30 minutes
- Code implementation (all files): 2 hours
- Deploy + webhook registration + testing: 30 minutes
- **Total: ~3 hours**
