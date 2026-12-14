import { useState } from 'react';
import { ApiError } from '../api/client.ts';

/** Turns any thrown error into user-facing messages for a form. */
export function useServerErrors() {
  const [messages, setMessages] = useState<string[]>([]);
  return {
    messages,
    clear: () => setMessages([]),
    capture: (err: unknown) =>
      setMessages(
        err instanceof ApiError
          ? err.messages
          : ['Cannot reach the server. Check your connection and try again.'],
      ),
  };
}
