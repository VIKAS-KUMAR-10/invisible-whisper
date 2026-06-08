let InsufficientCapError;

if (typeof window !== 'undefined') {
  InsufficientCapError = window.InsufficientCapacityError;
} else {
  InsufficientCapError = require('../errors').InsufficientCapacityError;
}

/**
 * Parses WAV file to locate fmt and data chunks.
 * @param {Uint8Array} wavBytes 
 * @returns {object} { fmt: { audioFormat, numChannels, sampleRate, bitsPerSample }, dataOffset, dataSize }
 */
function parseWav(wavBytes) {
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  
  if (wavBytes.length < 12) {
    throw new Error('Invalid WAV file: file too short.');
  }

  const riff = String.fromCharCode(wavBytes[0], wavBytes[1], wavBytes[2], wavBytes[3]);
  const wave = String.fromCharCode(wavBytes[8], wavBytes[9], wavBytes[10], wavBytes[11]);
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    throw new Error('Not a valid RIFF/WAVE file.');
  }
  
  let offset = 12;
  let fmt = null;
  let dataOffset = null;
  let dataSize = null;
  
  while (offset < wavBytes.length - 8) {
    const chunkId = String.fromCharCode(wavBytes[offset], wavBytes[offset+1], wavBytes[offset+2], wavBytes[offset+3]);
    const chunkSize = view.getUint32(offset + 4, true);
    
    if (chunkId === 'fmt ') {
      if (chunkSize < 16) {
        throw new Error('Invalid fmt chunk size.');
      }
      const audioFormat = view.getUint16(offset + 8, true);
      const numChannels = view.getUint16(offset + 10, true);
      const sampleRate = view.getUint32(offset + 12, true);
      const bitsPerSample = view.getUint16(offset + 22, true);
      fmt = { audioFormat, numChannels, sampleRate, bitsPerSample };
    } else if (chunkId === 'data') {
      dataOffset = offset + 8;
      dataSize = chunkSize;
    }
    
    offset += 8 + chunkSize;
    if (chunkSize % 2 !== 0) {
      offset += 1;
    }
  }
  
  if (!fmt) {
    throw new Error('Could not find "fmt " chunk in WAV file.');
  }
  if (dataOffset === null) {
    throw new Error('Could not find "data" chunk in WAV file.');
  }
  
  return { fmt, dataOffset, dataSize };
}

/**
 * Embeds data bytes into the LSBs of WAV audio samples.
 * @param {File|Blob|Uint8Array} audioInput 
 * @param {Uint8Array} dataBytes 
 * @returns {Promise<Blob>} WAV audio file Blob containing the embedded message
 */
