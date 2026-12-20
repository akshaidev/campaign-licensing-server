# Campaign Licensing Server

A lightweight license verification server and admin dashboard backed by Supabase. Issue license keys, bind each key to a user's machine on first activation (HWID lock), and verify licenses from your desktop or client app with a single `POST` request.

---

## How License Verification Works

1. You generate a license key (`XXXX-XXXX-XXXX`) in the Admin Dashboard.
2. Your app prompts the user for their license key and collects a stable machine/hardware identifier (`hwid`).
3. On startup (or activation), your app sends `license_key` and `hwid` to `POST /api/verify`.
4. **First activation:** If the key is valid and has no `hwid` bound yet, the server binds it to that `hwid` and returns `valid: true`.
5. **Subsequent launches:** The server checks that the key is active, not expired, and matches the bound `hwid`. If a user switches computers, you can reset their `hwid` from the Admin Dashboard.

---

## Integrating Into Your App

Send a `POST` request to `/api/verify` with JSON body `{ "license_key": "...", "hwid": "..." }`.

### Request

```http
POST https://<your-deployment-domain>/api/verify
Content-Type: application/json

{
  "license_key": "A1B2-C3D4-E5F6",
  "hwid": "your-machine-unique-id"
}
```

> **Note:** Empty `hwid` values and placeholder strings (`WEB-DEBUG-HWID`, `UNKNOWN-HWID`) are rejected with `400`.

### Example (JavaScript / Electron / Node.js)

```js
async function verifyLicense(licenseKey, hwid) {
  const res = await fetch('https://<your-deployment-domain>/api/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      license_key: licenseKey.trim(),
      hwid,
    }),
  });

  const data = await res.json();

  if (!res.ok || !data.valid) {
    throw new Error(data.message || 'License verification failed');
  }

  return data; // { valid: true, message, client_name, expires_at }
}
```

### Example (cURL)

```bash
curl -X POST https://<your-deployment-domain>/api/verify \
  -H "Content-Type: application/json" \
  -d '{"license_key":"A1B2-C3D4-E5F6","hwid":"machine-id-123"}'
```

### Responses

| Status | `valid` | Meaning |
| :--- | :--- | :--- |
| `200` | `true` | License is active (or newly bound to this `hwid`). Returns `client_name` and `expires_at`. |
| `400` | `false` | Missing `license_key` or `hwid`, or placeholder `hwid` used. |
| `403` | `false` | License is `revoked`, expired, or bound to a different `hwid`. |
| `404` | `false` | `license_key` does not exist. |
| `405` | `false` | Non-`POST` HTTP method used. |
| `500` | `false` | Unexpected server error. |

---

## Setup & Deployment

### 1. Create the Supabase Table

Create a `licenses` table in your Supabase project with the columns used by `api/verify.js` and `api/admin.js`:

```sql
create table licenses (
  id uuid primary key default gen_random_uuid(),
  license_key text unique not null,
  client_name text not null,
  hwid text,
  status text not null default 'active',
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
```

### 2. Configure Environment Variables

Set these environment variables in your hosting provider (e.g. Vercel, since `api/*.js` are serverless functions):

| Variable | Description |
| :--- | :--- |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (used server-side only) |
| `ADMIN_SECRET_KEY` | Secret password for accessing `/api/admin` and the dashboard |

### 3. Deploy & Manage Licenses

1. Install dependencies: `npm install`
2. Build the dashboard: `npm run build` (or deploy directly to Vercel, which serves both the Vite frontend and `api/` serverless routes).
3. Open the deployed site and sign in with `ADMIN_SECRET_KEY` to:
   - **Generate keys** for a client with a custom validity period (defaults to 30 days).
   - **Reset HWID** when a user needs to transfer their license to a new machine.
   - **Revoke / Activate** a license at any time.
