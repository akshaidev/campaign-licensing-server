import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-secret');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const adminSecret = req.headers['x-admin-secret'];
  if (adminSecret !== process.env.ADMIN_SECRET_KEY) {
    return res.status(401).json({ error: 'Unauthorized: Invalid Admin Secret' });
  }

  const { action } = req.query;

  // GET: Fetch all licenses
  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('licenses')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json(data);
  }

  // POST: Create a new license key
  if (req.method === 'POST' && action === 'create') {
    const { client_name, days_valid } = req.body || {};

    if (!client_name) return res.status(400).json({ error: 'Client name required' });

    // Generate XXXX-XXXX-XXXX format
    const rawKey = crypto.randomBytes(6).toString('hex').toUpperCase();
    const license_key = rawKey.match(/.{1,4}/g).join('-');

    const expires_at = new Date();
    expires_at.setDate(expires_at.getDate() + parseInt(days_valid || 30));

    const { data, error } = await supabase
      .from('licenses')
      .insert([{ license_key, client_name, expires_at }])
      .select()
      .single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json(data);
  }

  // POST: Reset HWID (Allow client to change machines)
  if (req.method === 'POST' && action === 'reset-hwid') {
    const { license_id } = req.body || {};
    const { error } = await supabase.from('licenses').update({ hwid: null }).eq('id', license_id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ message: 'HWID reset successfully' });
  }

  // POST: Toggle Revoke / Activate
  if (req.method === 'POST' && action === 'toggle-status') {
    const { license_id, status } = req.body || {};
    const { error } = await supabase.from('licenses').update({ status }).eq('id', license_id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ message: `License status updated to ${status}` });
  }

  return res.status(400).json({ error: 'Invalid action' });
}