import { Hono } from "hono";
import api_hello from "./api/hello.js";
import api_fixtures from "./api/fixtures.js";

const app = new Hono();
const apiApp = new Hono();

apiApp.route("/hello", api_hello);
apiApp.route("/fixtures", api_fixtures);

app.route("/api", apiApp);

// OpenAPI spec
const paths = {};
paths["/api/hello"] = { get: { responses: { 200: { description: "OK" } } } };
paths["/api/fixtures"] = { get: { responses: { 200: { description: "OK" } } } };
const spec = { openapi: "3.0.0", info: { title: "convrtr API", version: "1.0.0" }, paths };
app.get("/openapi.json", (c) => c.json(spec));





// ── Agent middleware ──────────────────────────────────────────────────────────

function htmlToMarkdown(html) {
  let md = html
    .replace(/<(script|style|noscript|svg|head)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, l, c) => '\n' + '#'.repeat(+l) + ' ' + c.replace(/<[^>]+>/g, '').trim() + '\n')
    .replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (_, c) => { const t = c.replace(/<[^>]+>/g, '').trim(); return t ? '\n' + t + '\n' : ''; })
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, c) => '**' + c.replace(/<[^>]+>/g, '').trim() + '**')
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, c) => '*' + c.replace(/<[^>]+>/g, '').trim() + '*')
    .replace(/<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, h, t) => { const l = t.replace(/<[^>]+>/g, '').trim(); return l ? '[' + l + '](' + h + ')' : ''; })
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n').trim();
  return md + '\n';
}

async function withAgentSupport(req, fetchAsset) {
  const url = new URL(req.url);
  const accept = req.headers.get('accept') || '';
  const wantsMarkdown = accept.includes('text/markdown');
  const agentMode = url.searchParams.get('mode') === 'agent';

  

  if (agentMode) {
    const info = {
      name: "convrtr",
      mcp: null,
      openapi: '/openapi.json',
      docs: null,
      agentSkills: null,
      discovery: '/.well-known/api-catalog',
    };
    return new Response(JSON.stringify(info, null, 2), {
      headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
    });
  }

  const res = await fetchAsset(req);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return res;

  const headers = new Headers(res.headers);
  headers.set('Link', "</openapi.json>; rel=\"service-desc\"; type=\"application/json\", </.well-known/api-catalog>; rel=\"api-catalog\"; type=\"application/linkset+json\"");

  if (wantsMarkdown) {
    const html = await res.text();
    const md = htmlToMarkdown(html);
    headers.set('content-type', 'text/markdown; charset=utf-8');
    headers.set('vary', 'Accept');
    headers.set('x-markdown-tokens', String(Math.ceil(md.length / 4)));
    return new Response(md, { status: res.status, headers });
  }

  return new Response(res.body, { status: res.status, headers });
}




// Serve static assets from Cloudflare Pages
app.all("/*", async (c) => {
  return withAgentSupport(c.req.raw, async (req) => {
    const res = await c.env.ASSETS.fetch(req);
    if (res.status === 404) return c.env.ASSETS.fetch(new URL("/index.html", req.url));
    return res;
  });
});

export default app;