async function embedData(audioInput, dataBytes) {
  let wavBytes;
  if (audioInput instanceof Uint8Array) {
    wavBytes = new Uint8Array(audioInput);
  } else {
    const arrayBuffer = await audioInput.arrayBuffer();
    wavBytes = new Uint8Array(arrayBuffer);
  }

  // Work on a copy of the WAV bytes to ensure the original input is untouched
  const outputWav = new Uint8Array(wavBytes.length);
  outputWav.set(wavBytes);

  let wavInfo;
  try {
    wavInfo = parseWav(outputWav);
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

  const payloadLength = dataBytes.length;
  const totalBitsNeeded = (4 + payloadLength) * 8;

  if (totalBitsNeeded > totalEmbeddableBytes) {
    throw new InsufficientCapError(
      `Audio file capacity exceeded. Needed ${totalBitsNeeded} bits, but only have ${totalEmbeddableBytes} bits available.`
    );
  }

  // Construct the 4-byte big-endian header for length
  const headerBytes = new Uint8Array(4);
  headerBytes[0] = (payloadLength >> 24) & 0xFF;
  headerBytes[1] = (payloadLength >> 16) & 0xFF;
  headerBytes[2] = (payloadLength >> 8) & 0xFF;
  headerBytes[3] = payloadLength & 0xFF;

  // Combine header and payload into one array
  const fullPayload = new Uint8Array(4 + payloadLength);
  fullPayload.set(headerBytes, 0);
  fullPayload.set(dataBytes, 4);

  // Embed the bits
  for (let i = 0; i < fullPayload.length * 8; i++) {
    const byteIdx = Math.floor(i / 8);
    const bitIdx = 7 - (i % 8);
    const bit = (fullPayload[byteIdx] >> bitIdx) & 1;

    const targetOffset = dataOffset + i * sampleStep;
    outputWav[targetOffset] = (outputWav[targetOffset] & 0xFE) | bit;
  }

  return new Blob([outputWav], { type: 'audio/wav' });
}

/**
 * Interleaves Float32 channels from an AudioBuffer, converts to 16-bit PCM,
 * embeds the stego payload in sample LSBs, and returns a standard WAV Blob.
 * @param {AudioBuffer} audioBuffer 
 * @param {Uint8Array} dataBytes 
 * @returns {Blob} WAV file Blob
 */
function embedDataInAudioBuffer(audioBuffer, dataBytes) {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const numSamples = audioBuffer.length;
  
  // Enforce 16-bit PCM WAV layout
  const bitsPerSample = 16;
  const sampleStep = 2; // 16-bit = 2 bytes
  
  // Total audio bytes = numSamples * numChannels * sampleStep
  const dataSize = numSamples * numChannels * sampleStep;
  const headerSize = 44;
  const wavBytes = new Uint8Array(headerSize + dataSize);
  const view = new DataView(wavBytes.buffer);
  
  // 1. Write RIFF / WAVE header
  // "RIFF"
  view.setUint32(0, 0x52494646, false);
  // Total chunk size = 36 + dataSize
  view.setUint32(4, 36 + dataSize, true);
  // "WAVE"
  view.setUint32(8, 0x57415645, false);
  // "fmt "
  view.setUint32(12, 0x666d7420, false);
  // Subchunk1Size = 16
  view.setUint32(16, 16, true);
  // AudioFormat = 1 (Uncompressed PCM)
  view.setUint16(20, 1, true);
  // NumChannels
  view.setUint16(22, numChannels, true);
  // SampleRate
  view.setUint32(24, sampleRate, true);
  // ByteRate = SampleRate * NumChannels * (BitsPerSample/8)
  view.setUint32(28, sampleRate * numChannels * sampleStep, true);
  // BlockAlign = NumChannels * (BitsPerSample/8)
  view.setUint16(32, numChannels * sampleStep, true);
  // BitsPerSample = 16
  view.setUint16(34, bitsPerSample, true);
  // "data"
  view.setUint32(36, 0x64617461, false);
  // Data size
  view.setUint32(40, dataSize, true);
  
  // 2. Extract channel Float32 buffers
  const channels = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }
  
  // 3. Check Capacity
  const totalEmbeddableBytes = numSamples * numChannels; // 1 bit per PCM sample
  const payloadLength = dataBytes.length;
  const totalBitsNeeded = (4 + payloadLength) * 8;
  
  if (totalBitsNeeded > totalEmbeddableBytes) {
    throw new InsufficientCapError(
      `Audio file capacity exceeded. Needed ${totalBitsNeeded} bits, but only have ${totalEmbeddableBytes} bits available.`
    );
  }
  
  // 4. Assemble the stego payload bytes: [length (4B) | data]
  const headerBytes = new Uint8Array(4);
  headerBytes[0] = (payloadLength >> 24) & 0xFF;
  headerBytes[1] = (payloadLength >> 16) & 0xFF;
  headerBytes[2] = (payloadLength >> 8) & 0xFF;
  headerBytes[3] = payloadLength & 0xFF;
  
  const fullPayload = new Uint8Array(4 + payloadLength);
  fullPayload.set(headerBytes, 0);
  fullPayload.set(dataBytes, 4);
  
  // 5. Interleave samples and convert Float32 to 16-bit signed integer, embedding stego bits
  let byteOffset = 44;
  let bitCounter = 0;
  
  for (let s = 0; s < numSamples; s++) {
    for (let c = 0; c < numChannels; c++) {
      let val = channels[c][s];
      // Clamp float to range [-1.0, 1.0]
      if (val > 1.0) val = 1.0;
      else if (val < -1.0) val = -1.0;
      
      // Convert to 16-bit PCM integer (-32768 to 32767)
      let sample16 = Math.round(val * 32767);
      
      // Embed payload bit in LSB of sample16
      if (bitCounter < fullPayload.length * 8) {
        const byteIdx = Math.floor(bitCounter / 8);
        const bitIdx = 7 - (bitCounter % 8);
        const bit = (fullPayload[byteIdx] >> bitIdx) & 1;
        
        sample16 = (sample16 & ~1) | bit;
        bitCounter++;
      }
      
      view.setInt16(byteOffset, sample16, true); // Little endian
      byteOffset += 2;
    }
  }
  
  return new Blob([wavBytes], { type: 'audio/wav' });
}

if (typeof window !== 'undefined') {
  window.StegoEncoder = {
    parseWav,
    embedData,
    embedDataInAudioBuffer
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    parseWav,
    embedData,
    embedDataInAudioBuffer
  };
}
