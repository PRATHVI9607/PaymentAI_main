// In-memory database for PaymentAI

import { generateRSAKeyPair, SessionToken } from './crypto';

export interface User {
  id: string;
  username: string;
  password: string;
  balance: number;
  bankId: string;
  fullName: string;
  publicKey: string;
  privateKey: string;
}

export interface Bank {
  id: string;
  name: string;
  code: string;
  publicKey: string;
  privateKey: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  rating: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: 'purchase' | 'transfer_sent' | 'transfer_received';
  amount: number;
  description: string;
  timestamp: number;
  recipient?: string;
  status: 'pending' | 'authorized' | 'completed' | 'failed';
  gatewayLog?: string[];
  rsaSignature?: string;
}

export interface Log {
  id: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'success';
  category: string;
  message: string;
  data?: any;
}

// Active session tokens
export const sessionTokens: Map<string, SessionToken> = new Map();

// Generate RSA keys for banks
const bankAKeys = generateRSAKeyPair();
const bankBKeys = generateRSAKeyPair();

// Banks
export const banks: Bank[] = [
  { id: 'bank_a', name: 'SkyBank', code: 'SKY', publicKey: bankAKeys.publicKey, privateKey: bankAKeys.privateKey },
  { id: 'bank_b', name: 'CloudBank', code: 'CLD', publicKey: bankBKeys.publicKey, privateKey: bankBKeys.privateKey },
];

// Generate RSA keys for each user
const userKeys = Array.from({ length: 10 }, () => generateRSAKeyPair());

// 10 users across 2 banks
export const users: User[] = [
  // SkyBank users
  { id: '1', username: 'alice', password: 'alice123', balance: 5000, bankId: 'bank_a', fullName: 'Alice Johnson', publicKey: userKeys[0].publicKey, privateKey: userKeys[0].privateKey },
  { id: '2', username: 'bob', password: 'bob123', balance: 3000, bankId: 'bank_a', fullName: 'Bob Smith', publicKey: userKeys[1].publicKey, privateKey: userKeys[1].privateKey },
  { id: '3', username: 'carol', password: 'carol123', balance: 8000, bankId: 'bank_a', fullName: 'Carol Williams', publicKey: userKeys[2].publicKey, privateKey: userKeys[2].privateKey },
  { id: '4', username: 'david', password: 'david123', balance: 4500, bankId: 'bank_a', fullName: 'David Brown', publicKey: userKeys[3].publicKey, privateKey: userKeys[3].privateKey },
  { id: '5', username: 'emma', password: 'emma123', balance: 6200, bankId: 'bank_a', fullName: 'Emma Davis', publicKey: userKeys[4].publicKey, privateKey: userKeys[4].privateKey },
  
  // CloudBank users
  { id: '6', username: 'frank', password: 'frank123', balance: 7800, bankId: 'bank_b', fullName: 'Frank Miller', publicKey: userKeys[5].publicKey, privateKey: userKeys[5].privateKey },
  { id: '7', username: 'grace', password: 'grace123', balance: 5500, bankId: 'bank_b', fullName: 'Grace Wilson', publicKey: userKeys[6].publicKey, privateKey: userKeys[6].privateKey },
  { id: '8', username: 'henry', password: 'henry123', balance: 4200, bankId: 'bank_b', fullName: 'Henry Moore', publicKey: userKeys[7].publicKey, privateKey: userKeys[7].privateKey },
  { id: '9', username: 'iris', password: 'iris123', balance: 9100, bankId: 'bank_b', fullName: 'Iris Taylor', publicKey: userKeys[8].publicKey, privateKey: userKeys[8].privateKey },
  { id: '10', username: 'jack', password: 'jack123', balance: 3800, bankId: 'bank_b', fullName: 'Jack Anderson', publicKey: userKeys[9].publicKey, privateKey: userKeys[9].privateKey },
];

