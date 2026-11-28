/* Service worker của Mộc Coffee: nhận Web Push và mở app khi bấm thông báo */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Mộc Coffee";
  const tag = data.tag || "moc-order";
  // Tin nhắc lại có tag "order-<id>-r3": xoá các tin cũ của cùng đơn rồi hiện tin mới
  // (tag mới → máy kêu/rung lại; màn hình khoá chỉ còn 1 tin)
  const group = tag.replace(/-r\d+$/, "");
  event.waitUntil(
    self.registration.getNotifications()
      .then((list) => list.forEach((n) => { if (n.tag === group || n.tag.startsWith(group + "-r")) n.close(); }))
      .catch(() => {})
      .then(() => self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        tag,
        renotify: true,
        requireInteraction: true,
        vibrate: [1300, 300, 1300],
        data: { url: data.url || "orders/" },
      }))
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rel = ((event.notification.data && event.notification.data.url) || "orders/").replace(/^\//, "");
  const url = new URL(rel, self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
