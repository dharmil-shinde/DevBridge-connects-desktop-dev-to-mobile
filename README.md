# Localhost QR for Dev

Chrome extension that generates QR codes for localhost URLs so you can access your local development server on your mobile device.

## Features

- **Subdomain support**: Works with `abc.localhost:3000`, `xyz.localhost`, etc.
- **nip.io integration**: Converts URLs to `subdomain.192.168.1.100.nip.io` format so subdomains are preserved when accessed from mobile
- **WebRTC IP detection**: Automatically detects your machine's local IP
- **Manual fallback**: Enter your IP manually if auto-detection fails

## Installation

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right)
3. Click **Load unpacked**
4. Select the `localhost-qr-extension` folder

## Usage

1. Open your local dev app in Chrome (e.g. `http://subdomain.localhost:3000`)
2. Click the extension icon in the toolbar
3. Scan the QR code with your phone (ensure phone is on the same WiFi)
4. Your phone will open the app with the correct subdomain preserved

## Requirements

- Chrome browser
- Local dev server running (Next.js, React, etc.)
- Phone and computer on the same WiFi network

## Subdomain support (without proxy)

If you use the extension **without** the proxy and your backend expects `subdomain.localhost` (not nip.io hostnames), add this helper and use it when passing the host to your API:

```javascript
/**
 * Normalize nip.io host to localhost equivalent for backend API lookup.
 * e.g. xyz.192.168.68.64.nip.io:3001 -> xyz.localhost:3001
 */
function normalizeHostForBackend(host) {
  if (!host) return host;
  const hostname = host.split(":")[0];
  const port = host.includes(":") ? host.substring(host.indexOf(":")) : "";

  // Match: subdomain.IP.nip.io (e.g. xyz.192.168.68.64.nip.io)
  const nipMatch = hostname.match(/^(.+?)\.(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\.nip\.io$/);
  if (nipMatch) {
    const subdomain = nipMatch[1];
    return `${subdomain}.localhost${port}`;
  }

  // Match: IP.nip.io (e.g. 192.168.68.64.nip.io) - no subdomain
  if (hostname.match(/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\.nip\.io$/)) {
    return `localhost${port}`;
  }

  return host;
}
```

Use it when calling your backend (e.g. pass `normalizeHostForBackend(req.headers.host)` as the Origin header).

## Troubleshooting

- **IP not detected**: Enter your local IP manually (find it via `ifconfig` or `ipconfig`)
- **nip.io blocked**: Some networks with DNS rebinding protection may block nip.io
- **Backend 404**: Use `normalizeHostForBackend()` (see Subdomain support above) when passing host to your API
