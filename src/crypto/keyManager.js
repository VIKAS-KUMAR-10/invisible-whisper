(function () {
let webCrypto;
if (typeof window !== 'undefined' && window.crypto) {
  webCrypto = window.crypto;
} else if (typeof globalThis !== 'undefined' && globalThis.crypto) {
  webCrypto = globalThis.crypto;
} else {
  webCrypto = require('crypto').webcrypto;
}

/**
 * Generates a cryptographically secure 16-byte random salt.
 * @returns {Uint8Array}
 */
function generateSalt() {
  return webCrypto.getRandomValues(new Uint8Array(16));
}

/**
 * Derives a 256-bit AES-GCM key from a password and salt using PBKDF2.
 * @param {string} password 
 * @param {Uint8Array} salt 
 * @returns {Promise<CryptoKey>}
 */
async function deriveKey(password, salt) {
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);
  
  const baseKey = await webCrypto.subtle.importKey(
    'raw',
    passwordBytes,
    'PBKDF2',
    false,
    ['deriveKey']
  );
  
  return await webCrypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 310000,
      hash: 'SHA-256'
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256
    },
    false,
    ['encrypt', 'decrypt']
  );
}

if (typeof window !== 'undefined') {
  window.KeyManager = {
    generateSalt,
    deriveKey
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    generateSalt,
    deriveKey
  };
}
})();
