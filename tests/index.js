const cryptoTests = require('./crypto.test');
const stegoTests = require('./stego.test');
const integrityTests = require('./integrity.test');

async function runAll() {
  console.log("========================================");
  console.log("    INVISIBLE WHISPER TEST RUNNER       ");
  console.log("========================================\n");
  
  try {
    await cryptoTests();
    console.log("");
    await stegoTests();
    console.log("");
    await integrityTests();
    console.log("\n========================================");
    console.log("  ✓ ALL TEST SUITES PASSED SUCCESSFULLY ");
    console.log("========================================");
    process.exit(0);
  } catch (err) {
    console.error("\n❌ TESTS FAILED:", err);
    process.exit(1);
  }
}

runAll();
