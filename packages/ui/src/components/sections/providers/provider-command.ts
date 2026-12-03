import type { Integration, IntegrationCommandMethod } from '@/lib/opencode/model';

// external: https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/wellknown.ts OpenCode keys a well-known source by the address as entered, minus trailing slashes, and reads `<address>/.well-known/opencode`.
export const normalizeProviderUrl = (input: string): string | null => {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) return null;
  if (url.username || url.password || url.search || url.hash) return null;
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
};

export const URL_SIGN_IN_ID = '__url_sign_in__';

export const isWellKnownSource = (integrationId: string): boolean => integrationId.includes('://');

export const getCommandMethod = (integration: Integration | undefined): IntegrationCommandMethod | undefined =>
  (integration?.methods ?? []).find((method): method is IntegrationCommandMethod => method.type === 'command');

type CommandOutputPart = { kind: 'text'; text: string } | { kind: 'link'; url: string };

const LINK = /(https?:\/\/[^\s<>"'`]+)/;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}]+$/;

export const splitCommandOutput = (output: string): CommandOutputPart[] => {
  const parts: CommandOutputPart[] = [];
  const pushText = (text: string) => {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.kind === 'text') last.text += text;
    else parts.push({ kind: 'text', text });
  };
  for (const piece of output.split(LINK)) {
    if (!LINK.test(piece)) {
      pushText(piece);
      continue;
    }
    const trailing = piece.match(TRAILING_PUNCTUATION)?.[0] ?? '';
    const url = piece.slice(0, piece.length - trailing.length);
    if (url.length > 'https://'.length) parts.push({ kind: 'link', url });
    else pushText(url);
    pushText(trailing);
  }
  return parts;
};

export const formatRemaining = (milliseconds: number): string => {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
