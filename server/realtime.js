/**
 * Tempo real por Server-Sent Events: cada pessoa logada mantém uma conexão aberta
 * e recebe { type: 'refresh', notice? } quando algo que ela vê mudou.
 */
export function createHub({ heartbeatMs = 25_000 } = {}) {
  const clients = new Map(); // userId -> Set<res>

  const timer = setInterval(() => {
    for (const set of clients.values()) for (const res of set) res.write(': ping\n\n');
  }, heartbeatMs);
  timer.unref?.();

  return {
    add(userId, res) {
      if (!clients.has(userId)) clients.set(userId, new Set());
      clients.get(userId).add(res);
      return () => {
        const set = clients.get(userId);
        if (!set) return;
        set.delete(res);
        if (!set.size) clients.delete(userId);
      };
    },
    send(userIds, payload) {
      const data = `data: ${JSON.stringify(payload)}\n\n`;
      for (const id of new Set(userIds)) {
        const set = clients.get(id);
        if (set) for (const res of set) res.write(data);
      }
    },
    broadcast(payload) {
      const data = `data: ${JSON.stringify(payload)}\n\n`;
      for (const set of clients.values()) for (const res of set) res.write(data);
    },
    connected: (userId) => clients.has(userId),
    close() {
      clearInterval(timer);
      for (const set of clients.values()) for (const res of set) res.end();
      clients.clear();
    }
  };
}
