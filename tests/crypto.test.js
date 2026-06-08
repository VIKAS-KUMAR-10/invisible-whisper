const assert = require('assert');
const { encrypt, decrypt, decryptToBytes } = require('../src/crypto/aesEngine');
const { CryptoError } = require('../src/errors');

async function testRoundTrip() {
  const password = "secure-p@ssw0rd-2026";
  const message = "Silent whisper message payload.";
  
  const encrypted = await encrypt(message, password);
  assert.ok(encrypted instanceof Uint8Array, "Encryption output must be a Uint8Array");
  assert.ok(encrypted.length > 28, "Encrypted bytes must include 12-byte IV + 16-byte salt + ciphertext");

  const decrypted = await decrypt(encrypted, password);
  assert.strictEqual(decrypted, message, "Decrypted text must match the original plaintext message");
}

async function testWrongPassword() {
  const password = "secure-p@ssw0rd-2026";
  const wrongPassword = "wrong-p@ssw0rd-2026";
  const message = "Confidential document content.";

  const encrypted = await encrypt(message, password);

  await assert.rejects(
    async () => {
      await decrypt(encrypted, wrongPassword);
    },
    (err) => {
      return err instanceof CryptoError && err.message.includes("Check your password.");
    },
    "Decrypting with a wrong password must throw a CryptoError indicating authentication failure"
  );
}

async function testBinaryPayloadRoundTrip() {
  const password = "secure-p@ssw0rd-2026";
  const payload = new Uint8Array([0, 1, 2, 127, 128, 129, 159, 160, 254, 255]);

  const encrypted = await encrypt(payload, password);
  const decrypted = await decryptToBytes(encrypted, password);

  assert.deepStrictEqual(decrypted, payload, "Binary payload bytes must survive decrypt without text conversion changes");
}

async function testNonDeterministicIV() {
  const password = "secure-p@ssw0rd-2026";
  const message = "Same message encrypted twice.";

  const encrypted1 = await encrypt(message, password);
  const encrypted2 = await encrypt(message, password);

  // Even if password and message are identical, the output must be different due to random IV/Salt
  let identical = true;
  if (encrypted1.length === encrypted2.length) {
    for (let i = 0; i < encrypted1.length; i++) {
      if (encrypted1[i] !== encrypted2[i]) {
        identical = false;
        break;
      }
    }
  } else {
    identical = false;
  }

  assert.ok(!identical, "Subsequent encryptions of the same plaintext must yield non-deterministic results");
}

async function run() {
  console.log("Running Crypto Tests...");
  await testRoundTrip();
  console.log("  ✓ Crypto round-trip correct");
  await testWrongPassword();
  console.log("  ✓ Crypto wrong-password rejection");
  await testBinaryPayloadRoundTrip();
  console.log("  ✓ Crypto binary payload round-trip correct");
  await testNonDeterministicIV();
  console.log("  ✓ Crypto non-deterministic IV verification");
}

if (require.main === module) {
  run().catch(err => {
    console.error("Crypto Tests Failed:", err);
    process.exit(1);
  });
}

module.exports = run;
