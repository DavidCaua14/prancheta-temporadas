/*
 * Service worker do Prancheta Temporadas: o jogo abre sem internet depois do 1º acesso.
 * - Telas (navegação): rede primeiro; sem rede, a cópia guardada.
 * - Código, artes, escudos e pacote de dados: cache primeiro (são versionados ou mudam pouco).
 * - Supabase e outros domínios: nunca passam por aqui.
 * O cache leva a versão do build (?v=...): build novo = cache novo, o antigo é apagado.
 */
const VERSAO = new URL(self.location).searchParams.get("v") || "dev";
const CACHE = `tp-${VERSAO}`;
const TELAS = ["/", "/entrar", "/carreira", "/carreira/nova", "/tecnico/novo", "/escalacao", "/mercado", "/partida", "/creditos"];
const DADOS = ["/tp/data/real@2/index.json", "/tp/data/real@2/br.json", "/tp/promo.json"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      // código do jogo (lista gerada no build) + telas + dados
      const estaticos = await fetch("/tp/precache.json", { cache: "reload" })
        .then((r) => (r.ok ? r.json() : { arquivos: [] }))
        .then((j) => j.arquivos)
        .catch(() => []);
      await Promise.allSettled([...estaticos, ...TELAS, ...DADOS].map((u) => c.add(new Request(u, { cache: "reload" }))));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("tp-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const estatico = (p) => p.startsWith("/_next/static/") || p.startsWith("/art/") || p.startsWith("/crests/") || p.startsWith("/tp/") || p.startsWith("/icons/") || /\.(?:woff2?|png|webp|svg|ico)$/.test(p);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname === "/sw.js") return;

  if (req.mode === "navigate") {
    // telas: rede primeiro (para pegar versão nova), cópia guardada sem internet
    e.respondWith(
      fetch(req)
        .then((r) => {
          if (r.ok) {
            const copia = r.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copia));
          }
          return r;
        })
        .catch(() => caches.match(url.pathname).then((r) => r || caches.match("/carreira") || caches.match("/"))),
    );
    return;
  }

  if (estatico(url.pathname) || url.searchParams.has("_rsc")) {
    // cache primeiro; o que não está guardado vem da rede e passa a ficar
    e.respondWith(
      // os arquivos do Next levam ?dpl=<versão> no endereço: guarda e procura sem a busca
      caches.match(req, { ignoreSearch: url.pathname.startsWith("/_next/static/") }).then(
        (hit) =>
          hit ||
          fetch(req).then((r) => {
            if (r.ok && r.type === "basic") {
              const copia = r.clone();
              caches.open(CACHE).then((c) => c.put(req, copia));
            }
            return r;
          }),
      ),
    );
  }
});
