const assert = require('assert');
const { encrypt, decrypt, decryptToBytes } = require('../src/crypto/aesEngine');
const { computeHashBytes, verifyHash } = require('../src/integrity/hashVerifier');

async function testTextCryptoRoundTrip() {
  const password = 'secure-p@ssw0rd-2026';
  const message = 'Silent whisper message payload.';

  const encrypted = await encrypt(message, password);
  const decrypted = await decrypt(encrypted, password);

  assert.strictEqual(decrypted, message);
}

async function testBinaryCryptoRoundTrip() {
  const password = 'secure-p@ssw0rd-2026';
  const payload = new Uint8Array([0, 1, 2, 127, 128, 129, 159, 160, 254, 255]);

  const encrypted = await encrypt(payload, password);
  const decrypted = await decryptToBytes(encrypted, password);

  assert.deepStrictEqual(decrypted, payload);
}

async function testAppPayloadIntegrityRoundTrip() {
  const password = 'secure-p@ssw0rd-2026';
  const messageBytes = new TextEncoder().encode('HELP ME !!');
  const hashBytes = await computeHashBytes(messageBytes);
  const payload = new Uint8Array(messageBytes.length + 1 + 32);

  payload.set(messageBytes, 0);
  payload[messageBytes.length] = 0;
  payload.set(hashBytes, messageBytes.length + 1);

  const encrypted = await encrypt(payload, password);
  const decrypted = await decryptToBytes(encrypted, password);
  const separatorIndex = decrypted.length - 33;
  const recoveredMessage = decrypted.slice(0, separatorIndex);
  const recoveredHash = decrypted.slice(decrypted.length - 32);

  assert.strictEqual(decrypted[separatorIndex], 0);
  assert.ok(await verifyHash(recoveredMessage, recoveredHash));
}

async function run() {
  await testTextCryptoRoundTrip();
  await testBinaryCryptoRoundTrip();
  await testAppPayloadIntegrityRoundTrip();
  console.log('All tests passed.');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
