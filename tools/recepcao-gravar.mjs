// Grava a recepção digital da Compasso para o capítulo "Recepção digital" de /sites/, com o rastro do zoom.
//   node tools/recepcao-gravar.mjs [assistente|agendamento|preconsulta|painel|todos] [notebook|celular|ambas]
//   node tools/recepcao-gravar.mjs --so-foco      (refaz só o foco.json e os vídeos a partir das gravações já feitas)
// Precisa do projeto vizinho ../compasso (com o dist gerado) e do ffmpeg no PATH.
//
// Como o tools/gravar-recepcao.mjs da Compasso: a página abre com ?gravar=<fluxo>, o módulo roda o roteiro fixo e o
// relógio só anda 1/30 s por quadro. A diferença: o notebook sai em 2× (2880×1800), para o zoom ficar nítido, e a cada
// quadro fica anotado onde está o "dedo" do roteiro, se ele está tocando e o que mudou na tela. Disso sai o foco.json:
// para cada vídeo, de 0,1 em 0,1 s, o centro e o zoom da "câmera" dentro da tela (assets/js/dispositivos.js, s-recepcao).
// As gravações brutas ficam em %TEMP%/wzs-recepcao (não vão para o repositório); os vídeos e o foco.json, em
// media/sites/compasso/recepcao/.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COMPASSO = path.resolve(RAIZ, "..", "compasso");
const SAIDA = path.join(RAIZ, "media", "sites", "compasso", "recepcao");
const BRUTO = path.join(os.tmpdir(), "wzs-recepcao");
fs.mkdirSync(BRUTO, { recursive: true });

const FLUXOS = { assistente: "", agendamento: "agendar/", preconsulta: "pre-consulta/", painel: "painel/" };
// o que o portfólio usa: o notebook nos passos do computador; o celular em todos (no celular só ele aparece)
const USADOS = { assistente: ["notebook", "celular"], agendamento: ["notebook", "celular"], preconsulta: ["celular"], painel: ["notebook", "celular"] };
const TELAS_V = {
  notebook: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  celular: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36" },
};
// vídeos do portfólio: tela grande e -leve (celular, rede lenta)
const SAIDAS = { notebook: [["", "2400:1500", 25], ["-leve", "1600:1000", 27]], celular: [["", "780:1688", 25], ["-leve", "540:1168", 27]] };
const FPS = 30, PASSO = 1000 / FPS, MAX_S = 16, SOBRA_S = 0.6;
const ff = (args, cwd) => { const r = spawnSync("ffmpeg", ["-nostdin", "-y", "-loglevel", "error", ...args], { cwd, encoding: "utf8" }); if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr); };

const soFoco = process.argv.includes("--so-foco");
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const qualF = args[0] && args[0] !== "todos" ? [args[0]] : Object.keys(FLUXOS);
const qualT = args[1] && args[1] !== "ambas" ? [args[1]] : ["notebook", "celular"];

