import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

if (!license_key || !hwid || hwid === 'WEB-DEBUG-HWID' || hwid === 'UNKNOWN-HWID' || hwid.trim() === '') {
  return res.status(400).json({ 
    valid: false, 
    message: 'Could not detect unique hardware ID. Please restart the desktop app.' 
  });
}
export default async function handler(req, res) {
  // Set CORS headers so Electron can query this endpoint safely
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ valid: false, message: 'Method not allowed' });
  }

  const { license_key, hwid } = req.body || {};

  if (!license_key || !hwid) {
    return res.status(400).json({ valid: false, message: 'Missing key or Hardware ID' });
  }

  try {
    // 1. Fetch license record
    const { data: license, error } = await supabase
      .from('licenses')
      .select('*')
      .eq('license_key', license_key)
      .single();

    if (error || !license) {
      return res.status(404).json({ valid: false, message: 'Invalid license key' });
    }

    // 2. Check status
    if (license.status === 'revoked') {
      return res.status(403).json({ valid: false, message: 'License has been revoked' });
    }

    // 3. Check expiration
    const now = new Date();
    const expiry = new Date(license.expires_at);
    if (now > expiry) {
      return res.status(403).json({ valid: false, message: 'License has expired' });
    }

    // 4. HWID Lock Logic
    if (!license.hwid) {
      // First-time launch: Bind machine HWID to license key
      await supabase
        .from('licenses')
        .update({ hwid: hwid })
        .eq('id', license.id);

      return res.status(200).json({
        valid: true,
        message: 'License bound to machine & verified',
        client_name: license.client_name,
        expires_at: license.expires_at,
      });
    }

    if (license.hwid !== hwid) {
      return res.status(403).json({
        valid: false,
        message: 'License key is registered to another computer',
      });
    }

    // 5. Success
    return res.status(200).json({
      valid: true,
      message: 'License active',
      client_name: license.client_name,
      expires_at: license.expires_at,
    });

  } catch (err) {
    return res.status(500).json({ valid: false, message: 'Server error verifying license' });
  }
}