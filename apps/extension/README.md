# Falcon Chrome Interceptor

Captures browser HTTP traffic into a Falcon capture session.

## Install (dev)

```bash
pnpm --filter @falcon/extension build
```

Then in Chrome:
1. `chrome://extensions` → enable Developer mode
2. "Load unpacked" → pick `apps/extension/`
3. Click the extension icon, paste:
   - **API URL**: `http://localhost:3000`
   - **API key**: create one in **Settings → API keys**
   - **Session ID**: create a session in **/app/capture**, copy the ID
4. Toggle "Start capturing"

Every browser request is shipped to `POST /api/cli/capture` and persisted to
`CapturedRequest`.
