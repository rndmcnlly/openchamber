import React from 'react';
import type { Integration } from '@/lib/opencode/model';
import { ProviderAuthMethodCards } from './ProviderAuthMethodCards';
import type { IntegrationKeyRequest } from './ProviderApiKeyForm';
import { ProviderCommandSignIn } from './ProviderCommandSignIn';
import { getCommandMethod, isWellKnownSource } from './provider-command';
import {
  findIntegrationForProvider,
  getKeyMethod,
  getSignInIntegrationId,
  getSignInMethods,
  shouldShowApiKeyAuth,
} from './providerAuth';

interface ProviderCandidateSignInProps {
  providerId: string;
  integrations: readonly Integration[];
  directory: string | null;
  connectKey: (request: IntegrationKeyRequest) => Promise<void>;
  onKeySaved: () => void;
  onSignedIn: () => void;
  onSourceSignedIn: () => void;
}

export const ProviderCandidateSignIn: React.FC<ProviderCandidateSignInProps> = ({
  providerId,
  integrations,
  directory,
  connectKey,
  onKeySaved,
  onSignedIn,
  onSourceSignedIn,
}) => {
  const integration = findIntegrationForProvider(integrations, providerId);
  const commandMethod = isWellKnownSource(providerId) ? getCommandMethod(integration) : undefined;
  if (commandMethod) {
    return (
      <ProviderCommandSignIn
        key={providerId}
        integrationId={providerId}
        method={commandMethod}
        directory={directory}
        onConnected={onSourceSignedIn}
      />
    );
  }
  return (
    <ProviderAuthMethodCards
      key={providerId}
      integrationId={providerId}
      showApiKey={shouldShowApiKeyAuth(integration)}
      keyMethod={getKeyMethod(integration)}
      signInIntegrationId={getSignInIntegrationId(providerId)}
      signInMethods={getSignInMethods(findIntegrationForProvider(integrations, getSignInIntegrationId(providerId)))}
      credentials={[]}
      canAdd
      directory={directory}
      connectKey={connectKey}
      onKeySaved={onKeySaved}
      onSignedIn={onSignedIn}
    />
  );
};
