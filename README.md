# Invisible Whisper — Audio Steganography Portal

Invisible Whisper is an offline-first, client-side audio steganography portal operating in 2026. It allows users to securely conceal encrypted secret messages within standard WAV audio files using Least Significant Bit (LSB) encoding.

---

## What It Does

Invisible Whisper offers dual operational pipelines:
1. **Encode**: Decodes **any source audio file (MP3, WAV, M4A, AAC, OGG)** client-side to raw PCM data using the browser's Web Audio API. It then derives a secure key from a password, encrypts the secret message, computes an integrity hash, and embeds the output bitstream into the LSBs of a newly generated standard 16-bit PCM **WAV file** prompted for instant download.
2. **Decode**: Extracts hidden bits directly from a loaded stego WAV file's binary bytes, decrypts the package using the password, verifies the integrity signature in constant-time, and displays the original plain text.

---

## Security Architecture

### 1. Key Derivation & Encryption
* **PBKDF2-HMAC-SHA256**: The system derives a 256-bit symmetric key from a user-supplied password using PBKDF2 with **310,000 iterations** and a cryptographically secure 16-byte random salt. This matches high-standard specifications for defense against high-throughput dictionary attacks.
* **AES-256-GCM**: Symmetric encryption is performed using AES in **Galois/Counter Mode (GCM)** with a unique, cryptographically random 12-byte initialization vector (IV) per encryption.
* **Why AES-GCM over AES-CBC?** AES-GCM is an *Authenticated Encryption with Associated Data (AEAD)* mode. It provides both confidentiality and built-in tamper detection (via an authentication tag). Traditional CBC mode is highly vulnerable to padding oracle attacks and bit-flipping modifications unless combined with a separate Mac (Encrypt-then-Mac), which adds complexity and risk.

### 2. Audio Fidelity & Steganography Channel
* **Multi-Format Input Support**: Users can choose any standard audio file format (MP3, WAV, OGG, M4A, etc.) as the cover audio. The app uses `AudioContext.decodeAudioData` to read the audio samples into a Float32 `AudioBuffer`.
* **LSB (Least Significant Bit) Embedding during WAV Compilation**:
  * We interleave the channel samples and convert the floats to signed 16-bit PCM values.
  * We modify only the least significant bit (LSB) of each sample. The value changes by at most 1 unit out of 65,536 (an amplitude shift of 0.0015%), which is completely inaudible.
* **Why the Output must be WAV (not MP3 or AAC)?** Steganography requires **lossless encoding**. WAV files store raw, uncompressed PCM audio. Lossy formats like MP3 and AAC use psychoacoustic compression algorithms that discard audibly insignificant high-frequency data, which completely destroys the LSB bits containing the hidden payload. Therefore, while we can *input* MP3, we must *output* and *decode* WAV.

---

## Data Flow Diagram

### Encoding Pipeline (ASCII Art)

```
[ Secret Message ]
       │
       ▼
 [ SHA-256 Hash ] ──┐
       │            │
       ▼            │
 [ Message | \0 ] ──┴──► [ Plaintext Payload ]
                                │
                                ▼
                       [ AES-256-GCM Encrypt ] ◄── [ Derived PBKDF2 Key ]
                                │
                                ▼
                       [ Packet Serialization ] ◄── [ IV (12B) & Salt (16B) ]
                         [ IV | Salt | Ciphertext ]
                                │
                                ▼
                       [ WAV LSB Bit Embedder ] ◄── [ Length Header (32-bit) ]
                                │
                                ▼
                       [ Stego WAV Output ]
```

### Decoding Pipeline (ASCII Art)

```
[ Stego WAV Input ]
       │
       ▼
 [ WAV LSB Extractor ] ──► [ Read 32-bit Header ] ──► [ Extract Payload Bytes ]
                                                        [ IV | Salt | Ciphertext ]
                                                                   │
                                                                   ▼
                                                         [ AES-256-GCM Decrypt ]
                                                                   │
                                                                   ▼
                                                         [ Plaintext Payload ]
                                                       [ Message | \0 | Hash ]
                                                                   │
                                                                   ▼
 [ Recompute Msg SHA-256 ] ◄─────────────────────────────── [ Split Payload ]
           │                                                       │
           ▼                                                       ▼
 [ Timing-Safe Match? ] ◄────────────────────────────────── [ Expected Hash ]
           │
     ┌─────┴──────────┐
     ▼                ▼
 [ Match: OK ]   [ Mismatch: Fail ]
     │                │
     ▼                ▼
[ Display Msg ]  [ Integrity Error ]
```

---

## Integrity Guarantee

1. **Hash Verification**: A SHA-256 integrity signature of the raw message is appended to the message bytes `[MessageBytes | 0x00 | HashBytes(32)]` prior to encryption.
2. **Constant-Time Comparison**: Hash verification is performed using a constant-time XOR comparison:
   ```javascript
   function timingSafeEqual(a, b) {
     let result = 0;
     for (let i = 0; i < 32; i++) result |= (a[i] ^ b[i]);
     return result === 0;
   }
   ```
   This prevents timing side-channel attacks, where an attacker determines correctness of specific bytes of a signature based on how quickly the comparison routine returns false.

---

## Threat Model

* **What it protects against**:
  * **Passive Interception**: Eavesdroppers intercepting the WAV audio cannot detect, extract, or read the secret message without knowing the correct password.
  * **Payload Tampering**: If an attacker attempts to flip bits in the audio file to alter the hidden message, the AES-GCM decryption tag check or the SHA-256 integrity check will fail, halting execution and alerting the receiver.
* **What it does NOT protect against**:
  * **Active Steganalysis**: Advanced steganalysis algorithms (like chi-square tests or sample pair analysis) may detect statistical anomalies in the distribution of the audio's LSBs, indicating the presence of hidden data.
  * **Format Conversion**: If the stego WAV is compressed (e.g. converted to MP3/OGG) or processed (e.g., compressed, equalized, noise-reduced) by intermediate systems, the embedded payload will be destroyed.

---

## How to Run

1. Clone or download this repository.
2. Direct-run by double clicking `/public/index.html` in your web browser. No compilation, build servers, or external packages are required.
3. The portal works **100% offline** (Zero Server Contact).

---

## Automated Verification Tests

Verify the cryptographic, steganographic, and integrity components with our vanilla JS test suite:

```bash
node tests/
```

---

## CEH Exam Context

This application demonstrates critical methodologies covered under **Certified Ethical Hacker (CEH) Domain 9: Cryptography & Steganography**:
* **Steganography types**: LSB (Least Significant Bit) insertion.
* **Steganographic cover media**: Audio files (.wav).
* **Stego-only attack mitigations**: Strong AEAD encryption of the embedded payload.

---

## UI/UX Design Token Specifications

The user interface uses a **2026 space cybertheme** with the following design tokens:
* `--void`: `#030508` (Deep, near-black space background)
* `--surface`: `#0d1117` (Glass container panels)
* `--accent`: `#b1ff00` (High-contrast neon volt green CTA)
* `--plasma`: `#00e5ff` (Electric cyan status highlights)
* Typography displays custom Google Fonts: `Bebas Neue` (for titles) and `DM Mono` (for textareas/inputs).
* Layout elements feature custom blurred orb floating parallax effects.
