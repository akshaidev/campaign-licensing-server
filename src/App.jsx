import React, { useState, useEffect } from 'react';

export default function AdminDashboard() {
  const [adminSecret, setAdminSecret] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [licenses, setLicenses] = useState([]);
  const [clientName, setClientName] = useState('');
  const [daysValid, setDaysValid] = useState(30);

  const fetchLicenses = async (secret) => {
    const keyToUse = secret || adminSecret;
    try {
      const res = await fetch('/api/admin', {
        headers: { 'x-admin-secret': keyToUse }
      });
      if (res.status === 401) {
        setIsAuthenticated(false);
        return alert('Invalid Admin Secret');
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setLicenses(data);
        setIsAuthenticated(true);
      }
    } catch (err) {
      alert('Failed to connect to licensing API');
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    fetchLicenses(adminSecret);
  };

  const handleCreateKey = async (e) => {
    e.preventDefault();
    if (!clientName) return alert('Enter client name');

    await fetch('/api/admin?action=create', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'x-admin-secret': adminSecret 
      },
      body: JSON.stringify({ client_name: clientName, days_valid: daysValid })
    });

    setClientName('');
    fetchLicenses();
  };

  const handleResetHwid = async (id) => {
    await fetch('/api/admin?action=reset-hwid', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-secret': adminSecret },
      body: JSON.stringify({ license_id: id })
    });
    fetchLicenses();
  };

  const handleToggleStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'active' ? 'revoked' : 'active';
    await fetch('/api/admin?action=toggle-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-secret': adminSecret },
      body: JSON.stringify({ license_id: id, status: newStatus })
    });
    fetchLicenses();
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <form onSubmit={handleLogin} className="bg-white p-8 rounded-xl shadow-md w-full max-w-md space-y-4">
          <h2 className="text-xl font-bold text-gray-800">Admin Authentication</h2>
          <input 
            type="password" 
            placeholder="Enter Admin Secret Key" 
            value={adminSecret} 
            onChange={e => setAdminSecret(e.target.value)}
            className="w-full border border-gray-300 p-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg">
            Access Dashboard
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-800">License Management Dashboard</h1>
          <button onClick={() => setIsAuthenticated(false)} className="text-sm bg-gray-200 hover:bg-gray-300 px-3 py-1.5 rounded-lg">
            Lock
          </button>
        </div>

        {/* CREATE NEW KEY FORM */}
        <form onSubmit={handleCreateKey} className="bg-white p-6 rounded-xl shadow flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-600 mb-1">Client Name</label>
            <input 
              type="text" 
              value={clientName} 
              onChange={e => setClientName(e.target.value)} 
              placeholder="e.g. John Doe / Client Co." 
              className="w-full border p-2.5 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="w-32">
            <label className="block text-sm font-medium text-gray-600 mb-1">Days Valid</label>
            <input 
              type="number" 
              value={daysValid} 
              onChange={e => setDaysValid(e.target.value)} 
              className="w-full border p-2.5 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button type="submit" className="bg-blue-600 text-white font-bold py-2.5 px-6 rounded-lg hover:bg-blue-700">
            Generate Key
          </button>
        </form>

        {/* LICENSE TABLE */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b text-xs font-semibold text-gray-500 uppercase">
              <tr>
                <th className="p-4">Client</th>
                <th className="p-4">License Key</th>
                <th className="p-4">HWID Bound</th>
                <th className="p-4">Expires</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm text-gray-700">
              {licenses.map(lic => (
                <tr key={lic.id} className="hover:bg-gray-50">
                  <td className="p-4 font-semibold">{lic.client_name}</td>
                  <td className="p-4 font-mono font-bold text-blue-600 select-all">{lic.license_key}</td>
                  <td className="p-4 font-mono text-xs text-gray-500">
                    {lic.hwid ? `${lic.hwid.slice(0, 10)}...` : ' Unbound'}
                  </td>
                  <td className="p-4">{new Date(lic.expires_at).toLocaleDateString()}</td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      lic.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {lic.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <button 
                      onClick={() => handleResetHwid(lic.id)}
                      className="text-xs bg-gray-100 hover:bg-gray-200 py-1.5 px-3 rounded font-medium text-gray-700"
                    >
                      Reset HWID
                    </button>
                    <button 
                      onClick={() => handleToggleStatus(lic.id, lic.status)}
                      className={`text-xs py-1.5 px-3 rounded font-medium text-white ${
                        lic.status === 'active' ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
                      }`}
                    >
                      {lic.status === 'active' ? 'Revoke' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}