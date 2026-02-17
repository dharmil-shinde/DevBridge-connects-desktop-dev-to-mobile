/**
 * Localhost QR - Chrome Extension
 * Generates QR codes for localhost URLs with subdomain support via nip.io
 */

const NIP_IO_SUFFIX = '.nip.io';

// Get local IP via WebRTC
function getLocalIP() {
  return new Promise((resolve) => {
    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('');
      pc.createOffer().then((offer) => pc.setLocalDescription(offer));

      pc.onicecandidate = (ice) => {
        if (!ice || !ice.candidate || !ice.candidate.candidate) return;
        const match = /([0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3})/.exec(
          ice.candidate.candidate
        );
        if (match) {
          const ip = match[1];
          if (!ip.startsWith('127.')) {
            pc.close();
            resolve(ip);
          }
        }
      };

      setTimeout(() => {
        pc.close();
        resolve(null);
      }, 3000);
    } catch (e) {
      resolve(null);
    }
  });
}

// Build mobile URL with nip.io (preserves subdomain)
function buildMobileUrl(currentUrl, localIP) {
  try {
    const url = new URL(currentUrl);
    const hostname = url.hostname;
    const port = url.port || (url.protocol === 'https:' ? '443' : '3000');
    const path = url.pathname + url.search;

    const isLocalhost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.127.0.0.1');

    if (!isLocalhost) {
      return null;
    }

    // Extract subdomain: bwc.localhost -> bwc, localhost -> (empty)
    const parts = hostname.split('.');
    const hasSubdomain = parts.length > 1 && parts[parts.length - 1] === 'localhost';
    const subdomain = hasSubdomain ? parts[0] : '';

    // Build nip.io hostname: bwc.192.168.1.100.nip.io or 192.168.1.100.nip.io
    const nipHost = subdomain
      ? `${subdomain}.${localIP}${NIP_IO_SUFFIX}`
      : `${localIP}${NIP_IO_SUFFIX}`;

    const protocol = url.protocol === 'https:' ? 'https:' : 'http:';
    return `${protocol}//${nipHost}:${port}${path}`;
  } catch (e) {
    return null;
  }
}

function setStatus(message, type = 'loading') {
  const el = document.getElementById('status');
  el.textContent = message;
  el.className = `status ${type}`;
}

function showManualIPInput() {
  document.getElementById('manual-ip').style.display = 'block';
}

function hideManualIPInput() {
  document.getElementById('manual-ip').style.display = 'none';
}

function generateQR(url) {
  const container = document.getElementById('qr-container');
  container.innerHTML = '';
  const qrDiv = document.createElement('div');
  qrDiv.id = 'qrcode';
  container.appendChild(qrDiv);
  new QRCode(qrDiv, {
    text: url,
    width: 256,
    height: 256,
    colorDark: '#000000',
    colorLight: '#ffffff',
  });
}

async function init() {
  const statusEl = document.getElementById('status');
  const urlEl = document.getElementById('url-display');
  const copyBtn = document.getElementById('copy-btn');
  const qrContainer = document.getElementById('qr-container');

  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    const tab = tabs[0];
    if (!tab?.url) {
      setStatus('Could not get current tab URL', 'error');
      return;
    }

    const currentUrl = tab.url;

    // Check if we're on localhost
    let urlObj;
    try {
      urlObj = new URL(currentUrl);
    } catch (e) {
      setStatus('Invalid URL', 'error');
      return;
    }

    const hostname = urlObj.hostname;
    const isLocalhost =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.127.0.0.1');

    if (!isLocalhost) {
      setStatus(
        'Open a localhost URL first (e.g. subdomain.localhost:3000 or localhost:3000)',
        'error'
      );
      return;
    }

    setStatus('Detecting your local IP...', 'loading');

    let localIP = await getLocalIP();

    const tryGenerate = (ip) => {
      if (!ip) {
        setStatus(
          'Could not detect local IP. Enter it manually below.',
          'error'
        );
        showManualIPInput();
        return;
      }

      const mobileUrl = buildMobileUrl(currentUrl, ip);
      if (!mobileUrl) {
        setStatus('Could not build mobile URL', 'error');
        return;
      }

      setStatus('Scan with your phone (same WiFi)', 'success');
      hideManualIPInput();
      qrContainer.innerHTML = '';
      generateQR(mobileUrl);
      urlEl.textContent = mobileUrl;
      urlEl.style.display = 'block';
      copyBtn.disabled = false;
      copyBtn.onclick = () => {
        navigator.clipboard.writeText(mobileUrl);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => (copyBtn.textContent = 'Copy URL'), 2000);
      };
    };

    tryGenerate(localIP);

    // Manual IP submit
    document.getElementById('ip-submit').onclick = () => {
      const ip = document.getElementById('ip-input').value.trim();
      if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip)) {
        tryGenerate(ip);
      } else {
        setStatus('Enter a valid IP (e.g. 192.168.1.100)', 'error');
      }
    };
  });
}

init();
