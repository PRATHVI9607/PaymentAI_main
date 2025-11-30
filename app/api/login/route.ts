import { NextRequest, NextResponse } from 'next/server';
import { findUserByUsername, findBankById, addLog, createSessionToken } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    addLog('info', 'login', 'Login attempt', { username });

    if (!username || !password) {
      addLog('warn', 'login', 'Missing credentials', { username });
      return NextResponse.json(
        { error: 'Username and password required' },
        { status: 400 }
      );
    }

    const user = findUserByUsername(username);

    if (!user || user.password !== password) {
      addLog('error', 'login', 'Invalid credentials', { username });
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    const bank = findBankById(user.bankId);

    // Create session token
    const sessionToken = createSessionToken(user.id);

    addLog('success', 'login', `User ${username} logged in successfully with token`);

    // Return user without password and private key
    return NextResponse.json({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      balance: user.balance,
      bankId: user.bankId,
      bankName: bank?.name || 'Unknown',
      bankCode: bank?.code || '',
      sessionToken: sessionToken.token,
    });
  } catch (error) {
    console.error('Login error:', error);
    addLog('error', 'login', 'Internal server error', { error });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
