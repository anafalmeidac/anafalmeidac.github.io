/*
  Pré-renderiza o portfólio para o Google.

  O index.html monta matérias, destaques, coberturas e vídeos com JavaScript.
  Este script roda a página como um navegador faria e grava o HTML já montado
  dentro dos contêineres, entre os marcadores <!--pre--> e <!--/pre-->.
  O JavaScript da página continua funcionando igual: ele substitui esse conteúdo
  ao carregar, então quem visita não vê diferença.

  Também atualiza a data de modificação no sitemap.xml e no JSON-LD.

  Rode sempre que mudar W, VID ou SER no index.html:
    npm i --prefix /tmp/prerender jsdom@24
    NODE_PATH=/tmp/prerender/node_modules node tools/prerender.cjs
  (node_modules fica fora do repositório; não faça commit dele.)
*/
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");

const root = path.resolve(__dirname, "..");
const indexPath = path.join(root, "index.html");
const sitemapPath = path.join(root, "sitemap.xml");

/* contêineres preenchidos por innerHTML/textContent (seguros de pré-renderizar).
   Não inclua "tp": ele usa insertAdjacentHTML e duplicaria as opções. */
const IDS = ["stats", "beats", "feat", "chips", "count", "list", "more", "precount", "stabs", "spanel", "vgrid", "yr"];

const src = fs.readFileSync(indexPath, "utf8");

const vc = new VirtualConsole(); // silencia avisos de APIs que o jsdom não tem (fetch, etc.)
const dom = new JSDOM(src, {
  url: "https://anafalmeidac.github.io/",
  runScripts: "dangerously",
  pretendToBeVisual: true,
  virtualConsole: vc,
});
const doc = dom.window.document;

let out = src;
const done = [];
for (const id of IDS) {
  const el = doc.getElementById(id);
  if (!el) { console.warn(`aviso: #${id} não encontrado na página`); continue; }
  const html = el.innerHTML.trim();
  if (!html) { console.warn(`aviso: #${id} ficou vazio após o JavaScript`); continue; }
  const re = new RegExp(`(<(\\w+)\\b[^>]*\\bid="${id}"[^>]*>)(?:<!--pre-->[\\s\\S]*?<!--/pre-->)?(</\\2>)`);
  if (!re.test(out)) { console.warn(`aviso: não achei o contêiner vazio/marcado de #${id} no código`); continue; }
  out = out.replace(re, (_, open, _tag, close) => `${open}<!--pre-->${html}<!--/pre-->${close}`);
  done.push(id);
}
dom.window.close();

const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD
out = out.replace(/"dateModified":"\d{4}-\d{2}-\d{2}"/, `"dateModified":"${today}"`);
fs.writeFileSync(indexPath, out);

if (fs.existsSync(sitemapPath)) {
  const sm = fs.readFileSync(sitemapPath, "utf8").replace(/<lastmod>[^<]*<\/lastmod>/, `<lastmod>${today}</lastmod>`);
  fs.writeFileSync(sitemapPath, sm);
}

const b = new JSDOM(out).window.document.body;
b.querySelectorAll("script,style,noscript").forEach(n => n.remove());
const words = b.textContent.replace(/\s+/g, " ").trim().split(" ").length;
console.log(`ok: ${done.length} blocos pré-renderizados (${done.join(", ")}); ~${words} palavras no HTML; data ${today}`);