if (!soFoco) {
  const nav_ = await import(pathToFileURL(path.join(COMPASSO, "tools", "nav.mjs")).href);
  const { servir } = await import(pathToFileURL(path.join(COMPASSO, "tools", "servidor.mjs")).href);
  const srv = await servir(path.join(COMPASSO, "dist"), 5256);
  const { chromium } = nav_.playwright();
  const nav = await chromium.launch({ executablePath: nav_.CHROME, args: nav_.ARGS_GPU });
  for (const f of qualF) for (const t of qualT) {
    if (!USADOS[f].includes(t)) continue;
    const nome = `${f}-${t}`, ini = Date.now();
    const ctx = await nav.newContext(TELAS_V[t]);
    const pg = await ctx.newPage();
    const erros = [];
    pg.on("pageerror", (e) => erros.push(e.message));
    await pg.clock.install();
    await pg.addInitScript(() => {
      try { Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true }); } catch { /* */ }
      // o que muda na tela: elementos que entram e elementos que trocam de estado (classe, marcado, aberto), menos o dedo
      window.__mud = [];
      const olha = () => new MutationObserver((lista) => {
        for (const m of lista) {
          const alvos = m.type === "childList" ? [...m.addedNodes].filter((n) => n.nodeType === 1) : [m.target];
          for (const e of alvos) if (!e.classList?.contains("rc-ponteiro")) window.__mud.push(e);
        }
      }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "aria-pressed", "aria-checked", "open", "hidden", "disabled"] });
      if (document.documentElement) olha(); else addEventListener("DOMContentLoaded", olha);
    });
    await pg.goto(`http://127.0.0.1:5256/${FLUXOS[f]}?gravar=${f}`, { waitUntil: "load" });
    await pg.evaluate(() => document.fonts.ready);
    for (let i = 0; i < 100; i++) {
      if (await pg.evaluate(() => !!(window.Recepcao && Recepcao.gravacao && Recepcao.gravacao.pronto))) break;
      await pg.clock.runFor(100); await pg.waitForTimeout(50);
    }
    await pg.clock.runFor(600); await pg.waitForTimeout(300);
    await pg.clock.pauseAt(new Date(await pg.evaluate(() => Date.now() + 100)));
    const cdp = await ctx.newCDPSession(pg);
    await cdp.send("Animation.enable");
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "rz-" + nome + "-"));
    await pg.evaluate(() => { window.__mud = []; Recepcao.gravacao.comecar(); });
    const rastro = [];
    let n = 0, gasto = 120, fimEm = null;
    while (n < MAX_S * FPS) {
      const t0 = Date.now();
      await cdp.send("Animation.setPlaybackRate", { playbackRate: Math.max(0.02, Math.min(1, PASSO / gasto)) });
      await pg.clock.runFor(PASSO);
      await pg.screenshot({ path: path.join(pasta, "q" + String(n).padStart(5, "0") + ".png") });
      rastro.push(await pg.evaluate(() => {
        const p = document.querySelector(".rc-ponteiro"), W = innerWidth, H = innerHeight;
        const m = (p && /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(p.style.transform)) || null;
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const e of window.__mud) {
          if (!e.isConnected) continue;
          const r = e.getBoundingClientRect();
          if (r.width < 2 || r.height < 2 || r.width * r.height > W * H * 0.6) continue; // a página inteira trocando não conta
          const a = Math.max(0, r.left), b = Math.max(0, r.top), c = Math.min(W, r.right), d = Math.min(H, r.bottom);
          if (c <= a || d <= b) continue;
          x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d);
        }
        window.__mud = [];
        const r = (v) => Math.round(v);
        return { x: m ? r(+m[1]) : null, y: m ? r(+m[2]) : null, toque: !!p?.classList.contains("rc-toque"), mud: x1 > x0 ? [r(x0), r(y0), r(x1), r(y1)] : null };
      }));
      n++;
      gasto = gasto * 0.7 + (Date.now() - t0) * 0.3;
      if (fimEm == null && (await pg.evaluate(() => Recepcao.gravacao.fim))) fimEm = n;
      if (fimEm != null && n >= fimEm + SOBRA_S * FPS) break;
    }
    const g = await pg.evaluate(() => ({ marcos: Recepcao.gravacao.marcos, erro: Recepcao.gravacao.erro || null }));
    await ctx.close();
    const vp = TELAS_V[t].viewport;
    ff(["-framerate", String(FPS), "-i", "q%05d.png", "-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-movflags", "+faststart", "-an", path.join(BRUTO, nome + ".mp4")], pasta);
    fs.rmSync(pasta, { recursive: true, force: true });
    fs.writeFileSync(path.join(BRUTO, nome + ".json"), JSON.stringify({ W: vp.width, H: vp.height, fps: FPS, marcos: g.marcos, rastro }));
    console.log(`${nome}: ${(n / FPS).toFixed(1)} s em ${((Date.now() - ini) / 1000).toFixed(0)} s${g.erro ? " · ERRO: " + g.erro : ""}${erros.length ? " · " + erros.join(" | ") : ""}`);
  }
  await nav.close(); srv.close();
}

