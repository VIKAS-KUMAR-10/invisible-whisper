// Constants
const DEBUG = true;

// DOM Elements
const tabEncode = document.getElementById('tab-encode');
const tabDecode = document.getElementById('tab-decode');
const encodeForm = document.getElementById('encode-form');
const decodeForm = document.getElementById('decode-form');

const dropZoneEncode = document.getElementById('drop-zone-encode');
const dropZoneDecode = document.getElementById('drop-zone-decode');
const fileInputEncode = document.getElementById('file-input-encode');
const fileInputDecode = document.getElementById('file-input-decode');
const fileInfoEncode = document.getElementById('file-info-encode');
const fileInfoDecode = document.getElementById('file-info-decode');

const secretTextarea = document.getElementById('secret-message');
const charCounter = document.getElementById('char-counter');

const passwordEncode = document.getElementById('password-encode');
const passwordDecode = document.getElementById('password-decode');
const toggleBtnEncode = document.getElementById('toggle-password-encode');
const toggleBtnDecode = document.getElementById('toggle-password-decode');

const strengthMeterEncode = document.getElementById('strength-meter-encode');
const strengthSegmentsEncode = strengthMeterEncode.querySelectorAll('.strength-segment');

const btnEncode = document.getElementById('btn-encode');
const btnDecode = document.getElementById('btn-decode');

const statusBar = document.getElementById('status-bar');

const decodedCard = document.getElementById('decoded-card');
const decodedBody = document.getElementById('decoded-body');
const btnCopy = document.getElementById('btn-copy');

async function computeSha256Bytes(dataBytes) {
  if (window.HashVerifier && typeof window.HashVerifier.computeHashBytes === 'function') {
    return window.HashVerifier.computeHashBytes(dataBytes);
  }

  const hashBuffer = await window.crypto.subtle.digest('SHA-256', dataBytes);
  return new Uint8Array(hashBuffer);
}

async function verifySha256Bytes(dataBytes, expectedHashBytes) {
  if (window.HashVerifier && typeof window.HashVerifier.verifyHash === 'function') {
    return window.HashVerifier.verifyHash(dataBytes, expectedHashBytes);
  }

  const computedBytes = await computeSha256Bytes(dataBytes);
  if (computedBytes.length !== expectedHashBytes.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < computedBytes.length; i++) {
    result |= computedBytes[i] ^ expectedHashBytes[i];
  }
  return result === 0;
}

// State variables
let loadedFileEncode = null;
let loadedFileDecode = null;
let maxCapacityEncode = 0;

function renderFileInfo(container, lines) {
  container.replaceChildren();

  lines.forEach((line, index) => {
    if (index > 0) {
      container.appendChild(document.createElement('br'));
    }

    if (line.strong) {
      const strong = document.createElement('strong');
      strong.textContent = line.strong;
      container.appendChild(strong);
      container.appendChild(document.createTextNode(line.text || ''));
    } else {
      container.appendChild(document.createTextNode(line.text || ''));
    }
  });
}

// Initialize app
function init() {
  // Init visual effects
  if (window.VisualEffects && typeof window.VisualEffects.initVisualEffects === 'function') {
    window.VisualEffects.initVisualEffects();
  }

  setupTabs();
  setupDropZones();
  setupInputs();
  setupActions();
}

// Tab Switching
function setupTabs() {
  tabEncode.addEventListener('click', () => switchTab('encode'));
  tabDecode.addEventListener('click', () => switchTab('decode'));
}

function switchTab(mode) {
  if (mode === 'encode') {
    tabEncode.classList.add('active');
    tabDecode.classList.remove('active');
    
    fadeOutThenFadeIn(decodeForm, encodeForm);
  } else {
    tabDecode.classList.add('active');
    tabEncode.classList.remove('active');
    
    fadeOutThenFadeIn(encodeForm, decodeForm);
  }
  
  // Clear status on tab switch
  statusBar.style.display = 'none';
  decodedCard.style.display = 'none';
}

function fadeOutThenFadeIn(hideEl, showEl) {
  hideEl.classList.add('fade-out');
  hideEl.classList.remove('fade-in');
  
  setTimeout(() => {
    hideEl.style.display = 'none';
    hideEl.classList.remove('fade-out');
    
    showEl.style.display = 'block';
    showEl.classList.add('fade-in');
    
    setTimeout(() => {
      showEl.classList.remove('fade-in');
    }, 200);
  }, 150);
}

