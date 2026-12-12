// Retire the old offline cache without changing install links.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith("pw-shift-tracker-")).map(key=>caches.delete(key)));
  await self.clients.claim();
  await self.registration.unregister();
})()));
