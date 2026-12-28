// Feed RSS delle notizie di Killa Records: si aggiorna da solo leggendo le notizie pubblicate dall'area admin.
// Solo lettura e solo notizie pubblicate. Verifica JWT disattivata: i lettori di feed non fanno accesso.
const SITO = "https://www.killarecordsgames.com";
const URL_FEED = "https://srkepkkkwrmutzcecrdw.supabase.co/functions/v1/killa-news-feed";
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// deno-lint-ignore no-control-regex
const x = (t: unknown) => String(t ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function sommario(n: Record<string, string>) {
  const t = (n.summary || n.body || "").replace(/\s+/g, " ").trim();
  return t.length <= 300 ? t : t.slice(0, 300).replace(/\s\S*$/, "") + "…";
}

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Usa GET", { status: 405 });
  const campi = "id,title,summary,body,category,image_url,published_at";
  const r = await fetch(`${SB_URL}/rest/v1/news?select=${campi}&status=eq.published&published_at=not.is.null&order=published_at.desc&limit=30`,
    { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
  if (!r.ok) {
    console.error("Lettura delle notizie non riuscita", r.status, await r.text());
    return new Response("Feed non disponibile", { status: 503 });
  }
  const notizie: Record<string, string>[] = await r.json();
  const voci = notizie.map((n) => {
    const link = `${SITO}/articolo?id=${encodeURIComponent(n.id)}`;
    const corpo = n.body.split(/\n{2,}/).map((p) => `<p>${x(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
    return `<item>
<title>${x(n.title)}</title>
<link>${x(link)}</link>
<guid isPermaLink="false">killarecords-${x(n.id)}</guid>
<pubDate>${new Date(n.published_at).toUTCString()}</pubDate>
<category>${x(n.category)}</category>
<description>${x(sommario(n))}</description>
<content:encoded>${x(corpo)}</content:encoded>${n.image_url ? `\n<media:content url="${x(n.image_url)}" medium="image"/>` : ""}
</item>`;
  });
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
<title>Killa Records</title>
<link>${SITO}/news</link>
<atom:link href="${URL_FEED}" rel="self" type="application/rss+xml"/>
<description>Le novità dalla redazione di Killa Records: musica, app, giochi accessibili e comunicati.</description>
<language>it</language>
${notizie[0] ? `<lastBuildDate>${new Date(notizie[0].published_at).toUTCString()}</lastBuildDate>` : ""}
${voci.join("\n")}
</channel>
</rss>`;
  return new Response(req.method === "HEAD" ? null : feed, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" },
  });
});