// Drop Zones Setup
function setupDropZones() {
  // Encode Drop Zone
  dropZoneEncode.addEventListener('click', () => fileInputEncode.click());
  dropZoneEncode.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZoneEncode.classList.add('dragover');
  });
  dropZoneEncode.addEventListener('dragleave', () => {
    dropZoneEncode.classList.remove('dragover');
  });
  dropZoneEncode.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZoneEncode.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0], 'encode');
    }
  });
  fileInputEncode.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileSelect(e.target.files[0], 'encode');
    }
  });

  // Decode Drop Zone
  dropZoneDecode.addEventListener('click', () => fileInputDecode.click());
  dropZoneDecode.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZoneDecode.classList.add('dragover');
  });
  dropZoneDecode.addEventListener('dragleave', () => {
    dropZoneDecode.classList.remove('dragover');
  });
  dropZoneDecode.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZoneDecode.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0], 'decode');
    }
  });
  fileInputDecode.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileSelect(e.target.files[0], 'decode');
    }
  });
}

// Handles WAV file load & spec parsing
async function handleFileSelect(file, mode) {
  try {
    if (mode === 'encode') {
      // Encode Mode: decode any audio format (MP3, WAV, OGG, M4A) via Web Audio API
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const arrayBuffer = await file.arrayBuffer();
      
      let audioBuffer;
      try {
        audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
      } catch (err) {
        throw new Error('Unable to decode audio. Please ensure it is a valid audio file (MP3, WAV, M4A, OGG).');
      }
      
      const duration = audioBuffer.duration;
      if (duration < 1.0 || duration > 180.0) {
        throw new Error(`Invalid audio duration (${duration.toFixed(1)}s). Only files between 1 second and 3 minutes are supported.`);
      }
      
      const totalEmbeddableBytes = audioBuffer.length * audioBuffer.numberOfChannels;
      const maxChars = Math.max(0, Math.floor(totalEmbeddableBytes / 8) - 81);
      
      loadedFileEncode = {
        buffer: audioBuffer,
        name: file.name,
        size: file.size
      };
      maxCapacityEncode = maxChars;
      
      const formattedSize = window.DomHelpers.formatSize(file.size);
      const specStr = `${audioBuffer.sampleRate / 1000}kHz 16-bit ${audioBuffer.numberOfChannels === 2 ? 'Stereo' : 'Mono'}`;
      
      fileInfoEncode.style.display = 'block';
      renderFileInfo(fileInfoEncode, [
        { strong: file.name, text: ` • ${formattedSize}` },
        { text: `Specs: ${specStr}` },
        { text: `Capacity: Max ${maxChars.toLocaleString()} characters` }
      ]);
      
      updateCharCounter();
      window.DomHelpers.showStatus(statusBar, 'Audio file loaded and decoded successfully.', 'ok');
    } else {
      // Decode Mode: read stego WAV file directly as binary
      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      
      const info = window.StegoEncoder.parseWav(bytes);
      if (info.fmt.audioFormat !== 1) {
        throw new Error('Compressed WAV formats are not supported for decoding. Only uncompressed PCM WAV.');
      }
      if (info.fmt.bitsPerSample !== 8 && info.fmt.bitsPerSample !== 16) {
        throw new Error(`Unsupported sample format (${info.fmt.bitsPerSample}-bit). Only 8-bit and 16-bit PCM are supported.`);
      }
      
      const byteRate = info.fmt.sampleRate * info.fmt.numChannels * (info.fmt.bitsPerSample / 8);
      const duration = info.dataSize / byteRate;
      if (duration < 1.0 || duration > 180.0) {
        throw new Error(`Invalid audio duration (${duration.toFixed(1)}s). Only audio files between 1 second and 3 minutes are supported.`);
      }
      
      loadedFileDecode = file;
      
      const formattedSize = window.DomHelpers.formatSize(file.size);
      const specStr = `${info.fmt.sampleRate / 1000}kHz ${info.fmt.bitsPerSample}-bit ${info.fmt.numChannels === 2 ? 'Stereo' : 'Mono'}`;
      
      fileInfoDecode.style.display = 'block';
      renderFileInfo(fileInfoDecode, [
        { strong: file.name, text: ` • ${formattedSize}` },
        { text: `Specs: ${specStr}` }
      ]);
      window.DomHelpers.showStatus(statusBar, 'Audio file loaded successfully.', 'ok');
    }
  } catch (err) {
    if (DEBUG) console.error(err);
    const displayError = err.message.includes('RIFF/WAVE')
      ? 'Unsupported file format. Please drop a valid WAV audio file.'
      : err.message;
      
    window.DomHelpers.showStatus(statusBar, displayError, 'error');
    
    if (mode === 'encode') {
      loadedFileEncode = null;
      maxCapacityEncode = 0;
      fileInfoEncode.style.display = 'none';
      fileInputEncode.value = '';
    } else {
      loadedFileDecode = null;
      fileInfoDecode.style.display = 'none';
      fileInputDecode.value = '';
    }
  }
}

