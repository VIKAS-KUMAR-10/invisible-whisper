let MalformedPayError;
let wavParser;

if (typeof window !== 'undefined') {
  MalformedPayError = window.MalformedPayloadError;
  wavParser = window.StegoEncoder.parseWav;
} else {
  MalformedPayError = require('../errors').MalformedPayloadError;
  wavParser = require('./encoder').parseWav;
}

/**
 * Extracts embedded encrypted data bytes from a WAV audio file.
 * @param {File|Blob|Uint8Array} audioInput 
 * @returns {Promise<Uint8Array>}
 */
async function extractData(audioInput) {
  let wavBytes;
  if (audioInput instanceof Uint8Array) {
    wavBytes = new Uint8Array(audioInput);
  } else {
    const arrayBuffer = await audioInput.arrayBuffer();
    wavBytes = new Uint8Array(arrayBuffer);
  }

  let wavInfo;
  try {
    wavInfo = wavParser(wavBytes);
  } catch (err) {
    throw new Error('Failed to parse WAV audio file: ' + err.message);
  }

  const { fmt, dataOffset, dataSize } = wavInfo;

  if (fmt.audioFormat !== 1) {
    throw new Error('Only uncompressed PCM WAV files are supported.');
  }

  if (fmt.bitsPerSample !== 8 && fmt.bitsPerSample !== 16) {
    throw new Error(`Unsupported bits per sample (${fmt.bitsPerSample}). Only 8-bit and 16-bit PCM WAV are supported.`);
  }

  const sampleStep = fmt.bitsPerSample === 16 ? 2 : 1;
  const totalEmbeddableBytes = Math.floor(dataSize / sampleStep);

  // Read 32-bit big-endian length header (first 32 samples)
  if (totalEmbeddableBytes < 32) {
    throw new MalformedPayError('Audio file is too short to contain embedded data.');
  }

  const headerBytes = new Uint8Array(4);
  for (let i = 0; i < 32; i++) {
    const targetOffset = dataOffset + i * sampleStep;
    const bit = wavBytes[targetOffset] & 1;
    const byteIdx = Math.floor(i / 8);
    const bitIdx = 7 - (i % 8);
    headerBytes[byteIdx] |= (bit << bitIdx);
  }

  // Parse big-endian length
  const payloadLength = (headerBytes[0] << 24) |
                        (headerBytes[1] << 16) |
                        (headerBytes[2] << 8) |
                        headerBytes[3];

  // Validate payload length
  if (payloadLength <= 0 || payloadLength > (totalEmbeddableBytes - 32) / 8) {
    throw new MalformedPayError('Malformed payload: length header is invalid or out of bounds.');
  }

  // Extract payload bytes
  const payloadBytes = new Uint8Array(payloadLength);
  for (let i = 0; i < payloadLength * 8; i++) {
    const targetOffset = dataOffset + (32 + i) * sampleStep;
    const bit = wavBytes[targetOffset] & 1;
    const byteIdx = Math.floor(i / 8);
    const bitIdx = 7 - (i % 8);
    payloadBytes[byteIdx] |= (bit << bitIdx);
  }

  return payloadBytes;
}

if (typeof window !== 'undefined') {
  window.StegoDecoder = {
    extractData
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    extractData
  };
}
