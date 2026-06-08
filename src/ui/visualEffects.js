/**
 * Initializes interactive visual effects (luminous blurred background orbs).
 */
function initVisualEffects() {
  // Check if orbs already exist, if not, create them
  let orbContainer = document.getElementById('orb-container');
  if (!orbContainer) {
    orbContainer = document.createElement('div');
    orbContainer.id = 'orb-container';
    orbContainer.style.position = 'fixed';
    orbContainer.style.top = '0';
    orbContainer.style.left = '0';
    orbContainer.style.width = '100vw';
    orbContainer.style.height = '100vh';
    orbContainer.style.overflow = 'hidden';
    orbContainer.style.pointerEvents = 'none';
    orbContainer.style.zIndex = '0';
    document.body.insertBefore(orbContainer, document.body.firstChild);
  }

  const orbA = document.createElement('div');
  orbA.className = 'orb orb-a';
  
  const orbB = document.createElement('div');
  orbB.className = 'orb orb-b';
  
  const orbC = document.createElement('div');
  orbC.className = 'orb orb-c';

  orbContainer.appendChild(orbA);
  orbContainer.appendChild(orbB);
  orbContainer.appendChild(orbC);

  // Subtle interactive parallax drift based on mouse position
  let mouseX = 0;
  let mouseY = 0;
  let targetX = 0;
  let targetY = 0;
  const speed = 0.05; // interpolation speed

  window.addEventListener('mousemove', (e) => {
    // Normalize coordinates from -0.5 to 0.5
    mouseX = (e.clientX / window.innerWidth) - 0.5;
    mouseY = (e.clientY / window.innerHeight) - 0.5;
  }, { passive: true });

  function animateOrbs() {
    // Interpolate towards mouse position
    targetX += (mouseX - targetX) * speed;
    targetY += (mouseY - targetY) * speed;

    // Apply minor offset translation to the orbs (complementing the CSS floating animations)
    // We combine the CSS float keyframe by applying transform on the wrapper
    orbA.style.transform = `translate(${targetX * 35}px, ${targetY * 35}px)`;
    orbB.style.transform = `translate(${targetX * -45}px, ${targetY * -45}px)`;
    orbC.style.transform = `translate(${targetX * 20}px, ${targetY * -20}px)`;

    requestAnimationFrame(animateOrbs);
  }

  requestAnimationFrame(animateOrbs);
}

if (typeof window !== 'undefined') {
  window.VisualEffects = {
    initVisualEffects
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    initVisualEffects
  };
}