// Input Event Handlers
function setupInputs() {
  // Character counter for secret textarea
  secretTextarea.addEventListener('input', updateCharCounter);

  // Password visibility triggers
  toggleBtnEncode.addEventListener('click', () => {
    window.DomHelpers.togglePasswordVisibility(passwordEncode, toggleBtnEncode);
  });
  toggleBtnDecode.addEventListener('click', () => {
    window.DomHelpers.togglePasswordVisibility(passwordDecode, toggleBtnDecode);
  });

  // Password strength meter
  passwordEncode.addEventListener('input', (e) => {
    window.DomHelpers.updatePasswordStrength(e.target.value, strengthSegmentsEncode);
  });
}

function updateCharCounter() {
  const currentLen = secretTextarea.value.length;
  if (!loadedFileEncode) {
    charCounter.textContent = `${currentLen} chars`;
    charCounter.classList.remove('danger');
    return;
  }
  
  charCounter.textContent = `${currentLen} / ${maxCapacityEncode} chars`;
  
  const percentage = (currentLen / maxCapacityEncode) * 100;
  if (percentage > 90) {
    charCounter.classList.add('danger');
  } else {
    charCounter.classList.remove('danger');
  }
}

// Actions (Encoding/Decoding triggers)
function setupActions() {
  btnEncode.addEventListener('click', runEncodeFlow);
  btnDecode.addEventListener('click', runDecodeFlow);
  btnCopy.addEventListener('click', () => {
    window.DomHelpers.copyToClipboard(decodedBody.textContent, btnCopy);
  });
}

async function runEncodeFlow() {
  if (!loadedFileEncode) {
    window.DomHelpers.showStatus(statusBar, 'Please load an audio file first.', 'warn');
    return;
  }
  
  const message = secretTextarea.value;
  if (!message) {
    window.DomHelpers.showStatus(statusBar, 'Please enter a secret message.', 'warn');
    return;
  }
  
  if (message.length > maxCapacityEncode) {
    window.DomHelpers.showStatus(statusBar, 'Secret message size exceeds loaded audio capacity.', 'error');
    return;
  }
  
  const password = passwordEncode.value;
  if (!password) {
    window.DomHelpers.showStatus(statusBar, 'Please enter a decryption password.', 'warn');
    return;
  }

  // Set loading state
  btnEncode.classList.add('loading-active');
  statusBar.style.display = 'none';

  try {
    // 1. Convert secret message string to bytes
    const messageBytes = new TextEncoder().encode(message);

    // 2. Compute SHA-256 hash of message bytes
    const hashBytes = await computeSha256Bytes(messageBytes);

    // 3. Assemble unencrypted payload: [MessageBytes | 0x00 | HashBytes(32)]
    const payload = new Uint8Array(messageBytes.length + 1 + 32);
    payload.set(messageBytes, 0);
    payload[messageBytes.length] = 0x00; // Separator
    payload.set(hashBytes, messageBytes.length + 1);

    // 4. Encrypt the payload
    const encryptedBytes = await window.AesEngine.encrypt(payload, password);

    // 5. Embed the encrypted bytes in the WAV audio file
    const stegoBlob = window.StegoEncoder.embedDataInAudioBuffer(loadedFileEncode.buffer, encryptedBytes);

    // 6. Trigger download of the output stego WAV file
    const downloadUrl = URL.createObjectURL(stegoBlob);
    const downloadLink = document.createElement('a');
    
    // Filename builder
    const dotIdx = loadedFileEncode.name.lastIndexOf('.');
    const baseName = dotIdx !== -1 ? loadedFileEncode.name.substring(0, dotIdx) : 'audio';
    downloadLink.href = downloadUrl;
    downloadLink.download = `${baseName}_encoded.wav`;
    
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    
    // Revoke object URL after download completes
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 100);

    window.DomHelpers.showStatus(statusBar, '✓ Audio steganography complete. Download started.', 'ok');
  } catch (err) {
    if (DEBUG) console.error(err);
    
    if (err instanceof window.InsufficientCapacityError) {
      window.DomHelpers.showStatus(statusBar, `⚠️ ${err.message}`, 'error');
    } else if (err instanceof window.CryptoError) {
      window.DomHelpers.showStatus(statusBar, `🔐 ${err.message}`, 'error');
    } else {
      window.DomHelpers.showStatus(statusBar, 'An unexpected error occurred during encoding: ' + err.message, 'error');
    }
  } finally {
    btnEncode.classList.remove('loading-active');
  }
}

