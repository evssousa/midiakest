// Só recebe avisos. Não guarda páginas: o site continua vindo sempre do servidor.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data.json();
  } catch {
    // aviso sem conteúdo
  }
  e.waitUntil(self.registration.showNotification(d.titulo || "Mídia Kest", { body: d.texto || "Há uma novidade para você.", icon: "/logo-512.png", badge: "/favicon-48.png", tag: d.caminho, renotify: Boolean(d.caminho), data: { caminho: d.caminho || "/" }, lang: "pt-BR" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const alvo = new URL(e.notification.data.caminho, self.location.origin);
  if (alvo.origin !== self.location.origin) return;
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((l) => {
      const aberta = l.find((c) => new URL(c.url).pathname === alvo.pathname);
      return aberta ? aberta.focus() : self.clients.openWindow(alvo.href);
    }),
  );
});
