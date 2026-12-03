import React from 'react';
import { z } from 'zod';
import type { OpenCodeClient } from '@/lib/opencode/client';
import { delay } from '@/lib/timing/delay';

export type CommandAttemptState =
  | { phase: 'idle' }
  | { phase: 'starting' }
  | { phase: 'running'; output: string; expires: number | null }
  | { phase: 'failed'; failure: { kind: 'message'; message: string } | { kind: 'expired' } | { kind: 'error'; error: unknown } };

interface CommandAttemptOptions {
  client: OpenCodeClient;
  integrationID: string;
  methodID: string;
  onComplete: () => void | Promise<void>;
}

interface ActiveAttempt {
  attemptID: string;
  client: OpenCodeClient;
  integrationID: string;
}

const STATUS_POLL_INTERVAL_MS = 1000;
const finiteTime = z.number().finite();

const expiryOf = (time: { expires: unknown }): number | null => finiteTime.safeParse(time.expires).data ?? null;

const release = (attempt: ActiveAttempt) => {
  void attempt.client.integration.command
    .cancel({ integrationID: attempt.integrationID, attemptID: attempt.attemptID })
    .catch(() => undefined);
};

export function useIntegrationCommandAttempt({ client, integrationID, methodID, onComplete }: CommandAttemptOptions) {
  const [state, setState] = React.useState<CommandAttemptState>({ phase: 'idle' });
  const activeRef = React.useRef<ActiveAttempt | null>(null);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const pending = activeRef.current;
      activeRef.current = null;
      if (pending) release(pending);
    };
  }, []);

  const poll = async (attempt: ActiveAttempt) => {
    while (activeRef.current === attempt) {
      await delay(STATUS_POLL_INTERVAL_MS);
      if (activeRef.current !== attempt) return;
      try {
        const { data } = await attempt.client.integration.command.status({
          integrationID: attempt.integrationID,
          attemptID: attempt.attemptID,
        });
        if (activeRef.current !== attempt) return;
        if (data.status === 'pending') {
          setState({ phase: 'running', output: data.message ?? '', expires: expiryOf(data.time) });
          continue;
        }
        activeRef.current = null;
        if (data.status === 'complete') {
          setState({ phase: 'idle' });
          await onComplete();
          return;
        }
        setState({
          phase: 'failed',
          failure: data.status === 'expired' ? { kind: 'expired' } : { kind: 'message', message: data.message },
        });
        return;
      } catch (error) {
        if (activeRef.current !== attempt) return;
        activeRef.current = null;
        setState({ phase: 'failed', failure: { kind: 'error', error } });
        return;
      }
    }
  };

  const start = async () => {
    setState({ phase: 'starting' });
    try {
      const { data } = await client.integration.command.connect({ integrationID, methodID });
      const attempt = { attemptID: data.attemptID, client, integrationID };
      if (!mountedRef.current) {
        release(attempt);
        return;
      }
      activeRef.current = attempt;
      setState({ phase: 'running', output: '', expires: expiryOf(data.time) });
      await poll(attempt);
    } catch (error) {
      if (mountedRef.current) setState({ phase: 'failed', failure: { kind: 'error', error } });
    }
  };

  const cancel = () => {
    const pending = activeRef.current;
    activeRef.current = null;
    if (pending) release(pending);
    setState({ phase: 'idle' });
  };

  return { state, start, cancel };
}
