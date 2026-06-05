import { Redis } from "@upstash/redis";

const redis = Redis.fromEnv();
const KEY = "reminders";

export type Reminder = {
  id: string;
  time: string;
  message: string;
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