// Product catalog (10 items including laptops)
export const products: Product[] = [
  { id: '1', name: 'iPhone 15 Pro', price: 999, category: 'phone', description: 'Latest iPhone with A17 Pro chip', rating: 4.8 },
  { id: '2', name: 'Samsung Galaxy S24', price: 899, category: 'phone', description: 'Flagship Android phone', rating: 4.7 },
  { id: '3', name: 'MacBook Pro 14"', price: 1999, category: 'laptop', description: 'M3 chip, 16GB RAM', rating: 4.9 },
  { id: '4', name: 'Dell XPS 13', price: 1299, category: 'laptop', description: 'Intel Ultra 7, 13.4" display', rating: 4.6 },
  { id: '5', name: 'HP Spectre x360', price: 1599, category: 'laptop', description: '2-in-1 convertible laptop', rating: 4.5 },
  { id: '6', name: 'Lenovo ThinkPad X1', price: 1799, category: 'laptop', description: 'Business laptop with vPro', rating: 4.7 },
  { id: '7', name: 'ASUS ROG Zephyrus', price: 2499, category: 'laptop', description: 'Gaming laptop, RTX 4080', rating: 4.8 },
  { id: '8', name: 'AirPods Pro', price: 249, category: 'accessory', description: 'Active noise cancellation', rating: 4.6 },
  { id: '9', name: 'Sony WH-1000XM5', price: 399, category: 'accessory', description: 'Premium headphones', rating: 4.7 },
  { id: '10', name: 'Apple Watch Ultra 2', price: 799, category: 'accessory', description: 'Titanium case, GPS', rating: 4.8 },
];

// Transactions log
export const transactions: Transaction[] = [];

// System logs
export const logs: Log[] = [];

// Helper functions
export function findUserByUsername(username: string): User | undefined {
  return users.find(u => u.username.toLowerCase() === username.toLowerCase());
}

export function findUserById(id: string): User | undefined {
  return users.find(u => u.id === id);
}

export function findBankById(bankId: string): Bank | undefined {
  return banks.find(b => b.id === bankId);
}

export function updateUserBalance(userId: string, newBalance: number): void {
  const user = findUserById(userId);
  if (user) {
    user.balance = newBalance;
    addLog('info', 'balance', `Balance updated for ${user.username}: $${newBalance}`, { userId, newBalance });
  }
}

export function addTransaction(tx: Omit<Transaction, 'id'>): Transaction {
  const newTx: Transaction = {
    ...tx,
    id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    status: tx.status || 'completed',
    gatewayLog: tx.gatewayLog || [],
  };
  transactions.push(newTx);
  addLog('success', 'transaction', `Transaction created: ${newTx.description}`, newTx);
  return newTx;
}

export function getUserTransactions(userId: string): Transaction[] {
  return transactions.filter(tx => tx.userId === userId).sort((a, b) => b.timestamp - a.timestamp);
}

export function addLog(level: Log['level'], category: string, message: string, data?: any): void {
  const log: Log = {
    id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    timestamp: Date.now(),
    level,
    category,
    message,
    data,
  };
  logs.push(log);
  console.log(`[${level.toUpperCase()}] [${category}] ${message}`, data || '');
}

export function getLogs(limit: number = 50): Log[] {
  return logs.slice(-limit).reverse();
}

export function getAllUsers(): User[] {
  return users.map(u => ({ ...u, password: '***', privateKey: '***' }));
}

// Session token management
export function createSessionToken(userId: string): SessionToken {
  const { generateSessionToken } = require('./crypto');
  const token = generateSessionToken(userId);
  sessionTokens.set(token.token, token);
  addLog('success', 'auth', `Session token created for user ${userId}`);
  return token;
}

export function validateToken(token: string): SessionToken | null {
  const sessionToken = sessionTokens.get(token);
  if (!sessionToken) {
    addLog('warn', 'auth', 'Invalid token');
    return null;
  }
  
  const { validateSessionToken } = require('./crypto');
  if (!validateSessionToken(sessionToken)) {
    sessionTokens.delete(token);
    addLog('warn', 'auth', 'Token expired');
    return null;
  }
  
  return sessionToken;
}

export function revokeToken(token: string): void {
  sessionTokens.delete(token);
  addLog('info', 'auth', 'Session token revoked');
}

export function getUserByToken(token: string): User | null {
  const sessionToken = validateToken(token);
  if (!sessionToken) return null;
  return findUserById(sessionToken.userId) || null;
}
