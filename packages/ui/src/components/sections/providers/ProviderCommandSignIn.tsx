import React from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { openExternalUrl } from '@/lib/url';
import { getIntegrationClient } from '@/lib/opencode/integration-catalog';
import type { IntegrationCommandMethod } from '@/lib/opencode/model';
import { useDurationTickerNow } from '@/hooks/useDurationTicker';
import { useIntegrationCommandAttempt, type CommandAttemptState } from '@/hooks/useIntegrationCommandAttempt';
import { describeOAuthError } from './provider-oauth';
import { formatRemaining, splitCommandOutput } from './provider-command';

interface ProviderCommandSignInProps {
  integrationId: string;
  method: IntegrationCommandMethod;
  directory?: string | null;
  onConnected: () => void | Promise<void>;
}

const CommandOutput: React.FC<{ output: string }> = ({ output }) => {
  const { t } = useI18n();
  const parts = splitCommandOutput(output);
  return (
    <pre dir="ltr" className="typography-code font-mono max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-md bg-[var(--surface-muted)] px-2.5 py-2 text-foreground">
      {parts.length === 0
        ? <span className="text-muted-foreground">{t('settings.providers.command.noOutput')}</span>
        : parts.map((part, index) => part.kind === 'link'
          ? (
            <a
              key={index}
              href={part.url}
              className="underline underline-offset-2"
              onClick={(event) => {
                event.preventDefault();
                void openExternalUrl(part.url);
              }}
            >
              {part.url}
            </a>
          )
          : <React.Fragment key={index}>{part.text}</React.Fragment>)}
    </pre>
  );
};

const RunningAttempt: React.FC<{ state: Extract<CommandAttemptState, { phase: 'running' }>; onCancel: () => void }> = ({ state, onCancel }) => {
  const { t } = useI18n();
  const now = useDurationTickerNow(state.expires !== null);
  return (
    <div className="space-y-3">
      <p className="typography-meta text-muted-foreground">{t('settings.providers.command.output')}</p>
      <CommandOutput output={state.output} />
      <div className="flex items-center justify-between gap-2">
        <p className="typography-meta text-muted-foreground flex items-center gap-2">
          <Spinner className="h-3.5 w-3.5" />
          {state.expires === null
            ? t('settings.providers.command.waiting')
            : t('settings.providers.command.waitingExpires', { time: formatRemaining(state.expires - now) })}
        </p>
        <Button variant="ghost" size="xs" className="!font-normal shrink-0" onClick={onCancel}>
          {t('settings.providers.page.actions.cancel')}
        </Button>
      </div>
    </div>
  );
};

export const ProviderCommandSignIn: React.FC<ProviderCommandSignInProps> = ({
  integrationId,
  method,
  directory,
  onConnected,
}) => {
  const { t } = useI18n();
  const client = React.useMemo(() => getIntegrationClient(directory), [directory]);
  const { state, start, cancel } = useIntegrationCommandAttempt({
    client,
    integrationID: integrationId,
    methodID: method.id,
    onComplete: async () => {
      toast.success(t('settings.providers.command.connected', { provider: integrationId }));
      await onConnected();
    },
  });

  if (state.phase === 'running') return <RunningAttempt state={state} onCancel={cancel} />;

  const failure = state.phase !== 'failed'
    ? null
    : state.failure.kind === 'expired'
      ? t('settings.providers.command.expired')
      : state.failure.kind === 'message'
        ? state.failure.message
        : describeOAuthError(state.failure.error, t, 'settings.providers.command.failed');

  return (
    <div className="space-y-3">
      <p className="typography-meta text-muted-foreground">{t('settings.providers.command.runs')}</p>
      <ol dir="ltr" className="typography-code font-mono max-h-40 overflow-auto rounded-md bg-[var(--surface-muted)] py-2 ps-8 pe-2.5 list-decimal marker:text-muted-foreground">
        {method.command.map((part, index) => (
          <li key={index} className="whitespace-pre-wrap break-all text-foreground">{part}</li>
        ))}
      </ol>
      <p dir="auto" className="typography-meta rounded-md bg-[var(--status-warning-background)] px-2.5 py-2 text-[var(--status-warning-text)]">
        {t('settings.providers.command.warning', { provider: integrationId })}
      </p>
      <Button size="xs" className="!font-normal" onClick={() => void start()} disabled={state.phase === 'starting'}>
        {state.phase === 'starting' ? t('settings.providers.command.starting') : t('settings.providers.command.trust')}
      </Button>
      {failure !== null && (
        <p dir="auto" className="typography-meta whitespace-pre-wrap text-[var(--status-error)]">{failure}</p>
      )}
    </div>
  );
};
