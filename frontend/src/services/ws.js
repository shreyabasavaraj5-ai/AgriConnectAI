export function getWebSocketUrl(path) {
  const configured = import.meta.env.VITE_WS_BASE_URL;
  if (configured) {
    return `${configured.replace(/\/$/, '')}${path}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}${path}`;
}

export function createLiveSocket(path, onMessage) {
  let ws = null;
  let closedByClient = false;
  let heartbeat = null;

  function connect() {
    try {
      ws = new WebSocket(getWebSocketUrl(path));
      ws.onopen = () => {
        heartbeat = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
        }, 25000);
      };
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event !== 'pong' && onMessage) {
            onMessage(data);
          }
        } catch {
          // ignore non-json
        }
      };
      ws.onclose = () => {
        if (heartbeat) clearInterval(heartbeat);
        if (!closedByClient) {
          setTimeout(connect, 3000);
        }
      };
    } catch {
      // ignore ws errors in unsupported environments
    }
  }

  connect();

  return () => {
    closedByClient = true;
    if (heartbeat) clearInterval(heartbeat);
    if (ws) ws.close();
  };
}
