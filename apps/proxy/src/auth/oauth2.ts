import { request as undiciRequest } from 'undici';
import type { RequestDescriptor } from '@falcon/types';

interface OAuth2Auth {
  type: 'OAUTH2';
  grantType:
    | 'AUTHORIZATION_CODE'
    | 'AUTHORIZATION_CODE_PKCE'
    | 'IMPLICIT'
    | 'PASSWORD'
    | 'CLIENT_CREDENTIALS'
    | 'DEVICE_CODE';
  authUrl?: string;
  tokenUrl: string;
  clientId: string;
  clientSecret?: string;
  redirectUri?: string;
  scope?: string;
  audience?: string;
  username?: string;
  password?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  pkceVerifier?: string;
  sendIn?: 'header' | 'query' | 'body';
}

export async function applyOAuth2(
  _req: RequestDescriptor,
  target: URL,
  headers: Map<string, string>,
  auth: OAuth2Auth,
): Promise<void> {
  let token = auth.accessToken;
  const stale = !token || (auth.expiresAt && Date.now() / 1000 >= auth.expiresAt - 30);

  if (stale) {
    if (auth.grantType === 'CLIENT_CREDENTIALS') {
      const form = new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: auth.clientId,
        ...(auth.clientSecret ? { client_secret: auth.clientSecret } : {}),
        ...(auth.scope ? { scope: auth.scope } : {}),
        ...(auth.audience ? { audience: auth.audience } : {}),
      });
      const res = await undiciRequest(auth.tokenUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const json = (await res.body.json()) as { access_token?: string };
      token = json.access_token;
    } else if (auth.grantType === 'PASSWORD' && auth.username && auth.password) {
      const form = new URLSearchParams({
        grant_type: 'password',
        username: auth.username,
        password: auth.password,
        client_id: auth.clientId,
        ...(auth.clientSecret ? { client_secret: auth.clientSecret } : {}),
        ...(auth.scope ? { scope: auth.scope } : {}),
      });
      const res = await undiciRequest(auth.tokenUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const json = (await res.body.json()) as { access_token?: string };
      token = json.access_token;
    } else if (auth.grantType === 'AUTHORIZATION_CODE_PKCE' && auth.refreshToken) {
      const form = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: auth.refreshToken,
        client_id: auth.clientId,
      });
      const res = await undiciRequest(auth.tokenUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const json = (await res.body.json()) as { access_token?: string };
      token = json.access_token;
    }
  }

  if (!token) throw new Error('OAuth2: no access token available; complete the auth flow first');

  if (auth.sendIn === 'query') target.searchParams.set('access_token', token);
  else if (auth.sendIn === 'body') {
    // body sending handled at body builder later — for now, drop in header.
    headers.set('authorization', `Bearer ${token}`);
  } else {
    headers.set('authorization', `Bearer ${token}`);
  }
}