// ---------- foco: para onde a câmera olha dentro da tela ----------
// Como um gravador de tela com zoom automático: abre a tela inteira, chega perto de onde o dedo vai tocar (um pouco
// antes do toque), acompanha com mola, olha para o que acabou de mudar quando o dedo para, e no fim abre de novo para
// mostrar o resultado. Tudo em frações da tela (0–1); z = quanto aproxima (1 = tela inteira).
// Por vídeo: quanto aproxima (z) e, quando o dedo para e o assunto está em outro lugar, para onde olhar (olhar: de, até, x, y).
// No notebook o zoom recorta a tela; no celular quem aproxima é o aparelho inteiro (a largura nunca é cortada, então
// as linhas de texto ficam inteiras) e só o y conta: ele sobe ou desce até o ponto.
const AJUSTE = {
  "assistente-notebook": { z: 1.65 },
  "assistente-celular": { z: 1.7 },
  "agendamento-notebook": { z: 1.6 },
  "agendamento-celular": { z: 1.7 },
  "preconsulta-celular": { z: 1.6 },
  // depois do toque no paciente novo, o resumo abre à direita (no celular, por cima da lista) e rola sozinho
  "painel-notebook": { z: 1.55, olhar: [[2.9, 99, 0.64, 0.52]] },
  "painel-celular": { z: 1.5, olhar: [[2.9, 99, 0.5, 0.5]] },
};
function foco(dados, nome) {
  const { W, H, fps, rastro } = dados, n = rastro.length, aj = AJUSTE[nome] || { z: 1.5 }, Z = aj.z;
  // posição do dedo (enquanto ele ainda não existe, o centro); antecipa 0,35 s: a câmera chega antes do toque
  const dedo = rastro.map((q) => (q.x == null ? null : [q.x / W, q.y / H]));
  // antes da primeira ação o dedo fica parado num canto qualquer: a câmera já olha para onde ele vai
  let mexe = dedo.findIndex((d, i) => i && d && dedo[i - 1] && Math.hypot(d[0] - dedo[i - 1][0], d[1] - dedo[i - 1][1]) > 0.002);
  if (mexe > 0) { const ida = dedo[Math.min(n - 1, mexe + Math.round(0.5 * fps))]; for (let i = 0; i < mexe; i++) dedo[i] = ida; }
  const ad = Math.round(0.35 * fps);
  const mira = [];
  let ultMud = null, ultMudEm = -1e9, ultDedoMov = 0;
  for (let i = 0; i < n; i++) {
    const d = dedo[Math.min(n - 1, i + ad)] || dedo[i];
    const prev = dedo[Math.max(0, i - 1)];
    if (d && prev && Math.hypot(d[0] - prev[0], d[1] - prev[1]) > 0.002) ultDedoMov = i;
    const q = rastro[Math.min(n - 1, i + Math.round(0.1 * fps))];
    if (q.mud) { ultMud = [(q.mud[0] + q.mud[2]) / 2 / W, (q.mud[1] + q.mud[3]) / 2 / H]; ultMudEm = i; }
    // o dedo parado há mais de 0,5 s e algo mudou longe dele: a câmera vai ver o que mudou (a resposta do assistente, o resumo)
    let alvo = d || [0.5, 0.5];
    if (ultMud && i - ultDedoMov > 0.5 * fps && i - ultMudEm < 1.2 * fps) alvo = [alvo[0] * 0.35 + ultMud[0] * 0.65, alvo[1] * 0.35 + ultMud[1] * 0.65];
    for (const [de, ate, x, y] of aj.olhar || []) if (i / fps >= de && i / fps < ate) alvo = [x, y];
    mira.push(alvo);
  }
  // zoom: tela inteira no começo (0,7 s) e no fim (1,1 s); perto no meio
  const z = rastro.map((_, i) => {
    const t = i / fps, dur = n / fps;
    const entra = Math.min(1, Math.max(0, (t - 0.7) / 0.9)), sai = Math.min(1, Math.max(0, (dur - 1.1 - t) / 0.9));
    const e = Math.min(entra, sai), s = e * e * (3 - 2 * e);
    return 1 + (Z - 1) * s;
  });
  // mola criticamente amortecida sobre a mira (a câmera não dá trancos), e o quadro nunca sai da tela
  const out = [];
  let cx = 0.5, cy = 0.5, vx = 0, vy = 0;
  const w = 5.2, dt = 1 / fps;
  for (let i = 0; i < n; i++) {
    const [mx, my] = mira[i];
    const ax = w * w * (mx - cx) - 2 * w * vx, ay = w * w * (my - cy) - 2 * w * vy;
    vx += ax * dt; vy += ay * dt; cx += vx * dt; cy += vy * dt;
    const meia = 0.5 / z[i];
    const x = Math.min(1 - meia, Math.max(meia, 0.5 + (cx - 0.5) * Math.min(1, (z[i] - 1) / (Z - 1 || 1)) )), y = Math.min(1 - meia, Math.max(meia, 0.5 + (cy - 0.5) * Math.min(1, (z[i] - 1) / (Z - 1 || 1))));
    if (i % 3 === 0) out.push(Math.round(x * 1000), Math.round(y * 1000), Math.round(z[i] * 100));
  }
  // compacto (vai dentro da página): x e y em milésimos da tela, zoom em centésimos, um ponto a cada 0,1 s
  // marcos: o que acontece em cada momento (vira a legenda ao lado do aparelho), em ms desde o começo do vídeo
  return { passo: 3 / fps, d: out, marcos: dados.marcos.map((m) => [m.t, m.texto]) };
}

