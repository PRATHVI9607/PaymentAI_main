import crypto from 'crypto';

// RSA key generation and encryption utilities

export interface RSAKeyPair {
  publicKey: string;
  privateKey: string;
}

export interface SessionToken {
  token: string;
  userId: string;
  timestamp: number;
  expiresAt: number;
}

// Generate RSA key pair for a user or bank
export function generateRSAKeyPair(): RSAKeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
    },
  });

  return { publicKey, privateKey };
}

// Encrypt data with public key
export function encryptWithPublicKey(data: string, publicKey: string): string {
  const buffer = Buffer.from(data, 'utf8');
  const encrypted = crypto.publicEncrypt(
    {
      key: publicKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    buffer
  );
  return encrypted.toString('base64');
}

// Decrypt data with private key
export function decryptWithPrivateKey(encryptedData: string, privateKey: string): string {
  const buffer = Buffer.from(encryptedData, 'base64');
  const decrypted = crypto.privateDecrypt(
    {
      key: privateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    buffer
  );
  return decrypted.toString('utf8');
}

// Sign data with private key
export function signData(data: string, privateKey: string): string {
  const sign = crypto.createSign('SHA256');
  sign.update(data);
  sign.end();
  return sign.sign(privateKey, 'base64');
}

// Verify signature with public key
export function verifySignature(data: string, signature: string, publicKey: string): boolean {
  const verify = crypto.createVerify('SHA256');
  verify.update(data);
  verify.end();
  return verify.verify(publicKey, signature, 'base64');
}

// Generate JWT session token (stateless for Vercel)
export function generateSessionToken(userId: string): SessionToken {
  const timestamp = Date.now();
  const expiresAt = timestamp + 24 * 60 * 60 * 1000; // 24 hours
  
  // Create a simple JWT-like token: base64(userId:expiresAt:signature)
  const payload = `${userId}:${expiresAt}`;
  const secret = process.env.JWT_SECRET || 'paymentai-secret-key-change-in-production';
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const token = Buffer.from(`${payload}:${signature}`).toString('base64');

  return {
    token,
    userId,
    timestamp,
    expiresAt,
  };
}

// Validate JWT session token
export function validateSessionToken(token: SessionToken): boolean {
  return Date.now() < token.expiresAt;
}

// Decode and verify JWT token
export function decodeSessionToken(token: string): SessionToken | null {
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf-8');
    const [userId, expiresAtStr, signature] = decoded.split(':');
    
    if (!userId || !expiresAtStr || !signature) return null;
    
    // Verify signature
    const payload = `${userId}:${expiresAtStr}`;
    const secret = process.env.JWT_SECRET || 'paymentai-secret-key-change-in-production';
    const expectedSignature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    
    if (signature !== expectedSignature) return null;
    
    const expiresAt = parseInt(expiresAtStr);
    const timestamp = expiresAt - (24 * 60 * 60 * 1000);
    
    return { token, userId, timestamp, expiresAt };
  } catch (err) {
    return null;
  }
}

// Hash password
export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}
