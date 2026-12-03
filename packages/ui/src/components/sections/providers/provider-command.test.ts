import { describe, expect, test } from 'bun:test';
import { formatRemaining, normalizeProviderUrl, splitCommandOutput } from './provider-command';

describe('normalizeProviderUrl', () => {
  test('keeps the address OpenCode keys the source by', () => {
    expect(normalizeProviderUrl(' https://api.example.edu/ ')).toBe('https://api.example.edu');
    expect(normalizeProviderUrl('https://api.example.edu/sealed//')).toBe('https://api.example.edu/sealed');
    expect(normalizeProviderUrl('http://127.0.0.1:8787')).toBe('http://127.0.0.1:8787');
  });

  test('refuses plain http off this machine and addresses OpenCode would misread', () => {
    expect(normalizeProviderUrl('http://api.example.edu')).toBeNull();
    expect(normalizeProviderUrl('api.example.edu')).toBeNull();
    expect(normalizeProviderUrl('https://user:secret@api.example.edu')).toBeNull();
    expect(normalizeProviderUrl('https://api.example.edu/?team=a')).toBeNull();
    expect(normalizeProviderUrl('file:///etc/passwd')).toBeNull();
  });
});

describe('splitCommandOutput', () => {
  test('turns http(s) addresses into links and leaves the rest as text', () => {
    expect(splitCommandOutput('Open this URL to approve access:\nhttps://x.example/approve?c=AB-12.\n')).toEqual([
      { kind: 'text', text: 'Open this URL to approve access:\n' },
      { kind: 'link', url: 'https://x.example/approve?c=AB-12' },
      { kind: 'text', text: '.\n' },
    ]);
  });

  test('keeps other schemes and bare prefixes as text', () => {
    expect(splitCommandOutput('see javascript:alert(1) or https:// later')).toEqual([
      { kind: 'text', text: 'see javascript:alert(1) or https:// later' },
    ]);
  });

  test('returns nothing for a silent command', () => {
    expect(splitCommandOutput('')).toEqual([]);
  });
});

test('formatRemaining counts down in minutes and seconds', () => {
  expect(formatRemaining(600_000)).toBe('10:00');
  expect(formatRemaining(61_001)).toBe('1:02');
  expect(formatRemaining(-5)).toBe('0:00');
});
