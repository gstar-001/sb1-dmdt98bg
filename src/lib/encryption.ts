const PRIVATE_KEY_STORAGE = 'eph_private_key';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function generateKeyPair(): Promise<{ publicKeyB64: string; privateKeyB64: string }> {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey']
  );

  const publicKeyBuffer = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  const privateKeyBuffer = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

  return {
    publicKeyB64: arrayBufferToBase64(publicKeyBuffer),
    privateKeyB64: arrayBufferToBase64(privateKeyBuffer),
  };
}

export function storePrivateKey(privateKeyB64: string): void {
  localStorage.setItem(PRIVATE_KEY_STORAGE, privateKeyB64);
}

export function getStoredPrivateKey(): string | null {
  return localStorage.getItem(PRIVATE_KEY_STORAGE);
}

export function clearPrivateKey(): void {
  localStorage.removeItem(PRIVATE_KEY_STORAGE);
}

async function importPrivateKey(privateKeyB64: string): Promise<CryptoKey> {
  const keyBuffer = base64ToArrayBuffer(privateKeyB64);
  return crypto.subtle.importKey('pkcs8', keyBuffer, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
}

async function importPublicKey(publicKeyB64: string): Promise<CryptoKey> {
  const keyBuffer = base64ToArrayBuffer(publicKeyB64);
  return crypto.subtle.importKey('spki', keyBuffer, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
}

async function deriveSharedKey(myPrivateKeyB64: string, theirPublicKeyB64: string): Promise<CryptoKey> {
  const privateKey = await importPrivateKey(myPrivateKeyB64);
  const publicKey = await importPublicKey(theirPublicKeyB64);

  return crypto.subtle.deriveKey(
    { name: 'ECDH', public: publicKey },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptMessage(
  plaintext: string,
  myPrivateKeyB64: string,
  theirPublicKeyB64: string
): Promise<{ ciphertext: string; iv: string }> {
  const sharedKey = await deriveSharedKey(myPrivateKeyB64, theirPublicKeyB64);
  const ivBytes = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivBytes }, sharedKey, encoded);

  return {
    ciphertext: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(ivBytes.buffer),
  };
}

export async function decryptMessage(
  ciphertext: string,
  iv: string,
  myPrivateKeyB64: string,
  theirPublicKeyB64: string
): Promise<string> {
  const sharedKey = await deriveSharedKey(myPrivateKeyB64, theirPublicKeyB64);
  const ivBuffer = base64ToArrayBuffer(iv);
  const ciphertextBuffer = base64ToArrayBuffer(ciphertext);

  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBuffer }, sharedKey, ciphertextBuffer);

  return new TextDecoder().decode(decrypted);
}
