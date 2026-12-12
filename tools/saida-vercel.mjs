// Monta a pasta publico/ com o que vai para o ar, para a Vercel servir (vercel.json: buildCommand e outputDirectory).
// A lista é a mesma do .cpanel.yml (lida dele, para não haver duas listas): quem acrescentar uma pasta lá, publica aqui também.
// O .htaccess fica de fora: as regras dele estão no vercel.json.
// Uso: node tools/saida-vercel.mjs
import { readFileSync, rmSync, mkdirSync, cpSync, existsSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SAIDA = "publico";
const FORA = new Set([".htaccess"]);

const itens = [];
for (const linha of readFileSync(".cpanel.yml", "utf8").split(/\r?\n/)) {
  const m = linha.match(/\/bin\/cp (?:-R )?(.+?) \$DEPLOYPATH/);
  if (m) itens.push(...m[1].trim().split(/\s+/));
}
if (!itens.includes("index.html")) throw new Error("não achei a lista de arquivos no .cpanel.yml");

rmSync(SAIDA, { recursive: true, force: true });
mkdirSync(SAIDA);
for (const it of itens) {
  if (FORA.has(it)) continue;
  if (!existsSync(it)) throw new Error(`o .cpanel.yml lista "${it}", que não existe`);
  cpSync(it, join(SAIDA, it), { recursive: true });
}

let arquivos = 0, bytes = 0;
const contar = (d) => { for (const n of readdirSync(d)) { const p = join(d, n), s = statSync(p); if (s.isDirectory()) contar(p); else { arquivos++; bytes += s.size; } } };
contar(SAIDA);
console.log(`${SAIDA}/: ${arquivos} arquivos, ${(bytes / 1048576).toFixed(0)} MB (${itens.filter((i) => !FORA.has(i)).join(" ")})`);
