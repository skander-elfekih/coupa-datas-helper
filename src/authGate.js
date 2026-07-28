import { createHash, timingSafeEqual } from 'node:crypto';

// Fixed-length hash so both sides of the comparison are always 32 bytes,
// avoiding both a length-mismatch throw and a variable-time string compare.
function hash(value) {
  return createHash('sha256').update(String(value ?? '')).digest();
}

export function verifyCredentials(webConfig, username, password) {
  const userMatch = timingSafeEqual(hash(username), hash(webConfig.adminUser));
  const passMatch = timingSafeEqual(hash(password), hash(webConfig.adminPassword));
  return userMatch && passMatch;
}
