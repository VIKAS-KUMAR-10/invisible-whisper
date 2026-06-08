(function () {
let webCrypto;
let getSalt;
let getDerivedKey;
let CError;

if (typeof window !== 'undefined') {
  webCrypto = window.crypto;
  getSalt = window.KeyManager.generateSalt;
  getDerivedKey = window.KeyManager.deriveKey;
  CError = window.CryptoError;
} else {
  webCrypto = require('crypto').webcrypto;
  const keyManager = require('./keyManager');
  getSalt = keyManager.generateSalt;
  getDerivedKey = keyManager.deriveKey;
  CError = require('../errors').CryptoError;
}

/**
 * Encrypts a plaintext string or Uint8Array using AES-256-GCM.
 * @param {string|Uint8Array} plaintext 
 * @param {string} password 
 * @returns {Promise<Uint8Array>} [IV(12) | Salt(16) | Ciphertext]
 */
async function encrypt(plaintext, password) {
  try {
    let plaintextBytes;
    if (typeof plaintext === 'string') {
      plaintextBytes = new TextEncoder().encode(plaintext);
    } else {
      plaintextBytes = plaintext;
    }

    const salt = getSalt();
    const key = await getDerivedKey(password, salt);
    const iv = webCrypto.getRandomValues(new Uint8Array(12));

    const ciphertext = await webCrypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      key,
      plaintextBytes
    );

    const ciphertextBytes = new Uint8Array(ciphertext);
    const result = new Uint8Array(iv.length + salt.length + ciphertextBytes.length);

    result.set(iv, 0);
    result.set(salt, iv.length);
    result.set(ciphertextBytes, iv.length + salt.length);

    return result;
  } catch (error) {
    throw new CError('Encryption failed: ' + error.message);
  }
}

/**
 * Decrypts encrypted bytes back to raw plaintext bytes.
 * @param {Uint8Array} encryptedBytes [IV(12) | Salt(16) | Ciphertext]
 * @param {string} password 
 * @returns {Promise<Uint8Array>}
 */
async function decryptToBytes(encryptedBytes, password) {
  if (!encryptedBytes || encryptedBytes.length < 28) {
    throw new CError('Decryption failed. Invalid encrypted data size.');
  }

  try {
    const iv = encryptedBytes.slice(0, 12);
    const salt = encryptedBytes.slice(12, 28);
    const ciphertext = encryptedBytes.slice(28);

    const key = await getDerivedKey(password, salt);

    const decrypted = await webCrypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      key,
      ciphertext
    );

    return new Uint8Array(decrypted);
  } catch (error) {
    // Return a unified user-safe error message
    throw new CError('Decryption failed. Check your password.');
  }
}

/**
 * Decrypts encrypted bytes back to a UTF-8 string.
 * @param {Uint8Array} encryptedBytes [IV(12) | Salt(16) | Ciphertext]
 * @param {string} password
 * @returns {Promise<string>}
 */
async function decrypt(encryptedBytes, password) {
  const decryptedBytes = await decryptToBytes(encryptedBytes, password);
  return new TextDecoder('utf-8').decode(decryptedBytes);
}

if (typeof window !== 'undefined') {
  window.AesEngine = {
    encrypt,
    decryptToBytes,
    decrypt
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    encrypt,
    decryptToBytes,
    decrypt
  };
}
})();
