import crypto from 'crypto';

/**
 * Generate a real SHA-256 hash for a message.
 * This creates a tamper-proof fingerprint of the message content.
 */
export const hashMessage = (senderId: string, content: string, timestamp: number): string => {
  const data = `${senderId}:${content}:${timestamp}`;
  const hash = crypto.createHash('sha256').update(data).digest('hex');
  return hash;
};

/**
 * Verify message integrity by regenerating and comparing the hash.
 * Returns true if the stored hash matches the recomputed hash.
 */
export const verifyMessageHash = (senderId: string, content: string, timestamp: number, storedHash: string): boolean => {
  const recomputedHash = hashMessage(senderId, content, timestamp);
  return recomputedHash === storedHash;
};
