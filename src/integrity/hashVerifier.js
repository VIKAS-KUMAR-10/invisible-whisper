(function () {
let webCrypto;
let IError;

if (typeof window !== 'undefined') {
  webCrypto = window.crypto;
  IError = window.IntegrityError;
} else {
  webCrypto = require('crypto').webcrypto;
  IError = require('../errors').IntegrityError;
}

/**
 * Computes the raw 32-byte SHA-256 hash of the input bytes.
 * @param {Uint8Array} dataBytes 
 * @returns {Promise<Uint8Array>}
 */
async function computeHashBytes(dataBytes) {
  const hashBuffer = await webCrypto.subtle.digest('SHA-256', dataBytes);
  return new Uint8Array(hashBuffer);
}

/**
 * Computes the lowercase hex SHA-256 string of the input bytes.
 * @param {Uint8Array} dataBytes 
 * @returns {Promise<string>}
 */
async function computeHash(dataBytes) {
  const hashBytes = await computeHashBytes(dataBytes);
  const hashArray = Array.from(hashBytes);
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Compares two 32-byte arrays in constant time to prevent timing attacks.
 * @param {Uint8Array} a 
 * @param {Uint8Array} b 
 * @returns {boolean}
 */
function timingSafeEqual(a, b) {
  if (a.length !== 32 || b.length !== 32) {
    return false;
  }
  let result = 0;
  for (let i = 0; i < 32; i++) {
    result |= (a[i] ^ b[i]);
  }
  return result === 0;
}

/**
 * Verifies if the SHA-256 hash of dataBytes matches expectedHex in constant-time.
 * @param {Uint8Array} dataBytes 
 * @param {string|Uint8Array} expected 
 * @returns {Promise<boolean>}
 */
async function verifyHash(dataBytes, expected) {
  const computedBytes = await computeHashBytes(dataBytes);
  let expectedBytes;

  if (typeof expected === 'string') {
    if (expected.length !== 64) return false;
    expectedBytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      expectedBytes[i] = parseInt(expected.substring(i * 2, i * 2 + 2), 16);
    }
  } else {
    expectedBytes = expected;
  }

  return timingSafeEqual(computedBytes, expectedBytes);
}

if (typeof window !== 'undefined') {
  window.HashVerifier = {
    computeHashBytes,
    computeHash,
    timingSafeEqual,
    verifyHash
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    computeHashBytes,
    computeHash,
    timingSafeEqual,
    verifyHash
  };
}
})();
