import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  // 1. Set CORS Headers (Allows Electron / Localhost to communicate)
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle browser preflight check
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const { license_key, hwid } = req.body;

  // 2. Reject missing or fallback generic HWIDs
  if (!license_key || !hwid || hwid === 'WEB-DEBUG-HWID' || hwid === 'UNKNOWN-HWID') {
    return res.status(400).json({ valid: false, message: 'Invalid or missing Hardware ID.' });
  }

  try {
    // 3. Query license from Supabase
    const { data: license, error } = await supabase
      .from('licenses')
      .select('*')
      .eq('license_key', license_key)
      .single();

    if (error || !license) {
      return res.status(404).json({ valid: false, message: 'License key not found.' });
    }

    // 4. Check Expiration Date
    if (new Date(license.expires_at) < new Date()) {
      return res.status(403).json({ valid: false, message: 'License key has expired.' });
    }

    // 5. Check HWID Binding
    if (!license.hwid) {
      // Unbound key -> Lock key to this device's HWID
      await supabase
        .from('licenses')
        .update({ hwid: hwid })
        .eq('license_key', license_key);

      return res.status(200).json({
        valid: true,
        client_name: license.client_name,
        expires_at: license.expires_at,
      });
    }

    // Key is bound to a different machine
    if (license.hwid !== hwid) {
      return res.status(403).json({
        valid: false,
        message: 'License key is registered to another computer.',
      });
    }

    // Valid HWID match
    return res.status(200).json({
      valid: true,
      client_name: license.client_name,
      expires_at: license.expires_at,
    });
  } catch (err) {
    return res.status(500).json({ valid: false, message: 'Internal server error.' });
  }
}