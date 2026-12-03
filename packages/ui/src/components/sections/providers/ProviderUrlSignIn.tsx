import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n';
import { getIntegrationClient } from '@/lib/opencode/integration-catalog';
import type { IntegrationCommandMethod } from '@/lib/opencode/model';
import { describeOAuthError } from './provider-oauth';
import { getCommandMethod, normalizeProviderUrl } from './provider-command';
import { ProviderCommandSignIn } from './ProviderCommandSignIn';

interface ProviderUrlSignInProps {
  directory?: string | null;
  onConnected: () => void | Promise<void>;
}

type Discovery =
  | { phase: 'entering'; error: string | null }
  | { phase: 'reading' }
  | { phase: 'found'; source: string; method: IntegrationCommandMethod };

export const ProviderUrlSignIn: React.FC<ProviderUrlSignInProps> = ({ directory, onConnected }) => {
  const { t } = useI18n();
  const client = React.useMemo(() => getIntegrationClient(directory), [directory]);
  const [address, setAddress] = React.useState('');
  const [discovery, setDiscovery] = React.useState<Discovery>({ phase: 'entering', error: null });

  const discover = async (event: React.FormEvent) => {
    event.preventDefault();
    const source = normalizeProviderUrl(address);
    if (!source) {
      setDiscovery({ phase: 'entering', error: t('settings.providers.urlSignIn.invalidUrl') });
      return;
    }
    setDiscovery({ phase: 'reading' });
    try {
      await client.experimental.integration.wellknown.add({ url: source });
      const { data } = await client.integration.get({ integrationID: source });
      const method = getCommandMethod(data);
      if (!method) {
        setDiscovery({ phase: 'entering', error: t('settings.providers.urlSignIn.noCommand') });
        return;
      }
      setDiscovery({ phase: 'found', source, method });
    } catch (error) {
      setDiscovery({
        phase: 'entering',
        error: describeOAuthError(error, t, 'settings.providers.urlSignIn.discoveryFailed'),
      });
    }
  };

  if (discovery.phase === 'found') {
    return (
      <div className="space-y-3">
        <p className="typography-meta text-muted-foreground">
          <span dir="ltr" className="font-mono text-foreground">{discovery.source}</span>
        </p>
        <ProviderCommandSignIn
          integrationId={discovery.source}
          method={discovery.method}
          directory={directory}
          onConnected={onConnected}
        />
        <Button
          variant="ghost"
          size="xs"
          className="!font-normal"
          onClick={() => setDiscovery({ phase: 'entering', error: null })}
        >
          {t('settings.providers.urlSignIn.changeUrl')}
        </Button>
      </div>
    );
  }

  return (
    <form className="space-y-2" onSubmit={(event) => void discover(event)}>
      <label htmlFor="provider-url-sign-in" className="typography-ui-label text-foreground">
        {t('settings.providers.urlSignIn.label')}
      </label>
      <p className="typography-meta text-muted-foreground">{t('settings.providers.urlSignIn.description')}</p>
      <div className="flex items-center gap-2">
        <Input
          id="provider-url-sign-in"
          type="url"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="https://"
          className="font-mono max-w-md"
          disabled={discovery.phase === 'reading'}
        />
        <Button type="submit" size="sm" className="!font-normal shrink-0" disabled={discovery.phase === 'reading' || address.trim().length === 0}>
          {discovery.phase === 'reading'
            ? t('settings.providers.urlSignIn.reading')
            : t('settings.providers.page.actions.continue')}
        </Button>
      </div>
      <p dir="auto" className="typography-meta min-h-[1lh] text-[var(--status-error)]">
        {discovery.phase === 'entering' ? discovery.error : null}
      </p>
    </form>
  );
};
