/**
 * Owner (22 Dec 2026): a dot when a new message arrives, instead of "N conversations".
 * The phone remembers when each conversation was last opened; a conversation whose latest message
 * is from the other person and newer than that shows a dot.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { Conversation } from '../types';

const KEY = 'snapspotter.readAt';
const SINCE = '__since';
let readAt: Record<string, number> = {};
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

void AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) readAt = { ...JSON.parse(raw), ...readAt };
    else {
      // First time on this phone: older messages count as read, only new ones get a dot.
      readAt = { [SINCE]: Date.now(), ...readAt };
      void AsyncStorage.setItem(KEY, JSON.stringify(readAt)).catch(() => {});
    }
  })
  .catch(() => {})
  .finally(() => {
    loaded = true;
    emit();
  });

export function markRead(conversationId: string, at = Date.now()) {
  readAt = { ...readAt, [conversationId]: at };
  void AsyncStorage.setItem(KEY, JSON.stringify(readAt)).catch(() => {});
  emit();
}

/** True when the conversation has a message from the other person that came after I last opened it. */
export function isUnread(c: Conversation, map: Record<string, number> = readAt): boolean {
  const last = c.messages[c.messages.length - 1];
  return !!last && !last.fromMe && last.at > Math.max(map[c.id] ?? 0, map[SINCE] ?? 0);
}

export function useReadAt(): Record<string, number> | null {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  return loaded ? readAt : null;
}

export function useUnreadCount(conversations: Conversation[]): number {
  const map = useReadAt();
  return map ? conversations.filter((c) => isUnread(c, map)).length : 0;
}
