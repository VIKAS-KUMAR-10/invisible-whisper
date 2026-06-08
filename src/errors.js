class CryptoError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CryptoError';
  }
}

class IntegrityError extends Error {
  constructor(message) {
    super(message);
    this.name = 'IntegrityError';
  }
}

class InsufficientCapacityError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InsufficientCapacityError';
  }
}

class MalformedPayloadError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MalformedPayloadError';
  }
}

if (typeof window !== 'undefined') {
  // Expose to window in browser environments
  window.CryptoError = CryptoError;
  window.IntegrityError = IntegrityError;
  window.InsufficientCapacityError = InsufficientCapacityError;
  window.MalformedPayloadError = MalformedPayloadError;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CryptoError,
    IntegrityError,
    InsufficientCapacityError,
    MalformedPayloadError
  };
}
