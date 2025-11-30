import { 
  findUserById, 
  findBankById, 
  updateUserBalance, 
  addTransaction, 
  addLog,
  User 
} from './db';
import { signData, verifySignature, encryptWithPublicKey, decryptWithPrivateKey } from './crypto';

interface GatewayResult {
  success: boolean;
  message: string;
  logs: string[];
  transactionId?: string;
}

/**
 * Payment Gateway - Authorizes transfer with RSA authentication
 * 1. Encrypts transaction data with recipient's public key
 * 2. Signs transaction with sender's private key
 * 3. Authorizes in sender's bank (verifies signature with sender's public key)
 * 4. Authorizes in recipient's bank (decrypts with recipient's private key)
 * 5. Both banks sign the transaction with their private keys
 */
export async function processPaymentGateway(
  senderId: string,
  recipientId: string,
  amount: number,
  sessionToken?: string
): Promise<GatewayResult> {
  const logs: string[] = [];
  const startTime = Date.now();

  addLog('info', 'gateway', `Payment gateway initiated: $${amount} from ${senderId} to ${recipientId}`);
  logs.push(`[${new Date().toISOString()}] Gateway initiated with RSA authentication`);

  try {
    // Step 1: Validate sender
    logs.push(`[${new Date().toISOString()}] Validating sender...`);
    const sender = findUserById(senderId);
    if (!sender) {
      const error = 'Sender not found';
      addLog('error', 'gateway', error, { senderId });
      logs.push(`[${new Date().toISOString()}] ERROR: ${error}`);
      return { success: false, message: error, logs };
    }
    logs.push(`[${new Date().toISOString()}] Sender validated: ${sender.username} (${sender.fullName})`);

    // Step 2: Validate recipient
    logs.push(`[${new Date().toISOString()}] Validating recipient...`);
    const recipient = findUserById(recipientId);
    if (!recipient) {
      const error = 'Recipient not found';
      addLog('error', 'gateway', error, { recipientId });
      logs.push(`[${new Date().toISOString()}] ERROR: ${error}`);
      return { success: false, message: error, logs };
    }
    logs.push(`[${new Date().toISOString()}] Recipient validated: ${recipient.username} (${recipient.fullName})`);

    // Step 3: Get sender's bank
    const senderBank = findBankById(sender.bankId);
    if (!senderBank) {
      const error = 'Sender bank not found';
      addLog('error', 'gateway', error, { bankId: sender.bankId });
      logs.push(`[${new Date().toISOString()}] ERROR: ${error}`);
      return { success: false, message: error, logs };
    }
    logs.push(`[${new Date().toISOString()}] Sender bank: ${senderBank.name} (${senderBank.code})`);

    // Step 4: Get recipient's bank
    const recipientBank = findBankById(recipient.bankId);
    if (!recipientBank) {
      const error = 'Recipient bank not found';
      addLog('error', 'gateway', error, { bankId: recipient.bankId });
      logs.push(`[${new Date().toISOString()}] ERROR: ${error}`);
      return { success: false, message: error, logs };
    }
    logs.push(`[${new Date().toISOString()}] Recipient bank: ${recipientBank.name} (${recipientBank.code})`);

    // Step 5: Create transaction data
    const transactionData = JSON.stringify({
      from: sender.id,
      to: recipient.id,
      amount,
      timestamp: Date.now(),
    });
    logs.push(`[${new Date().toISOString()}] Transaction data created`);

    // Step 6: Sender signs transaction with their private key
    logs.push(`[${new Date().toISOString()}] Signing transaction with sender's private key...`);
    const senderSignature = signData(transactionData, sender.privateKey);
    logs.push(`[${new Date().toISOString()}] Transaction signed by sender`);

    // Step 7: Encrypt transaction data with recipient's public key
    logs.push(`[${new Date().toISOString()}] Encrypting transaction data...`);
    const encryptedData = encryptWithPublicKey(transactionData, recipient.publicKey);
    logs.push(`[${new Date().toISOString()}] Transaction data encrypted`);

    // Step 8: Sender's bank verifies sender's signature
    logs.push(`[${new Date().toISOString()}] ${senderBank.name} verifying sender's signature...`);
    await sleep(200);
    const senderVerified = verifySignature(transactionData, senderSignature, sender.publicKey);
    if (!senderVerified) {
      const error = 'Sender signature verification failed';
      addLog('error', 'gateway', error);
      logs.push(`[${new Date().toISOString()}] ${senderBank.name} REJECTED: ${error}`);
      return { success: false, message: error, logs };
    }
    logs.push(`[${new Date().toISOString()}] ${senderBank.name} VERIFIED sender's signature ✓`);

    // Step 9: Check balance in sender's bank
    logs.push(`[${new Date().toISOString()}] ${senderBank.name} checking balance...`);
    await sleep(200);
    
    if (sender.balance < amount) {
      const error = 'Insufficient funds';
      addLog('error', 'gateway', error, { senderId, balance: sender.balance, amount });
      logs.push(`[${new Date().toISOString()}] ${senderBank.name} DECLINED: ${error}`);
      return { success: false, message: error, logs };
    }
    
    logs.push(`[${new Date().toISOString()}] ${senderBank.name} AUTHORIZED: Debit $${amount} ✓`);
    addLog('success', 'gateway', `${senderBank.name} authorized debit`, { amount });

    // Step 10: Sender's bank signs authorization
    logs.push(`[${new Date().toISOString()}] ${senderBank.name} signing authorization...`);
    const senderBankSignature = signData(transactionData, senderBank.privateKey);
    logs.push(`[${new Date().toISOString()}] ${senderBank.name} authorization signed ✓`);

    // Step 11: Debit sender's account
    logs.push(`[${new Date().toISOString()}] Debiting sender's account...`);
    const newSenderBalance = sender.balance - amount;
    updateUserBalance(sender.id, newSenderBalance);
    logs.push(`[${new Date().toISOString()}] Sender balance updated: $${sender.balance} → $${newSenderBalance} ✓`);

    // Step 12: Recipient's bank decrypts transaction data
    logs.push(`[${new Date().toISOString()}] ${recipientBank.name} decrypting transaction data...`);
    await sleep(200);
    const decryptedData = decryptWithPrivateKey(encryptedData, recipient.privateKey);
    logs.push(`[${new Date().toISOString()}] ${recipientBank.name} decrypted transaction data ✓`);

    // Step 13: Recipient's bank verifies sender bank's signature
    logs.push(`[${new Date().toISOString()}] ${recipientBank.name} verifying ${senderBank.name}'s signature...`);
    const bankVerified = verifySignature(transactionData, senderBankSignature, senderBank.publicKey);
    if (!bankVerified) {
      const error = 'Bank signature verification failed';
      addLog('error', 'gateway', error);
      logs.push(`[${new Date().toISOString()}] ${recipientBank.name} REJECTED: ${error}`);
      return { success: false, message: error, logs };
    }
    logs.push(`[${new Date().toISOString()}] ${recipientBank.name} VERIFIED ${senderBank.name}'s signature ✓`);

    // Step 14: Recipient's bank authorizes credit
    logs.push(`[${new Date().toISOString()}] ${recipientBank.name} authorizing credit...`);
    await sleep(200);
    logs.push(`[${new Date().toISOString()}] ${recipientBank.name} AUTHORIZED: Credit $${amount} ✓`);
    addLog('success', 'gateway', `${recipientBank.name} authorized credit`, { amount });

    // Step 15: Recipient's bank signs authorization
    logs.push(`[${new Date().toISOString()}] ${recipientBank.name} signing authorization...`);
    const recipientBankSignature = signData(transactionData, recipientBank.privateKey);
    logs.push(`[${new Date().toISOString()}] ${recipientBank.name} authorization signed ✓`);

    // Step 16: Credit recipient's account
    logs.push(`[${new Date().toISOString()}] Crediting recipient's account...`);
    const newRecipientBalance = recipient.balance + amount;
    updateUserBalance(recipient.id, newRecipientBalance);
    logs.push(`[${new Date().toISOString()}] Recipient balance updated: $${recipient.balance} → $${newRecipientBalance} ✓`);

    // Step 17: Record transactions with RSA signatures
    const senderTx = addTransaction({
      userId: sender.id,
      type: 'transfer_sent',
      amount: -amount,
      description: `Transfer to ${recipient.username} (${recipient.fullName})`,
      timestamp: Date.now(),
      recipient: recipient.username,
      status: 'completed',
      gatewayLog: logs,
      rsaSignature: senderBankSignature,
    });

    addTransaction({
      userId: recipient.id,
      type: 'transfer_received',
      amount: amount,
      description: `Transfer from ${sender.username} (${sender.fullName})`,
      timestamp: Date.now(),
      recipient: sender.username,
      status: 'completed',
      gatewayLog: logs,
      rsaSignature: recipientBankSignature,
    });

    const duration = Date.now() - startTime;
    logs.push(`[${new Date().toISOString()}] ✅ Transaction completed successfully with RSA authentication in ${duration}ms`);
    addLog('success', 'gateway', `Payment gateway completed with RSA auth in ${duration}ms`, {
      transactionId: senderTx.id,
      amount,
      sender: sender.username,
      recipient: recipient.username,
    });

    return {
      success: true,
      message: `Successfully transferred $${amount} from ${sender.username} to ${recipient.username}`,
      logs,
      transactionId: senderTx.id,
    };
  } catch (error: any) {
    const errorMsg = error.message || 'Gateway error';
    addLog('error', 'gateway', `Payment gateway failed: ${errorMsg}`, { error });
    logs.push(`[${new Date().toISOString()}] ❌ FATAL ERROR: ${errorMsg}`);
    return { success: false, message: errorMsg, logs };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
