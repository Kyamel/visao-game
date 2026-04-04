import { dev } from '$app/environment';
import type { Cookies } from '@sveltejs/kit';

const PLAYER_IDENTITY_COOKIE = 'vj_player_identity';
const DEV_PLAYER_IDENTITY_SECRET = 'visao-game-dev-player-identity-secret';
const PLAYER_IDENTITY_TTL_SECONDS = 60 * 60 * 24 * 365;

type PlayerIdentityPayload = {
  playerId: string;
  issuedAt: number;
};

function getSecret(secret?: string): string {
  const resolvedSecret = secret?.trim();
  if (resolvedSecret) return resolvedSecret;
  if (dev) return DEV_PLAYER_IDENTITY_SECRET;
  throw new Error('PLAYER_SESSION_SECRET is required outside development.');
}

function toBase64Url(buffer: ArrayBuffer): string {
  return Buffer.from(buffer).toString('base64url');
}

function fromBase64Url(value: string): ArrayBuffer {
  const bytes = Buffer.from(value, 'base64url');
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

async function importHmacKey(secret: string, usage: KeyUsage[]) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    usage
  );
}

async function signPayload(payloadB64: string, secret: string): Promise<string> {
  const key = await importHmacKey(secret, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return toBase64Url(signature);
}

async function verifyPayload(payloadB64: string, signatureB64: string, secret: string): Promise<boolean> {
  const key = await importHmacKey(secret, ['verify']);
  return crypto.subtle.verify(
    'HMAC',
    key,
    fromBase64Url(signatureB64),
    new TextEncoder().encode(payloadB64)
  );
}

export async function createPlayerIdentityToken(playerId: string, secret?: string): Promise<string> {
  const payload: PlayerIdentityPayload = {
    playerId,
    issuedAt: Date.now()
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = await signPayload(payloadB64, getSecret(secret));
  return `v1.${payloadB64}.${signature}`;
}

export async function readPlayerIdentity(cookies: Cookies, secret?: string): Promise<string | null> {
  const token = cookies.get(PLAYER_IDENTITY_COOKIE);
  if (!token) return null;

  const [version, payloadB64, signatureB64] = token.split('.');
  if (version !== 'v1' || !payloadB64 || !signatureB64) return null;

  const valid = await verifyPayload(payloadB64, signatureB64, getSecret(secret));
  if (!valid) return null;

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as PlayerIdentityPayload;
    return typeof payload.playerId === 'string' && payload.playerId.length > 0 ? payload.playerId : null;
  } catch {
    return null;
  }
}

export async function writePlayerIdentity(cookies: Cookies, playerId: string, secret?: string): Promise<void> {
  const token = await createPlayerIdentityToken(playerId, secret);
  cookies.set(PLAYER_IDENTITY_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: !dev,
    maxAge: PLAYER_IDENTITY_TTL_SECONDS
  });
}

export function clearPlayerIdentity(cookies: Cookies): void {
  cookies.delete(PLAYER_IDENTITY_COOKIE, { path: '/' });
}
