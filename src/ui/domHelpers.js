/**
 * Formats bytes to human-readable file sizes.
 * @param {number} bytes 
 * @returns {string}
 */
function formatSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Toggles a password input field's visibility.
 * @param {HTMLInputElement} inputEl 
 * @param {HTMLButtonElement} btnEl 
 */
function togglePasswordVisibility(inputEl, btnEl) {
  const isPrivate = inputEl.type === 'password';
  inputEl.type = isPrivate ? 'text' : 'password';
  
  // Update the eye icon
  if (isPrivate) {
    btnEl.innerHTML = `
      <svg class="eye-icon" viewBox="0 0 24 24">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
        <line x1="1" y1="1" x2="23" y2="23"></line>
      </svg>
    `;
  } else {
    btnEl.innerHTML = `
      <svg class="eye-icon" viewBox="0 0 24 24">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
        <circle cx="12" cy="12" r="3"></circle>
      </svg>
    `;
  }
}

/**
 * Updates the password strength indicator.
 * @param {string} password 
 * @param {NodeList|Array} segments 
 */
function updatePasswordStrength(password, segments) {
  // Reset all segments
  segments.forEach(el => el.style.backgroundColor = 'rgba(255, 255, 255, 0.05)');
  
  if (!password) return;
  
  const colors = [
    '#ff4d6d', // Red (Length >= 8)
    '#ffbe0b', // Orange (Contains number)
    '#00e5ff', // Cyan (Contains symbol)
    '#b1ff00'  // Volt Green (Length >= 16)
  ];
  
  const rules = [
    password.length >= 8,
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
    password.length >= 16
  ];
  
  rules.forEach((met, idx) => {
    if (met) {
      segments[idx].style.backgroundColor = colors[idx];
    }
  });
}

/**
 * Copies text to the clipboard and handles success visual feedback.
 * @param {string} text 
 * @param {HTMLButtonElement} buttonEl 
 */
async function copyToClipboard(text, buttonEl) {
  try {
    await navigator.clipboard.writeText(text);
    const originalText = buttonEl.textContent;
    buttonEl.textContent = 'COPIED ✓';
    buttonEl.style.color = 'var(--success)';
    
    setTimeout(() => {
      buttonEl.textContent = originalText;
      buttonEl.style.color = '';
    }, 1500);
  } catch (err) {
    console.error('Failed to copy text: ', err);
  }
}

let statusTimeout = null;

/**
 * Displays message in the status bar inside the card.
 * @param {HTMLElement} statusBarEl 
 * @param {string} text 
 * @param {string} type 'ok' | 'warn' | 'error'
 */
function showStatus(statusBarEl, text, type) {
  if (statusTimeout) {
    clearTimeout(statusTimeout);
    statusTimeout = null;
  }
  
  // Reset classes
  statusBarEl.className = 'status-bar';
  statusBarEl.style.display = 'flex';
  
  const textEl = statusBarEl.querySelector('.status-text');
  const iconEl = statusBarEl.querySelector('.status-icon');
  
  // Escape HTML to prevent XSS
  const safeText = document.createTextNode(text);
  textEl.innerHTML = '';
  textEl.appendChild(safeText);
  
  if (type === 'error') {
    statusBarEl.classList.add('status-error');
    iconEl.textContent = '✗';
  } else if (type === 'warn') {
    statusBarEl.classList.add('status-warn');
    iconEl.textContent = '⚠';
  } else {
    statusBarEl.classList.add('status-ok');
    iconEl.textContent = '✓';
    
    // Auto-dismiss ok messages after 6 seconds
    statusTimeout = setTimeout(() => {
      statusBarEl.style.display = 'none';
    }, 6000);
  }
}

if (typeof window !== 'undefined') {
  window.DomHelpers = {
    formatSize,
    togglePasswordVisibility,
    updatePasswordStrength,
    copyToClipboard,
    showStatus
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    formatSize,
    togglePasswordVisibility,
    updatePasswordStrength,
    copyToClipboard,
    showStatus
  };
}
