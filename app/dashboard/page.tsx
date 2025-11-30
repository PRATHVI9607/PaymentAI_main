'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

interface User {
  id: string;
  username: string;
  fullName: string;
  balance: number;
  bankId: string;
  bankName: string;
  bankCode: string;
}

interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  rating: number;
}

interface Transaction {
  id: string;
  type: string;
  amount: number;
  description: string;
  timestamp: number;
  status: string;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface Log {
  id: string;
  timestamp: number;
  level: string;
  category: string;
  message: string;
}

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isRecording, setIsRecording] = useState(false);
  const [pendingTransfer, setPendingTransfer] = useState<any>(null);
  const [pendingPurchase, setPendingPurchase] = useState<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('sessionToken');
    
    if (!userData || !token) {
      router.push('/');
      return;
    }
    
    const parsedUser = JSON.parse(userData);
    setUser(parsedUser);
    setSessionToken(token);
    fetchProducts();
    fetchTransactions(parsedUser.id, token);
    fetchAllUsers();

    // Initialize speech recognition
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputMessage(transcript);
        setIsRecording(false);
      };

      recognitionRef.current.onerror = () => {
        setIsRecording(false);
      };

      recognitionRef.current.onend = () => {
        setIsRecording(false);
      };
    }

    // Poll balance every 2 seconds
    const interval = setInterval(() => {
      if (token) {
        fetchBalance(parsedUser.id, token);
        fetchTransactions(parsedUser.id, token);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [router]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchProducts = async () => {
    const res = await fetch('/api/products');
    const data = await res.json();
    setProducts(data);
  };

  const fetchBalance = async (userId: string, token: string) => {
    try {
      const res = await fetch(`/api/balance?userId=${userId}`);
      
      const data = await res.json();
      if (data.balance !== undefined && user) {
        setUser({ ...user, balance: data.balance });
        localStorage.setItem('user', JSON.stringify({ ...user, balance: data.balance }));
      }
    } catch (err) {
      console.error('Failed to fetch balance:', err);
    }
  };

  const fetchTransactions = async (userId: string, token: string) => {
    try {
      const res = await fetch(`/api/transactions?userId=${userId}`);
      
      const data = await res.json();
      setTransactions(data);
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    }
  };

  const fetchAllUsers = async () => {
    const res = await fetch('/api/users');
    const data = await res.json();
    setAllUsers(data.users);
  };

  const handleSessionExpired = () => {
    alert('Your session has expired. Please login again.');
    localStorage.removeItem('user');
    localStorage.removeItem('sessionToken');
    router.push('/');
  };

  const handleLogout = async () => {
    if (sessionToken) {
      try {
        await fetch('/api/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionToken }),
        });
      } catch (err) {
        console.error('Logout error:', err);
      }
    }
    localStorage.removeItem('user');
    localStorage.removeItem('sessionToken');
    router.push('/');
  };

  const toggleVoiceInput = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition not supported in this browser');
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      setIsRecording(true);
      recognitionRef.current.start();
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || !user || !sessionToken) {
      if (!sessionToken) {
        alert('No session token found. Please login again.');
        handleSessionExpired();
      }
      return;
    }

    const userMsg: Message = { role: 'user', content: inputMessage };
    setMessages((prev) => [...prev, userMsg]);
    const currentInput = inputMessage;
    setInputMessage('');
    setLoading(true);

    try {
      // Check if this is a confirmation response
      const isConfirmation = /^(yes|no)$/i.test(currentInput.trim());
      const isYes = /^yes$/i.test(currentInput.trim());
      const isNo = /^no$/i.test(currentInput.trim());
      
      // Handle "no" response - cancel pending actions
      if (isNo && (pendingTransfer || pendingPurchase)) {
        setPendingTransfer(null);
        setPendingPurchase(null);
        const cancelMsg: Message = {
          role: 'assistant',
          content: '❌ Action cancelled. How else can I help you?'
        };
        setMessages((prev) => [...prev, cancelMsg]);
        setLoading(false);
        return;
      }
      
      const res = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: currentInput,
          sessionToken,
          confirmTransfer: isYes && pendingTransfer !== null,
          pendingTransfer: pendingTransfer,
          confirmPurchase: isYes && pendingPurchase !== null,
          pendingPurchase: pendingPurchase,
        }),
      });

      if (res.status === 401) {
        handleSessionExpired();
        return;
      }

      const data = await res.json();
      
      // Handle transfer confirmation request
      if (data.requiresConfirmation && data.pendingTransfer) {
        setPendingTransfer(data.pendingTransfer);
        setPendingPurchase(null);
        // Display AI response + confirmation message
        const confirmMsg: Message = {
          role: 'assistant',
          content: data.response + (data.confirmationMessage || '')
        };
        setMessages((prev) => [...prev, confirmMsg]);
      } 
      // Handle purchase confirmation request
      else if (data.requiresConfirmation && data.pendingPurchase) {
        setPendingPurchase(data.pendingPurchase);
        setPendingTransfer(null);
        // Display AI response + confirmation message
        const confirmMsg: Message = {
          role: 'assistant',
          content: data.response + (data.confirmationMessage || '')
        };
        setMessages((prev) => [...prev, confirmMsg]);
      } 
      else {
        // Regular response
        const aiMsg: Message = { role: 'assistant', content: data.response };
        setMessages((prev) => [...prev, aiMsg]);
        setPendingTransfer(null);
        setPendingPurchase(null);

        if (data.purchase || data.transfer) {
          await fetchBalance(user.id, sessionToken);
          await fetchTransactions(user.id, sessionToken);
        }
      }
    } catch (err) {
      const errorMsg: Message = {
        role: 'assistant',
        content: 'Sorry, I encountered an error.',
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 to-blue-100 flex">
      {/* Sidebar */}
      <div className="w-64 bg-white shadow-xl border-r border-sky-200">
        <div className="p-6 bg-gradient-to-r from-sky-500 to-blue-600">
          <h1 className="text-2xl font-bold text-white mb-1">PaymentAI</h1>
          <p className="text-sky-100 text-sm">AI Banking Platform</p>
        </div>

        <div className="p-4">
          <div className="bg-gradient-to-r from-sky-50 to-blue-50 rounded-xl p-4 mb-6 border border-sky-200">
            <div className="text-xs text-gray-600 mb-1">Account</div>
            <div className="font-semibold text-gray-800">{user.fullName}</div>
            <div className="text-sm text-gray-600">@{user.username}</div>
            <div className="mt-3 pt-3 border-t border-sky-200">
              <div className="text-xs text-gray-600">Balance</div>
              <div className="text-2xl font-bold text-sky-600">${user.balance}</div>
            </div>
            <div className="mt-2">
              <span className="text-xs bg-sky-100 text-sky-700 px-2 py-1 rounded-full">
                {user.bankName}
              </span>
            </div>
          </div>

          <nav className="space-y-2">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full text-left px-4 py-3 rounded-lg transition ${
                activeTab === 'dashboard'
                  ? 'bg-sky-100 text-sky-700 font-semibold'
                  : 'text-gray-700 hover:bg-sky-50'
              }`}
            >
              📊 Dashboard
            </button>
            <button
              onClick={() => setActiveTab('products')}
              className={`w-full text-left px-4 py-3 rounded-lg transition ${
                activeTab === 'products'
                  ? 'bg-sky-100 text-sky-700 font-semibold'
                  : 'text-gray-700 hover:bg-sky-50'
              }`}
            >
              🛍️ Products
            </button>
            <button
              onClick={() => setActiveTab('transactions')}
              className={`w-full text-left px-4 py-3 rounded-lg transition ${
                activeTab === 'transactions'
                  ? 'bg-sky-100 text-sky-700 font-semibold'
                  : 'text-gray-700 hover:bg-sky-50'
              }`}
            >
              📜 Transactions
            </button>
            <button
              onClick={() => setActiveTab('users')}
              className={`w-full text-left px-4 py-3 rounded-lg transition ${
                activeTab === 'users'
                  ? 'bg-sky-100 text-sky-700 font-semibold'
                  : 'text-gray-700 hover:bg-sky-50'
              }`}
            >
              👥 All Users
            </button>
            <button
              onClick={() => setActiveTab('ai')}
              className={`w-full text-left px-4 py-3 rounded-lg transition ${
                activeTab === 'ai'
                  ? 'bg-sky-100 text-sky-700 font-semibold'
                  : 'text-gray-700 hover:bg-sky-50'
              }`}
            >
              🤖 AI Assistant
            </button>
          </nav>

          <button
            onClick={handleLogout}
            className="w-full mt-6 bg-red-500 text-white px-4 py-3 rounded-lg hover:bg-red-600 transition font-semibold"
          >
            🚪 Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-8">
          {/* Dashboard Tab */}
          {activeTab === 'dashboard' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-800 mb-6">Dashboard</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-white rounded-xl shadow-lg p-6 border border-sky-100">
                  <div className="text-sky-600 text-sm font-medium mb-2">Current Balance</div>
                  <div className="text-3xl font-bold text-gray-800">${user.balance}</div>
                  <div className="text-sm text-gray-500 mt-2">{user.bankName} ({user.bankCode})</div>
                </div>
                <div className="bg-white rounded-xl shadow-lg p-6 border border-sky-100">
                  <div className="text-sky-600 text-sm font-medium mb-2">Total Transactions</div>
                  <div className="text-3xl font-bold text-gray-800">{transactions.length}</div>
                  <div className="text-sm text-gray-500 mt-2">All time</div>
                </div>
                <div className="bg-white rounded-xl shadow-lg p-6 border border-sky-100">
                  <div className="text-sky-600 text-sm font-medium mb-2">Products Available</div>
                  <div className="text-3xl font-bold text-gray-800">{products.length}</div>
                  <div className="text-sm text-gray-500 mt-2">Ready to purchase</div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-lg p-6 border border-sky-100">
                <h3 className="text-xl font-bold text-gray-800 mb-4">Recent Transactions</h3>
                <div className="space-y-2">
                  {transactions.slice(0, 5).map((tx) => (
                    <div key={tx.id} className="flex justify-between items-center border-b border-gray-100 pb-2">
                      <div>
                        <p className="text-sm font-medium text-gray-800">{tx.description}</p>
                        <p className="text-xs text-gray-500">{new Date(tx.timestamp).toLocaleString()}</p>
                      </div>
                      <div className="text-right">
                        <div className={`font-semibold ${tx.amount < 0 ? 'text-red-600' : 'text-green-600'}`}>
                          {tx.amount < 0 ? '-' : '+'}${Math.abs(tx.amount)}
                        </div>
                        <div className={`text-xs px-2 py-1 rounded-full inline-block mt-1 ${
                          tx.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                        }`}>
                          {tx.status}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Products Tab */}
          {activeTab === 'products' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-800 mb-6">Products</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((product) => (
                  <div key={product.id} className="bg-white rounded-xl shadow-lg p-6 border border-sky-100 hover:shadow-xl transition">
                    <h3 className="font-bold text-gray-800 text-lg mb-2">{product.name}</h3>
                    <p className="text-sm text-gray-600 mb-3">{product.description}</p>
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-yellow-500">⭐</span>
                      <span className="text-sm font-medium text-gray-700">{product.rating}/5</span>
                      <span className="text-xs bg-sky-100 text-sky-700 px-2 py-1 rounded ml-auto">{product.category}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-2xl font-bold text-sky-600">${product.price}</span>
                      <button className="bg-sky-500 text-white px-4 py-2 rounded-lg hover:bg-sky-600 transition text-sm font-semibold">
                        Buy Now
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Transactions Tab */}
          {activeTab === 'transactions' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-800 mb-6">Transaction History</h2>
              <div className="bg-white rounded-xl shadow-lg p-6 border border-sky-100">
                <div className="space-y-3">
                  {transactions.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">No transactions yet</p>
                  ) : (
                    transactions.map((tx) => (
                      <div key={tx.id} className="flex justify-between items-center border border-sky-100 rounded-lg p-4 hover:bg-sky-50 transition">
                        <div className="flex-1">
                          <p className="font-medium text-gray-800">{tx.description}</p>
                          <p className="text-sm text-gray-500">{new Date(tx.timestamp).toLocaleString()}</p>
                          <p className="text-xs text-gray-400 mt-1">ID: {tx.id}</p>
                        </div>
                        <div className="text-right ml-4">
                          <div className={`text-xl font-bold ${tx.amount < 0 ? 'text-red-600' : 'text-green-600'}`}>
                            {tx.amount < 0 ? '-' : '+'}${Math.abs(tx.amount)}
                          </div>
                          <div className={`text-xs px-2 py-1 rounded-full inline-block mt-1 ${
                            tx.status === 'completed' ? 'bg-green-100 text-green-700' :
                            tx.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {tx.status}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Users Tab */}
          {activeTab === 'users' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-800 mb-6">All Users</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {allUsers.map((u) => (
                  <div key={u.id} className="bg-white rounded-xl shadow-lg p-5 border border-sky-100">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-bold text-gray-800">{u.fullName}</h3>
                        <p className="text-sm text-gray-600">@{u.username}</p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        u.bankId === 'bank_a' ? 'bg-sky-100 text-sky-700' : 'bg-blue-100 text-blue-700'
                      }`}>
                        {u.bankId === 'bank_a' ? 'SkyBank' : 'CloudBank'}
                      </span>
                    </div>
                    <div className="text-2xl font-bold text-sky-600">${u.balance}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Assistant Tab */}
          {activeTab === 'ai' && (
            <div>
              <h2 className="text-3xl font-bold text-gray-800 mb-6">AI Shopping Assistant</h2>
              <div className="bg-white rounded-xl shadow-lg p-6 border border-sky-100 h-[calc(100vh-200px)] flex flex-col">
                <div className="flex-1 overflow-y-auto space-y-4 mb-4">
                  {messages.length === 0 && (
                    <div className="text-center text-gray-500 mt-12">
                      <div className="text-6xl mb-4">🤖</div>
                      <p className="text-lg font-medium">Hi! I'm your AI assistant.</p>
                      <p className="mt-2">I can help you:</p>
                      <ul className="text-sm mt-3 space-y-1">
                        <li>✅ Find and purchase products (cheap or premium)</li>
                        <li>✅ Transfer money to other users</li>
                        <li>✅ Get product recommendations</li>
                        <li>✅ Check your balance</li>
                      </ul>
                    </div>
                  )}
                  {messages.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[70%] rounded-2xl px-5 py-3 ${
                        msg.role === 'user'
                          ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white'
                          : 'bg-gray-100 text-gray-800 border border-gray-200'
                      }`}>
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-gray-100 text-gray-800 rounded-2xl px-5 py-3 border border-gray-200">
                        Thinking...
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                    placeholder="Ask me anything..."
                    className="flex-1 px-4 py-3 bg-sky-50 border border-sky-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-gray-800"
                    disabled={loading}
                  />
                  <button
                    onClick={toggleVoiceInput}
                    className={`px-5 py-3 rounded-lg transition font-bold ${
                      isRecording
                        ? 'bg-red-500 text-white animate-pulse'
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    🎤
                  </button>
                  <button
                    onClick={sendMessage}
                    disabled={loading}
                    className="bg-gradient-to-r from-sky-500 to-blue-600 text-white px-8 py-3 rounded-lg hover:from-sky-600 hover:to-blue-700 transition disabled:opacity-50 font-bold"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
