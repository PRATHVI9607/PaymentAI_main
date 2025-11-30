'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const demoAccounts = [
    { name: 'Alice', username: 'alice', password: 'alice123', balance: '$5000', bank: 'SkyBank' },
    { name: 'Bob', username: 'bob', password: 'bob123', balance: '$3000', bank: 'SkyBank' },
    { name: 'Carol', username: 'carol', password: 'carol123', balance: '$8000', bank: 'SkyBank' },
    { name: 'David', username: 'david', password: 'david123', balance: '$4500', bank: 'SkyBank' },
    { name: 'Emma', username: 'emma', password: 'emma123', balance: '$6200', bank: 'SkyBank' },
    { name: 'Frank', username: 'frank', password: 'frank123', balance: '$7800', bank: 'CloudBank' },
    { name: 'Grace', username: 'grace', password: 'grace123', balance: '$5500', bank: 'CloudBank' },
    { name: 'Henry', username: 'henry', password: 'henry123', balance: '$4200', bank: 'CloudBank' },
    { name: 'Iris', username: 'iris', password: 'iris123', balance: '$9100', bank: 'CloudBank' },
    { name: 'Jack', username: 'jack', password: 'jack123', balance: '$3800', bank: 'CloudBank' },
  ];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Login failed');
        setLoading(false);
        return;
      }

      // Store user and session token
      localStorage.setItem('user', JSON.stringify(data));
      if (data.sessionToken) {
        localStorage.setItem('sessionToken', data.sessionToken);
      }
      router.push('/dashboard');
    } catch (err) {
      setError('Network error');
      setLoading(false);
    }
  };

  const loginWithDemo = (demo: { username: string; password: string }) => {
    setUsername(demo.username);
    setPassword(demo.password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 p-4">
      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-white/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-sky-300/10 rounded-full blur-3xl animate-pulse delay-700" />
      </div>

      {/* Login card */}
      <div className="relative w-full max-w-5xl">
        <div className="backdrop-blur-xl bg-white/95 border border-white/40 rounded-3xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <h1 className="text-5xl font-bold bg-gradient-to-r from-sky-600 to-blue-600 bg-clip-text text-transparent mb-2">
              PaymentAI
            </h1>
            <p className="text-gray-600">AI-Powered Banking & Shopping Platform</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Login Form */}
            <div className="bg-white rounded-2xl p-6 shadow-lg border border-sky-100">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">Login</h2>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-gray-700 text-sm font-medium mb-2">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 bg-sky-50 border border-sky-200 rounded-xl text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-sky-500 transition"
                    placeholder="Enter username"
                    required
                  />
                </div>

                <div>
                  <label className="block text-gray-700 text-sm font-medium mb-2">
                    Password
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 bg-sky-50 border border-sky-200 rounded-xl text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-sky-500 transition"
                    placeholder="Enter password"
                    required
                  />
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-sky-500 to-blue-600 text-white font-semibold py-3 rounded-xl hover:from-sky-600 hover:to-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
                >
                  {loading ? 'Logging in...' : 'Login'}
                </button>
              </form>
            </div>

            {/* Demo Accounts */}
            <div className="bg-gradient-to-br from-sky-50 to-blue-50 rounded-2xl p-6 border border-sky-200">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Demo Accounts</h2>
              <p className="text-sm text-gray-600 mb-4">Click any account to auto-fill login</p>
              <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                {demoAccounts.map((demo) => (
                  <button
                    key={demo.username}
                    onClick={() => loginWithDemo(demo)}
                    className="bg-white hover:bg-sky-50 border border-sky-200 rounded-xl p-3 transition group text-left shadow-sm hover:shadow-md"
                  >
                    <div className="flex items-start justify-between mb-1">
                      <div className="font-semibold text-gray-800 text-sm">{demo.name}</div>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        demo.bank === 'SkyBank' ? 'bg-sky-100 text-sky-700' : 'bg-blue-100 text-blue-700'
                      }`}>
                        {demo.bank}
                      </span>
                    </div>
                    <div className="text-gray-600 text-xs mb-1">@{demo.username}</div>
                    <div className="text-sky-600 font-bold text-sm">{demo.balance}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