async function runDecodeFlow() {
  if (!loadedFileDecode) {
    window.DomHelpers.showStatus(statusBar, 'Please load an encoded WAV audio file first.', 'warn');
    return;
  }
  
  const password = passwordDecode.value;
  if (!password) {
    window.DomHelpers.showStatus(statusBar, 'Please enter the decryption password.', 'warn');
    return;
  }

  // Set loading state
  btnDecode.classList.add('loading-active');
  statusBar.style.display = 'none';
  decodedCard.style.display = 'none';

  try {
    // 1. Extract payload bytes from WAV LSB
    const encryptedBytes = await window.StegoDecoder.extractData(loadedFileDecode);

    // 2. Decrypt the payload as raw bytes
    const decryptedPayload = await window.AesEngine.decryptToBytes(encryptedBytes, password);

    // 3. Split and verify integrity
    const payloadLen = decryptedPayload.length;
    if (payloadLen < 33) {
      throw new window.MalformedPayloadError('Malformed payload: data is truncated or modified.');
    }

    const separatorIndex = payloadLen - 33;
    if (decryptedPayload[separatorIndex] !== 0x00) {
      throw new window.IntegrityError('Integrity check failed. Separator byte missing.');
    }

    const messageBytes = decryptedPayload.slice(0, separatorIndex);
    const expectedHashBytes = decryptedPayload.slice(payloadLen - 32);

    // Constant-time hash verification
    const isValid = await verifySha256Bytes(messageBytes, expectedHashBytes);
    if (!isValid) {
      throw new window.IntegrityError('Integrity check failed. Decrypted content hash mismatch.');
    }

    // 4. Decode message bytes to UTF-8 display string
    const secretMessage = new TextDecoder('utf-8').decode(messageBytes);

    // Render output
    decodedBody.textContent = secretMessage;
    decodedCard.style.display = 'block';

    window.DomHelpers.showStatus(statusBar, '✓ Message decrypted successfully.', 'ok');
  } catch (err) {
    if (DEBUG) console.error(err);

    if (err instanceof window.MalformedPayloadError) {
      window.DomHelpers.showStatus(statusBar, `⚠️ Malformed payload. Check if this audio file contains hidden data.`, 'error');
    } else if (err instanceof window.CryptoError) {
      window.DomHelpers.showStatus(statusBar, `🔐 Decryption failed. Check your password.`, 'error');
    } else if (err instanceof window.IntegrityError) {
      window.DomHelpers.showStatus(statusBar, `⚠️ Integrity check failed. Hidden data may be modified or corrupted.`, 'warn');
    } else {
      window.DomHelpers.showStatus(statusBar, 'An unexpected error occurred during decoding.', 'error');
    }
  } finally {
    btnDecode.classList.remove('loading-active');
  }
}

// Start application
window.addEventListener('DOMContentLoaded', init);
