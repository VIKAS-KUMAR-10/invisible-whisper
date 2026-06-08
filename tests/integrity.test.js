const assert = require('assert');
const { computeHash, verifyHash } = require('../src/integrity/hashVerifier');
const { IntegrityError } = require('../src/errors');

async function testDeterminism() {
  const data = new TextEncoder().encode("Hello, World!");
  const hash1 = await computeHash(data);
  const hash2 = await computeHash(data);
  
  assert.strictEqual(hash1, hash2, "Hashing the same input twice must return identical results");
  assert.strictEqual(hash1, "dffd6021bb2bd5b0af676290809ec3a53191dd81c7f70a4b28688a362182986f", "SHA-256 hash matches standard value");
}

async function testSingleBitFlip() {
  const original = new TextEncoder().encode("Standard message payload.");
  const flipped = new Uint8Array(original);
  
  // Flip the first bit of the first byte
  flipped[0] ^= 1;

  const originalHash = await computeHash(original);
  const flippedHash = await computeHash(flipped);

  assert.notStrictEqual(originalHash, flippedHash, "Flipping a single bit must yield a completely different hash (avalanche effect)");
}

async function testIntegrityMismatch() {
  const data = new TextEncoder().encode("Important financial report data.");
  const correctHash = await computeHash(data);
  
  // Verify correct hash
  const isCorrectValid = await verifyHash(data, correctHash);
  assert.ok(isCorrectValid, "Verification of correct hash must succeed");

  // Verify wrong hash
  const wrongHash = correctHash.replace(/./g, (c, i) => i === 0 ? (c === 'a' ? 'b' : 'a') : c); // modify first char
  const isWrongValid = await verifyHash(data, wrongHash);
  assert.ok(!isWrongValid, "Verification of incorrect hash must fail (return false)");

  // Asserting a helper checker that throws IntegrityError on mismatch
  const verifyOrThrow = async (bytes, expected) => {
    const valid = await verifyHash(bytes, expected);
    if (!valid) {
      throw new IntegrityError("Integrity check failed. Content hash mismatch.");
    }
  };

  await assert.rejects(
    async () => {
      await verifyOrThrow(data, wrongHash);
    },
    (err) => {
      return err instanceof IntegrityError && err.message.includes("Integrity check failed");
    },
    "Mismatching hash checks must throw an IntegrityError"
  );
}

async function run() {
  console.log("Running Integrity Tests...");
  await testDeterminism();
  console.log("  ✓ Integrity hash determinism");
  await testSingleBitFlip();
  console.log("  ✓ Integrity single-bit-flip detection");
  await testIntegrityMismatch();
  console.log("  ✓ Integrity mismatch and IntegrityError handler");
}

if (require.main === module) {
  run().catch(err => {
    console.error("Integrity Tests Failed:", err);
    process.exit(1);
  });
}

module.exports = run;
