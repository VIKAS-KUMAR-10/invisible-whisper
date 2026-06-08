import wave
import struct
import math
import os

# Generate a 3-second mono WAV file at 44100Hz
sample_rate = 44100.0
duration = 3.0
num_samples = int(duration * sample_rate)

output_path = os.path.join(os.path.dirname(__file__), 'test_audio.wav')

with wave.open(output_path, 'wb') as wav:
    wav.setnchannels(1) # mono
    wav.setsampwidth(2) # 16-bit
    wav.setframerate(44100)
    for i in range(num_samples):
        # 440 Hz tone
        value = int(32767.0 * 0.5 * math.sin(2.0 * math.pi * 440.0 * (i / sample_rate)))
        wav.writeframesraw(struct.pack('<h', value))

print(f"Generated test WAV file at: {output_path}")
