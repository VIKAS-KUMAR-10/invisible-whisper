const assert = require('assert');
const { embedData, embedDataInAudioBuffer } = require('../src/stego/encoder');
const { extractData } = require('../src/stego/decoder');
const { InsufficientCapacityError, MalformedPayloadError } = require('../src/errors');

class MockAudioBuffer {
  constructor(numChannels, sampleRate, length) {
    this.numberOfChannels = numChannels;
    this.sampleRate = sampleRate;
    this.length = length;
    this.channels = Array.from({ length: numChannels }, () => new Float32Array(length));
  }
  getChannelData(c) {
    return this.channels[c];
  }
}

/**
 * Creates an in-memory valid PCM WAV file structure.
 */
function createDummyWav(numSamples, bitsPerSample) {
  const sampleStep = bitsPerSample === 16 ? 2 : 1;
  const dataSize = numSamples * sampleStep;
  const headerSize = 44;
  const buffer = new ArrayBuffer(headerSize + dataSize);
  const view = new DataView(buffer);
  
  // "RIFF"
  view.setUint32(0, 0x52494646, false);
  // Chunk Size
  view.setUint32(4, 36 + dataSize, true);
  // "WAVE"
  view.setUint32(8, 0x57415645, false);
  // "fmt "
  view.setUint32(12, 0x666d7420, false);
  // Subchunk 1 size (16 for PCM)
  view.setUint32(16, 16, true);
  // Audio format (1 for PCM)
  view.setUint16(20, 1, true);
  // Channels (1 = Mono)
  view.setUint16(22, 1, true);
  // Sample rate (44100 Hz)
  view.setUint32(24, 44100, true);
  // Byte rate
  view.setUint32(28, 44100 * sampleStep, true);
  // Block align
  view.setUint16(32, sampleStep, true);
  // Bits per sample
  view.setUint16(34, bitsPerSample, true);
  // "data"
  view.setUint32(36, 0x64617461, false);
  // Subchunk 2 size (PCM data bytes size)
  view.setUint32(40, dataSize, true);
  
  const bytes = new Uint8Array(buffer);
  // Fill sample data with arbitrary dummy byte numbers
  for (let i = headerSize; i < bytes.length; i++) {
    bytes[i] = (i - headerSize) % 256;
  }
  return bytes;
}

async function testWavRoundTrip16Bit() {
  const wavBytes = createDummyWav(2000, 16);
  const payload = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);

  const stegoBlob = await embedData(wavBytes, payload);
  const stegoBuffer = await stegoBlob.arrayBuffer();
  const stegoBytes = new Uint8Array(stegoBuffer);

  // Assert header and size are preserved exactly
  assert.strictEqual(stegoBytes.length, wavBytes.length, "Stego audio file size must be identical to the original");
  
  const extracted = await extractData(stegoBytes);
  assert.deepStrictEqual(extracted, payload, "Extracted payload must match original embedded data");
}

async function testWavRoundTrip8Bit() {
  const wavBytes = createDummyWav(2000, 8);
  const payload = new Uint8Array([255, 0, 127, 64, 32, 16]);

  const stegoBlob = await embedData(wavBytes, payload);
  const stegoBuffer = await stegoBlob.arrayBuffer();
  const stegoBytes = new Uint8Array(stegoBuffer);

  assert.strictEqual(stegoBytes.length, wavBytes.length, "Stego audio file size must be identical to the original");
  
  const extracted = await extractData(stegoBytes);
  assert.deepStrictEqual(extracted, payload, "Extracted payload must match original embedded data");
}

async function testAudioBufferStego() {
  const numSamples = 2000;
  const numChannels = 2;
  const sampleRate = 44100;
  const mockBuffer = new MockAudioBuffer(numChannels, sampleRate, numSamples);
  
  // Fill channels with sine wave patterns
  const left = mockBuffer.getChannelData(0);
  const right = mockBuffer.getChannelData(1);
  for (let i = 0; i < numSamples; i++) {
    left[i] = Math.sin(2 * Math.PI * 440 * i / sampleRate);
    right[i] = Math.cos(2 * Math.PI * 440 * i / sampleRate);
  }
  
  const payload = new Uint8Array([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
  const stegoBlob = embedDataInAudioBuffer(mockBuffer, payload);
  const stegoBuffer = await stegoBlob.arrayBuffer();
  const stegoBytes = new Uint8Array(stegoBuffer);
  
  // Assert length = 44 (header) + 2000 (samples) * 2 (channels) * 2 (bytes) = 8044
  assert.strictEqual(stegoBytes.length, 44 + numSamples * numChannels * 2, "Output WAV file must have correct size");
  
  // Re-extract LSB data
  const extracted = await extractData(stegoBytes);
  assert.deepStrictEqual(extracted, payload, "Extracted payload from generated WAV buffer must match original embedded bytes");
}

async function testCapacityException() {
  // A WAV with only 100 samples cannot fit a 50-byte payload (needs (4 + 50) * 8 = 432 bits)
  const wavBytes = createDummyWav(100, 16);
  const payload = new Uint8Array(50);

  await assert.rejects(
    async () => {
      await embedData(wavBytes, payload);
    },
    (err) => {
      return err instanceof InsufficientCapacityError && err.message.includes("capacity exceeded");
    },
    "Embedding payload exceeding sample size capacity must throw InsufficientCapacityError"
  );
}

async function testMalformedHeaderException() {
  // Read from an audio file that has no stego header (first 32 bits could evaluate to zero or out-of-bounds length)
  const wavBytes = createDummyWav(1000, 16);
  // All LSBs will evaluate to zero because createDummyWav outputs even bytes for low bytes of samples
  // Let's modify sample LSBs so that they read an invalid length (e.g. 999999 bytes)
  const view = new DataView(wavBytes.buffer);
  const dataOffset = 44;
  const sampleStep = 2;
  
  // Set first 32 bits to 1111 1111... (large payload length)
  for (let i = 0; i < 32; i++) {
    const target = dataOffset + i * sampleStep;
    wavBytes[target] |= 1;
  }

  await assert.rejects(
    async () => {
      await extractData(wavBytes);
    },
    (err) => {
      return err instanceof MalformedPayloadError && err.message.includes("length header is invalid");
    },
    "Extracting from a WAV with invalid length header must throw MalformedPayloadError"
  );
}

async function run() {
  console.log("Running Steganography Tests...");
  await testWavRoundTrip16Bit();
  console.log("  ✓ Stego WAV 16-bit round-trip correct");
  await testWavRoundTrip8Bit();
  console.log("  ✓ Stego WAV 8-bit round-trip correct");
  await testAudioBufferStego();
  console.log("  ✓ Stego AudioBuffer-to-WAV generation round-trip correct");
  await testCapacityException();
  console.log("  ✓ Stego capacity exception handler correct");
  await testMalformedHeaderException();
  console.log("  ✓ Stego malformed header exception handler correct");
}

if (require.main === module) {
  run().catch(err => {
    console.error("Stego Tests Failed:", err);
    process.exit(1);
  });
}

module.exports = run;