const focoArq = path.join(SAIDA, "foco.json");
const focoTudo = fs.existsSync(focoArq) ? JSON.parse(fs.readFileSync(focoArq, "utf8")) : {};
for (const f of Object.keys(FLUXOS)) for (const t of USADOS[f]) {
  const nome = `${f}-${t}`, j = path.join(BRUTO, nome + ".json"), mp4 = path.join(BRUTO, nome + ".mp4");
  if (!fs.existsSync(j)) continue;
  if (!qualF.includes(f) || !qualT.includes(t)) continue;
  const dados = JSON.parse(fs.readFileSync(j, "utf8"));
  focoTudo[nome] = foco(dados, nome);
  for (const [suf, esc, crf] of SAIDAS[t]) {
    const alvo = path.join(SAIDA, `${nome}${suf}.mp4`);
    if (fs.existsSync(alvo) && fs.statSync(alvo).mtimeMs >= fs.statSync(mp4).mtimeMs) continue; // já codificado desta gravação
    ff(["-i", mp4, "-an", "-vf", `scale=${esc}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", String(crf), "-profile:v", "high", "-movflags", "+faststart", "-r", "30", path.join(SAIDA, `${nome}${suf}.mp4`)]);
  }
  // pôster: o primeiro quadro (o vídeo começa do começo quando o passo entra)
  if (!fs.existsSync(path.join(SAIDA, `${nome}.webp`)) || fs.statSync(path.join(SAIDA, `${nome}.webp`)).mtimeMs < fs.statSync(mp4).mtimeMs) ff(["-i", path.join(SAIDA, `${nome}.mp4`), "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", path.join(SAIDA, `${nome}.webp`)]);
  const kb = (s) => Math.round(fs.statSync(path.join(SAIDA, `${nome}${s}.mp4`)).size / 1024);
  console.log(`${nome}: ${kb("")} KB · leve ${kb("-leve")} KB · ${focoTudo[nome].d.length / 3} pontos de foco`);
}
fs.writeFileSync(focoArq, JSON.stringify(focoTudo) + "\n");
console.log("foco: " + path.relative(RAIZ, focoArq));
