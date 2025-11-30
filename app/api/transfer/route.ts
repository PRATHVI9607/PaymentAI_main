import { NextRequest, NextResponse } from 'next/server';
import { getUserByToken, findUserByUsername, addLog } from '@/lib/db';
import { processPaymentGateway } from '@/lib/gateway';

export async function POST(req: NextRequest) {
  try {
    const { sessionToken, recipientUsername, amount } = await req.json();

    addLog('info', 'transfer', 'Transfer request received', { recipientUsername, amount });

    // Validate session token
    if (!sessionToken) {
      addLog('error', 'transfer', 'No session token provided');
      return NextResponse.json(
        { error: 'Authentication required. Please login again.' },
        { status: 401 }
      );
    }

    const sender = getUserByToken(sessionToken);
    if (!sender) {
      addLog('error', 'transfer', 'Invalid or expired session token');
      return NextResponse.json(
        { error: 'Invalid or expired session. Please login again.' },
        { status: 401 }
      );
    }

    if (!recipientUsername || !amount) {
      addLog('warn', 'transfer', 'Missing required fields', { recipientUsername, amount });
      return NextResponse.json(
        { error: 'recipientUsername and amount required' },
        { status: 400 }
      );
    }

    if (amount <= 0) {
      addLog('warn', 'transfer', 'Invalid amount', { amount });
      return NextResponse.json(
        { error: 'Amount must be positive' },
        { status: 400 }
      );
    }

    const recipient = findUserByUsername(recipientUsername);
    if (!recipient) {
      addLog('error', 'transfer', 'Recipient not found', { recipientUsername });
      return NextResponse.json(
        { error: 'Recipient not found' },
        { status: 404 }
      );
    }

    if (sender.id === recipient.id) {
      addLog('warn', 'transfer', 'Cannot transfer to self', { userId: sender.id });
      return NextResponse.json(
        { error: 'Cannot transfer to yourself' },
        { status: 400 }
      );
    }

    // Process through payment gateway with RSA authentication
    const result = await processPaymentGateway(sender.id, recipient.id, amount, sessionToken);

    if (!result.success) {
      return NextResponse.json(
        { error: result.message, logs: result.logs },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message,
      logs: result.logs,
      transactionId: result.transactionId,
      newBalance: sender.balance,
    });
  } catch (error) {
    console.error('Transfer error:', error);
    addLog('error', 'transfer', 'Internal server error', { error });
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
