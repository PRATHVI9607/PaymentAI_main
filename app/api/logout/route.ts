import { NextRequest, NextResponse } from 'next/server';
import { revokeToken, addLog } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { sessionToken } = await req.json();

    if (!sessionToken) {
      return NextResponse.json(
        { error: 'Session token required' },
        { status: 400 }
      );
    }

    revokeToken(sessionToken);
    addLog('success', 'logout', 'User logged out successfully');

    return NextResponse.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    addLog('error', 'logout', 'Internal server error', { error });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
