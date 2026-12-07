// Maleta de couro em 3D do capítulo "O que vem na maleta" (Sites).
// Tudo é geometria e textura desenhada aqui, sem arquivo de modelo: couro com grão (mapa de normais gerado), pesponto,
// fechos, dobradiças e friso dourados, forro creme, berço de veludo com um nicho por peça e as cinco peças do site.
// O capítulo tem dois atos (06/12/2026: as pessoas liam o valor de mercado como se fosse o preço da WZS):
//   noite — o mercado: a maleta fica FECHADA, no escuro, e as peças aparecem soltas, fora dela, cada uma com a etiqueta
//           do valor de mercado (em vinho, a cor da conta); depois as cinco juntas, que é a conta;
//   virada — a WZS: as peças somem do ar, os fechos estalam, a tampa abre e sai a luz; as peças já estão nos nichos.
// O fundo escuro e a volta da luz no papel são do mundo.js (setNoite); aqui ficam a maleta, as peças e o facho.
// O movimento corre pelo tempo: a rolagem só escolhe o passo (FAIXAS, igual ao capítulo em tools/jornadas.mjs).
// Só é baixada e montada quando a pessoa chega perto do capítulo (dispositivos.js, pedirMaleta), e a montagem é dividida em
// etapas, uma por quadro, com as texturas enviadas à placa de vídeo uma a uma: a rolagem não trava enquanto a maleta é feita.
import * as THREE from "three";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (x) => x * x * (3 - 2 * x);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const volta = (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);   // passa um pouco do ponto e assenta

// intro até 0,08 · uma faixa igual por peça até 0,70 · a conta até 0,86 · a virada (a maleta abre, com a luz) até o fim
export const FAIXAS = { intro: 0.08, soma: 0.7, fecho: 0.86 };
const passoDe = (p, n) => (p < FAIXAS.intro ? -1 : p >= FAIXAS.fecho ? n + 1 : p >= FAIXAS.soma ? n : Math.min(n - 1, Math.floor(((p - FAIXAS.intro) / (FAIXAS.soma - FAIXAS.intro)) * n)));

// medidas da maleta (largura, profundidade, altura da base e da tampa, raio dos cantos, espessura da parede)
const L = 2.6, P = 1.7, HB = 0.44, HT = 0.24, R = 0.16, E = 0.05, HF = 0.24;
const ABRE = 1.84;                 // ângulo da tampa aberta (passa um pouco de 90°)
const A_TAMPA = Math.PI - ABRE;    // inclinação de uma peça paralela à tampa aberta
const INCLINA = 0.86;              // quanto a peça em destaque deita para trás até encarar a câmera
const TW = 1.0, TH = 0.6, FURO = 62, TPX = 640, TPY = 384;   // etiqueta: tamanho na cena, e o furo e o tamanho no desenho
const FX = (FURO / TPX) * TW, FZ = (FURO / TPY) * TH;
const MINI = 0.68;                 // tamanho da etiqueta quando as cinco peças aparecem juntas (a conta)
const FOCO = 1.3;                  // quanto a peça em destaque e a etiqueta dela crescem além do tamanho que cabe na tampa
const RETO = 0.6;                  // quanto a peça em destaque desfaz o giro da maleta para ficar de frente (1 = toda)
// peças, na ordem de conteudo/site.mjs (sites.maleta.itens): posição do nicho, tamanho, escala em destaque (esc) e na conta (mini);
// giro: quanto a peça gira no próprio plano quando em destaque; preso: onde o fio da etiqueta amarra;
// na conta as peças formam duas colunas na frente da tampa: col é a coluna e lin a altura, medida da dobradiça
const PECAS = [
  { id: "site", x: -0.6, z: -0.31, w: 1.0, d: 0.62, ry: 0, esc: 1.22, mini: 0.46, col: -0.61, lin: 1.4 },
  { id: "chat", x: 0.2, z: -0.31, w: 0.32, d: 0.66, ry: 0, esc: 1.32, mini: 0.6, col: -0.61, lin: 0.88 },
  { id: "agenda", x: 0.8, z: -0.33, w: 0.5, d: 0.5, ry: 0, esc: 1.5, mini: 0.7, col: -0.61, lin: 0.4 },
  { id: "prancheta", x: -0.78, z: 0.44, w: 0.42, d: 0.56, ry: Math.PI / 2, esc: 1.5, mini: 0.68, col: 0.63, lin: 1.14 },   // deitada de lado no nicho
  { id: "chave", x: 0.03, z: 0.44, w: 0.82, d: 0.22, ry: 0, esc: 1.25, mini: 0.56, col: 0.63, lin: 0.66, giro: 0.5, preso: [0.3, -0.07] },
];
// largura e altura que a peça ocupa na tela quando girada no próprio plano
const ocupa = (d, g = 0) => { const c = Math.abs(Math.cos(g)), s = Math.abs(Math.sin(g)); return [d.w * c + d.d * s, d.w * s + d.d * c]; };
// largura do par mais largo (a peça em destaque, o vão e a etiqueta), antes de crescer: é ele que decide quanto cabe na tela
const PAR = Math.max(...PECAS.map((d) => ocupa(d, d.giro)[0] * d.esc)) + TW + 0.1;
const DESVIO = 0.16;               // o par fica um pouco à esquerda do meio da maleta: o giro dela e a perspectiva o empurram para a direita

// ---------- formas ----------
function rr(w, h, r, cx = 0, cy = 0, alvo = new THREE.Shape()) {
  const x = cx - w / 2, y = cy - h / 2;
  alvo.moveTo(x + r, y); alvo.lineTo(x + w - r, y); alvo.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  alvo.lineTo(x + w, y + h - r); alvo.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  alvo.lineTo(x + r, y + h); alvo.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  alvo.lineTo(x, y + r); alvo.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return alvo;
}
const anel = (w, d, r, esp) => { const s = rr(w, d, r); s.holes.push(rr(w - 2 * esp, d - 2 * esp, Math.max(0.01, r - esp), 0, 0, new THREE.Path())); return s; };
// extrusão "em pé": a forma fica no chão (x, z) e a altura sobe em y, de 0 até alt, com as quinas arredondadas
function extr(forma, alt, bisel = 0.012, seg = 3, curvas = 8) {
  const g = new THREE.ExtrudeGeometry(forma, { depth: Math.max(0.001, alt - 2 * bisel), bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelOffset: -bisel, bevelSegments: seg, curveSegments: curvas });
  g.translate(0, 0, bisel); g.rotateX(-Math.PI / 2); return g;
}
// chapa de frente (espessura em z), para os fechos e os pés da alça
const chapa = (w, h, t, r = 0.025) => { const g = extr(rr(w, h, r), t, Math.min(0.006, t / 3), 2, 5); g.rotateX(Math.PI / 2); return g; };
// folha deitada (virada para cima, com o alto da textura para o fundo da maleta)
const folha = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
// pesponto: um pequeno traço deitado a cada passo do contorno
function pesponto(w, d, r, y, passo = 0.062, comp = 0.036, larg = 0.011) {
  const cam = rr(w, d, r), pts = cam.getSpacedPoints(Math.round(cam.getLength() / passo)), pos = [], idx = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / n, uy = (b.y - a.y) / n;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, k = pos.length / 3;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(mx + (s * ux * comp - t * uy * larg) / 2, y, -(my + (s * uy * comp + t * ux * larg) / 2));
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

// ---------- texturas desenhadas ----------
const tela2d = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
const cor = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
// Impresso nítido. As peças aparecem na tela bem menores que o desenho delas, e o filtro normal mistura dois níveis reduzidos
// da textura: o texto sai borrado. Aqui a amostra é puxada para o nível mais fino (viés negativo), com o filtro anisotrópico no máximo.
const VIES = "-0.9";
const nitido = (mat) => {
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.split("#include <map_fragment>").join(THREE.ShaderChunk.map_fragment.split("texture2D( map, vMapUv )").join(`texture2D( map, vMapUv, ${VIES} )`)); };
  mat.customProgramCacheKey = () => "nitido" + VIES; return mat;
};
// papel e telas: sem luz nem tom de câmera, para a cor e o contraste saírem iguais aos do desenho (a luz do estúdio lavava o texto)
const impresso = (map, extra) => nitido(new THREE.MeshBasicMaterial({ map, toneMapped: false, ...extra }));
const SANS = '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif', SERIFA = '"Cormorant Garamond", Georgia, serif';
const VINHO = "#3b4a63";           // a cor da conta do mercado (a mesma de --mercado no CSS): era vinho, virou ardósia em 06/12/2026 ("as cores não bateram")
function caixa(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }
function quebrar(x, txt, largura) { const out = []; let l = ""; for (const p of txt.split(" ")) { const t = l ? l + " " + p : p; if (x.measureText(t).width > largura && l) { out.push(l); l = p; } else l = t; } if (l) out.push(l); return out; }
// grão do couro: manchas arredondadas (as "células") formam um relevo, e dele sai um mapa de normais que se repete sem emenda.
// Tudo é conta em memória (sem canvas: desenhar e ler os pixels de volta custava ~150 ms e travava a rolagem).
function graoCouro(tam = 256) {
  const h = new Float32Array(tam * tam);
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 1500; n++) {
    const r = 3 + rnd() * 6.5, px = rnd() * tam, py = rnd() * tam, x0 = Math.floor(px - r), x1 = Math.ceil(px + r), y0 = Math.floor(py - r), y1 = Math.ceil(py + r);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - px, y + 0.5 - py); if (d >= r) continue;
      const q = ((y + tam) % tam) * tam + ((x + tam) % tam); h[q] += (1 - h[q]) * 0.55 * (1 - d / r);   // soma como tinta branca translúcida
    }
  }
  const o = new Uint8Array(tam * tam * 4), at = (i, j) => h[((j + tam) % tam) * tam + ((i + tam) % tam)];
  for (let j = 0; j < tam; j++) for (let i = 0; i < tam; i++) {
    const dx = (at(i + 1, j) - at(i - 1, j)) * 2.4, dy = (at(i, j + 1) - at(i, j - 1)) * 2.4, n = 1 / Math.hypot(dx, dy, 1), q = (j * tam + i) * 4;
    o[q] = (-dx * n * 0.5 + 0.5) * 255; o[q + 1] = (dy * n * 0.5 + 0.5) * 255; o[q + 2] = (n * 0.5 + 0.5) * 255; o[q + 3] = 255;
  }
  const t = new THREE.DataTexture(o, tam, tam, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4.5, 4.5); t.anisotropy = 4;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// etiqueta de preço, de papel: o canto do furo é chanfrado; "NO MERCADO" em cima, o valor grande e o tipo (valor único, por mês…)
function desenharEtiqueta(x, W, H, e, famValor = SERIFA) {
  x.clearRect(0, 0, W, H);
  const ch = 96, r = 34;
  x.beginPath(); x.moveTo(ch, 0); x.lineTo(W - r, 0); x.quadraticCurveTo(W, 0, W, r); x.lineTo(W, H - r); x.quadraticCurveTo(W, H, W - r, H);
  x.lineTo(r, H); x.quadraticCurveTo(0, H, 0, H - r); x.lineTo(0, ch); x.closePath();
  x.fillStyle = "#fdfaf1"; x.fill();
  // o friso, o ilhós e o "NO MERCADO" são em ardósia (VINHO, que já foi vinho), não em ouro: o ouro é a cor da WZS, e a etiqueta é a conta do mercado
  x.save(); x.clip(); x.strokeStyle = VINHO; x.lineWidth = 16; x.stroke(); x.restore();   // só a metade de dentro do traço
  x.fillStyle = VINHO; x.beginPath(); x.arc(FURO, FURO, 21, 0, 7); x.fill(); x.fillStyle = "#0b1020"; x.beginPath(); x.arc(FURO, FURO, 9, 0, 7); x.fill();
  // letras grandes, pesadas e escuras: na tela a etiqueta tem menos da metade deste tamanho
  const cx = W / 2 + 16; x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.fillStyle = VINHO; x.font = `700 56px ${SANS}`; x.letterSpacing = "7px"; x.fillText("NO MERCADO", cx + 4, 98); x.letterSpacing = "0px";
  x.fillStyle = VINHO; x.fillRect(cx - 200, 120, 400, 5);
  const rot = e.rotulo && e.rotulo !== "no mercado" ? e.rotulo : "";
  x.fillStyle = "#1f2735"; x.font = `600 42px ${SANS}`; if (rot) x.fillText(rot, cx, 172);
  let px = famValor === SANS ? 126 : 152;
  x.font = `700 ${px}px ${famValor}`; while (x.measureText(e.valor).width > W - 96 && px > 50) { px -= 4; x.font = `700 ${px}px ${famValor}`; }
  x.fillStyle = "#0f1724"; x.fillText(e.valor, cx, ((rot ? 184 : 136) + 304) / 2 + px * 0.31);
  x.fillStyle = "#1f2735"; let pt = 46; x.font = `600 ${pt}px ${SANS}`; while (x.measureText(e.tipo || "").width > W - 90 && pt > 24) { pt -= 2; x.font = `600 ${pt}px ${SANS}`; }
  x.fillText(e.tipo || "", cx, H - 32);
}
// conversa do assistente na tela do celular
function desenharChat(x, W, H) {
  x.fillStyle = "#f4efe6"; x.fillRect(0, 0, W, H);
  x.fillStyle = "#0f1724"; x.fillRect(0, 0, W, 138);
  x.fillStyle = "#c8a24c"; x.beginPath(); x.arc(56, 78, 30, 0, 7); x.fill();
  x.fillStyle = "#fff"; x.font = `700 34px ${SANS}`; x.textAlign = "left"; x.textBaseline = "alphabetic"; x.fillText("Assistente", 102, 72);
  x.fillStyle = "#d7dce5"; x.font = `500 24px ${SANS}`; x.fillText("automático · na hora", 102, 106);
  // poucas falas, em letra grande: o celular aparece com um terço deste tamanho
  const balao = (txt, y, dir) => {
    x.font = `500 30px ${SANS}`; const ls = quebrar(x, txt, W * 0.7), bw = Math.max(...ls.map((l) => x.measureText(l).width), 90) + 44, bh = ls.length * 38 + 30, bx = dir ? W - bw - 20 : 20;
    x.fillStyle = dir ? "#e6d199" : "#ffffff"; caixa(x, bx, y, bw, bh, 24); x.fill();
    x.fillStyle = "#0f1724"; ls.forEach((l, i) => x.fillText(l, bx + 22, y + 44 + i * 38));
    return y + bh + 18;
  };
  let y = 160;
  y = balao("Olá! Sou o assistente automático da clínica.", y, false);
  y = balao("Atendem pelo meu convênio?", y, true);
  balao("Atendemos, sim. Quer ver os horários livres?", y, false);
  x.fillStyle = "#fff"; caixa(x, 18, H - 84, W - 36, 62, 31); x.fill(); x.fillStyle = "#7d8696"; x.font = `500 26px ${SANS}`; x.fillText("Mensagem", 46, H - 44);
}
// folha do mês com os horários livres e um marcado
function desenharAgenda(x, W, H) {
  x.fillStyle = "#fffdf8"; x.fillRect(0, 0, W, H);
  x.fillStyle = "#0f1724"; x.fillRect(0, 0, W, 100);
  x.fillStyle = "#f0dfae"; x.font = `700 46px ${SANS}`; x.textAlign = "left"; x.textBaseline = "alphabetic"; x.letterSpacing = "5px"; x.fillText("AGENDA", 32, 68); x.letterSpacing = "0px";
  x.fillStyle = "#e3e7ee"; x.font = `600 27px ${SANS}`; x.textAlign = "right"; x.fillText("horários livres", W - 30, 65);
  const cw = (W - 56) / 7, ch = 56, y0 = 150; x.textAlign = "center";
  "DSTQQSS".split("").forEach((d, i) => { x.fillStyle = "#5d6675"; x.font = `700 24px ${SANS}`; x.fillText(d, 28 + cw * (i + 0.5), 136); });
  const livres = [9, 10, 12, 16, 17, 19, 23, 24, 26], marcado = 18;
  for (let d = 1; d <= 30; d++) {
    const col = (d + 1) % 7, lin = Math.floor((d + 1) / 7), cx = 28 + cw * (col + 0.5), cy = y0 + ch * (lin + 0.5);
    if (d === marcado) { x.fillStyle = "#0f1724"; x.beginPath(); x.arc(cx, cy, 26, 0, 7); x.fill(); x.fillStyle = "#f0dfae"; }
    else if (livres.includes(d)) { x.fillStyle = "#ecdcae"; x.beginPath(); x.arc(cx, cy, 26, 0, 7); x.fill(); x.fillStyle = "#4f3c0c"; }
    else x.fillStyle = "#6b7482";
    x.font = `700 28px ${SANS}`; x.fillText(String(d), cx, cy + 10);
  }
  x.fillStyle = "#f3ead2"; caixa(x, 24, H - 76, W - 48, 58, 16); x.fill();
  x.fillStyle = "#0f1724"; x.font = `700 27px ${SANS}`; x.textAlign = "left"; x.fillText("Dia 18 · 14h30", 44, H - 37);
  x.fillStyle = "#1f7a4b"; x.textAlign = "right"; x.fillText("confirmada ✓", W - 44, H - 37);
}
// ficha da pré-consulta
function desenharFicha(x, W, H) {
  x.fillStyle = "#fffdf8"; x.fillRect(0, 0, W, H);
  x.fillStyle = "#0f1724"; x.font = `700 50px ${SERIFA}`; x.textAlign = "left"; x.textBaseline = "alphabetic"; x.fillText("Pré-consulta", 30, 90);
  x.fillStyle = "#7a5d17"; x.font = `700 21px ${SANS}`; x.letterSpacing = "2.5px"; x.fillText("RESUMO PARA O MÉDICO", 32, 126); x.letterSpacing = "0px";
  x.strokeStyle = "#d9c690"; x.lineWidth = 3; x.beginPath(); x.moveTo(30, 148); x.lineTo(W - 30, 148); x.stroke();
  ["Motivo da consulta", "Sintomas e duração", "Remédios em uso", "Alergias", "Exames recentes"].forEach((t, i) => {
    const y = 198 + i * 64;
    x.fillStyle = "#b8923a"; caixa(x, 30, y - 26, 34, 34, 9); x.fill();
    x.strokeStyle = "#fff"; x.lineWidth = 5; x.beginPath(); x.moveTo(38, y - 9); x.lineTo(45, y - 1); x.lineTo(57, y - 17); x.stroke();
    x.fillStyle = "#0f1724"; x.font = `600 27px ${SANS}`; x.fillText(t, 80, y);
    x.fillStyle = "#ddd5c0"; caixa(x, 80, y + 13, (W - 130) * (0.55 + ((i * 37) % 40) / 100), 10, 5); x.fill();
  });
  x.fillStyle = "#f3ead2"; caixa(x, 26, H - 70, W - 52, 50, 12); x.fill();
  x.fillStyle = "#5a4410"; x.font = `700 22px ${SANS}`; x.fillText("consentimento registrado", 44, H - 37);
}

// ---------- a maleta ----------
export async function criarMaleta({ etiquetas = [], tela = "", fonte = "", leve = false, renderer = null } = {}) {
  const grupo = new THREE.Group(); grupo.visible = false;
  const seg = leve ? 5 : 9, redesenhar = [];
  const pausa = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));   // deixa o quadro ser desenhado e continua depois
  const sobe = (t) => { try { renderer?.initTexture?.(t); } catch { } return t; };          // envia a textura já, fora do primeiro desenho
  // A serifa do site traz algarismos de texto (o 3 e o 9 descem da linha). No HTML o CSS pede os alinhados (lining-nums), mas o
  // canvas não tem esse controle: a mesma fonte é carregada de novo com o recurso ligado. Onde o navegador não aplica o recurso,
  // o valor da etiqueta sai na DM Sans, que já tem os algarismos alinhados.
  let famValor = SANS;
  const alinhada = (async () => {
    if (!fonte || typeof FontFace === "undefined") return;
    const f = new FontFace("Cormorant Alinhada", `url("${fonte}")`, { weight: "400 700", featureSettings: '"lnum"' });
    await f.load(); document.fonts.add(f);
    const x = tela2d(4, 4)[1]; x.font = '700 100px "Cormorant Alinhada"';
    if (x.measureText("3").actualBoundingBoxDescent < 12) famValor = `"Cormorant Alinhada", ${SERIFA}`;
  })().catch(() => { });
  // espera as fontes (no máximo 1,5 s) para desenhar as texturas com texto uma vez só; se demorarem mais, são redesenhadas depois
  const fontes = alinhada.then(() => document.fonts?.load?.(`700 60px ${SERIFA}`)).then(() => document.fonts?.load?.(`600 30px ${SANS}`)).catch(() => { });
  const aTempo = await Promise.race([fontes.then(() => true), new Promise((r) => setTimeout(() => r(false), 1500))]);
  const couro = new THREE.MeshPhysicalMaterial({ color: "#151c2e", roughness: 0.5, metalness: 0, clearcoat: 0.32, clearcoatRoughness: 0.5, normalMap: sobe(graoCouro()), normalScale: new THREE.Vector2(0.6, 0.6), envMapIntensity: 0.95 });
  await pausa();
  const forro = new THREE.MeshStandardMaterial({ color: "#efe6d0", roughness: 0.95, metalness: 0 });
  // veludo do berço e do painel da tampa: o brilho rasante (sheen) é o que faz parecer tecido e não plástico
  const veludo = leve ? new THREE.MeshStandardMaterial({ color: "#1c2540", roughness: 1, metalness: 0 })
    : new THREE.MeshPhysicalMaterial({ color: "#182039", roughness: 1, metalness: 0, sheen: 0.8, sheenColor: new THREE.Color("#4d5c96"), sheenRoughness: 0.5 });
  const chaoNicho = new THREE.MeshStandardMaterial({ color: "#0f1629", roughness: 1, metalness: 0 });
  const branco = new THREE.MeshStandardMaterial({ color: "#f6f2ea", roughness: 0.8, metalness: 0 });
  const grafite = new THREE.MeshStandardMaterial({ color: "#1d2330", roughness: 0.42, metalness: 0.6 });
  const madeira = new THREE.MeshStandardMaterial({ color: "#5a3d24", roughness: 0.7, metalness: 0 });
  const ouro = new THREE.MeshStandardMaterial({ color: "#c39a42", metalness: 1, roughness: 0.34, envMapIntensity: 1.05 });
  const aco = new THREE.MeshPhysicalMaterial({ color: "#d4d8de", metalness: 1, roughness: 0.22, envMapIntensity: 1.2 });
  const linha = new THREE.MeshBasicMaterial({ color: "#cdbb8c", side: THREE.DoubleSide });
  // de noite (o ato do mercado) o reflexo do estúdio quase apaga em todos eles: a maleta fica na penumbra
  const reflexo = [couro, forro, veludo, chaoNicho, branco, grafite, madeira, ouro, aco].map((mat) => [mat, mat.envMapIntensity ?? 1]);
  const m = (g, mat, pai) => { const o = new THREE.Mesh(g, mat); pai.add(o); return o; };
  const LI = L - 2 * E, PIN = P - 2 * E, RI = R - E;   // vão interno

  // sombra de contato no "chão"
  {
    const [c, x] = tela2d(128, 128), g = x.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, "rgba(15,23,36,.5)"); g.addColorStop(0.55, "rgba(15,23,36,.2)"); g.addColorStop(1, "rgba(15,23,36,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const s = m(folha(L * 1.5, P * 1.7), new THREE.MeshBasicMaterial({ map: sobe(cor(c)), transparent: true, depthWrite: false, toneMapped: false }), grupo); s.position.set(0, -0.012, 0.08); s.renderOrder = -1;
  }

  // ----- base: paredes de couro, fundo, forro, friso dourado e o berço de veludo com os nichos
  const base = new THREE.Group(); grupo.add(base);
  m(extr(anel(L, P, R, E), HB, 0.014, 3, seg), couro, base);
  m(extr(rr(L - 0.012, P - 0.012, R), 0.05, 0.014, 2, seg), couro, base);
  m(extr(anel(LI, PIN, RI, 0.014), HB - 0.035, 0, 1, seg), forro, base).position.y = 0.03;
  m(extr(anel(L - 0.016, P - 0.016, R - 0.008, 0.024), 0.013, 0.003, 1, seg), ouro, base).position.y = HB;
  const berco = rr(LI - 0.028, PIN - 0.028, RI - 0.014);
  for (const d of PECAS) { const [nw, nd] = d.ry ? [d.d, d.w] : [d.w, d.d]; berco.holes.push(rr(nw + 0.05, nd + 0.05, 0.04, d.x, -d.z, new THREE.Path())); }
  m(extr(berco, HF, 0.012, 2, 5), veludo, base).position.y = 0.05;
  const chao = m(new THREE.ShapeGeometry(rr(LI - 0.03, PIN - 0.03, RI - 0.015)), chaoNicho, base); chao.rotation.x = -Math.PI / 2; chao.position.y = 0.192;
  // plaqueta gravada no canto livre do berço
  const [cPlaca, xPlaca] = tela2d(512, 256);
  const desenharPlaca = () => {
    const g = xPlaca.createLinearGradient(0, 0, 512, 256); g.addColorStop(0, "#e2c877"); g.addColorStop(0.5, "#c8a24c"); g.addColorStop(1, "#a9853a"); xPlaca.fillStyle = g; xPlaca.fillRect(0, 0, 512, 256);
    xPlaca.strokeStyle = "rgba(60,44,10,.5)"; xPlaca.lineWidth = 4; caixa(xPlaca, 14, 14, 484, 228, 18); xPlaca.stroke();
    xPlaca.fillStyle = "#2a1f05"; xPlaca.textAlign = "center"; xPlaca.textBaseline = "alphabetic"; xPlaca.font = `700 76px ${SERIFA}`; xPlaca.fillText("WZS Studio", 256, 124);
    xPlaca.font = `700 27px ${SANS}`; xPlaca.letterSpacing = "4px"; xPlaca.fillText("RECEPÇÃO DIGITAL", 258, 182); xPlaca.letterSpacing = "0px";
  };
  desenharPlaca(); const tPlaca = sobe(cor(cPlaca)); redesenhar.push(() => { desenharPlaca(); tPlaca.needsUpdate = true; });
  const placa = m(folha(0.5, 0.25), nitido(new THREE.MeshStandardMaterial({ map: tPlaca, metalness: 0.3, roughness: 0.46 })), base); placa.position.set(0.82, 0.05 + HF + 0.003, 0.44);
  reflexo.push([placa.material, 1]);
  // espelhos dos fechos, dobradiças e a alça (na frente)
  for (const x of [-0.78, 0.78]) m(chapa(0.26, 0.13, 0.026), ouro, base).position.set(x, HB - 0.105, P / 2);
  for (const x of [-0.8, 0.8]) { const d = m(new THREE.CylinderGeometry(0.024, 0.024, 0.28, 12), ouro, base); d.rotation.z = Math.PI / 2; d.position.set(x, HB + 0.006, -P / 2 - 0.012); }
  {
    const y0 = HB * 0.5, zf = P / 2;
    for (const x of [-0.43, 0.43]) m(chapa(0.12, 0.14, 0.05), ouro, base).position.set(x, y0, zf);
    const pts = [[-0.43, y0, zf + 0.04], [-0.41, y0 - 0.03, zf + 0.2], [-0.22, y0 - 0.06, zf + 0.31], [0.22, y0 - 0.06, zf + 0.31], [0.41, y0 - 0.03, zf + 0.2], [0.43, y0, zf + 0.04]].map((q) => new THREE.Vector3(...q));
    m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), leve ? 20 : 32, 0.042, leve ? 8 : 12), couro, base);
  }
  await pausa();

  // ----- tampa: gira na dobradiça do fundo; por dentro, forro, elástico e a plaqueta do kit
  const tampa = new THREE.Group(); tampa.position.set(0, HB + 0.013, -P / 2); grupo.add(tampa);
  const naTampa = (g) => g.translate(0, 0, P / 2);
  m(naTampa(extr(anel(L, P, R, E), HT, 0.014, 3, seg)), couro, tampa);
  m(naTampa(extr(rr(L - 0.012, P - 0.012, R), 0.05, 0.014, 2, seg)), couro, tampa).position.y = HT - 0.05;
  m(naTampa(extr(anel(LI, PIN, RI, 0.014), HT - 0.07, 0, 1, seg)), forro, tampa);
  const yT = HT - 0.052;   // o "teto" por dentro da tampa
  const teto = m(new THREE.ShapeGeometry(rr(LI - 0.02, PIN - 0.02, RI)), forro, tampa); teto.rotation.x = Math.PI / 2; teto.position.set(0, yT, P / 2);
  // painel acolchoado de veludo (o fundo escuro atrás das peças) e, perto da dobradiça, o bolso de couro para documentos
  m(extr(rr(LI - 0.14, PIN - 0.14, RI - 0.05), 0.022, 0.009, 2, 5), veludo, tampa).position.set(0, yT - 0.022, P / 2);
  const BZ = 0.5, BD = 0.8;   // centro e altura do bolso, medidos da dobradiça
  m(extr(rr(LI - 0.22, BD, 0.05), 0.016, 0.007, 2, 5), couro, tampa).position.set(0, yT - 0.04, BZ);
  m(pesponto(LI - 0.3, BD - 0.08, 0.03, yT - 0.0408, 0.058, 0.034, 0.01).translate(0, 0, BZ), linha, tampa);
  m(naTampa(pesponto(L - 0.17, P - 0.17, R - 0.05, HT + 0.0015)), linha, tampa);
  // "WZS STUDIO" em folha dourada: no couro de fora da tampa e no bolso de dentro
  {
    const [c, x] = tela2d(768, 128), desenha = () => { x.clearRect(0, 0, 768, 128); x.fillStyle = "#c8a24c"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `600 62px ${SANS}`; x.letterSpacing = "20px"; x.fillText("WZS STUDIO", 394, 68); x.letterSpacing = "0px"; };
    desenha(); const t = sobe(cor(c)); redesenhar.push(() => { desenha(); t.needsUpdate = true; });
    const folhaOuro = nitido(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m(folha(0.9, 0.15), folhaOuro, tampa).position.set(0, HT + 0.002, P * 0.5 + 0.36);
    const dentro = m(new THREE.PlaneGeometry(0.66, 0.11), folhaOuro, tampa); dentro.rotation.x = Math.PI / 2; dentro.position.set(0, yT - 0.0412, BZ + 0.2);
  }
  // braços limitadores: um de cada lado, seguram a tampa aberta (esticam conforme ela sobe)
  const bracos = [-1, 1].map((s) => { const b = m(new THREE.BoxGeometry(0.02, 1, 0.007), ouro, grupo); b.userData.x = s * (LI / 2 - 0.04); b.visible = false; return b; });
  // abas dos fechos: presas à tampa, levantam antes de ela abrir
  const fechos = [-0.78, 0.78].map((x) => {
    const g = new THREE.Group(); g.position.set(x, 0.045, P + 0.002); tampa.add(g);
    m(chapa(0.19, 0.2, 0.022), ouro, g).position.set(0, -0.075, 0.014);
    m(chapa(0.07, 0.05, 0.03), aco, g).position.set(0, -0.135, 0.02);
    return g;
  });
  await pausa();

  // ----- as peças
  const loader = new THREE.TextureLoader();
  const montar = {
    // a tela do site (a página de verdade da clínica de demonstração)
    site(g, d) {
      m(extr(rr(d.w, d.d, 0.04), 0.04, 0.008, 2, 6), grafite, g);
      const t = tela ? loader.load(tela, sobe) : null; if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; }
      m(folha(d.w - 0.07, d.d - 0.07), t ? impresso(t) : forro, g).position.y = 0.0415;
    },
    chat(g, d) {
      m(extr(rr(d.w, d.d, 0.055), 0.032, 0.008, 2, 6), grafite, g);
      const [c, x] = tela2d(360, 780); desenharChat(x, 360, 780); const t = sobe(cor(c)); redesenhar.push(() => { desenharChat(x, 360, 780); t.needsUpdate = true; });
      m(folha(d.w - 0.035, d.d - 0.04), impresso(t), g).position.y = 0.0335;
    },
    agenda(g, d) {
      m(extr(rr(d.w, d.d, 0.03), 0.06, 0.006, 2, 5), branco, g);
      const [c, x] = tela2d(512, 512); desenharAgenda(x, 512, 512); const t = sobe(cor(c)); redesenhar.push(() => { desenharAgenda(x, 512, 512); t.needsUpdate = true; });
      m(folha(d.w - 0.02, d.d - 0.02), impresso(t), g).position.y = 0.0612;
      const esp = m(new THREE.CylinderGeometry(0.02, 0.02, d.w - 0.08, 10), ouro, g); esp.rotation.z = Math.PI / 2; esp.position.set(0, 0.062, -d.d / 2 + 0.025);
    },
    prancheta(g, d) {
      m(extr(rr(d.w, d.d, 0.03), 0.022, 0.005, 2, 5), madeira, g);
      const [c, x] = tela2d(420, 540); desenharFicha(x, 420, 540); const t = sobe(cor(c)); redesenhar.push(() => { desenharFicha(x, 420, 540); t.needsUpdate = true; });
      m(folha(d.w - 0.06, d.d - 0.1), impresso(t), g).position.set(0, 0.0235, 0.025);
      m(extr(rr(0.18, 0.07, 0.02), 0.03, 0.006, 2, 4), ouro, g).position.set(0, 0.02, -d.d / 2 + 0.05);
    },
    // chave de boca e estrela (manutenção)
    chave(g) {
      const cabo = rr(0.52, 0.074, 0.03);
      const boca = new THREE.Shape(), cx = 0.3, a = Math.asin(0.046 / 0.112);
      boca.absarc(cx, 0, 0.112, a, Math.PI * 2 - a, false); boca.lineTo(cx - 0.012, -0.046); boca.lineTo(cx - 0.012, 0.046); boca.closePath();
      const estrela = new THREE.Shape(); estrela.absarc(-0.3, 0, 0.088, 0, Math.PI * 2, false); const furo = new THREE.Path(); furo.absarc(-0.3, 0, 0.046, 0, Math.PI * 2, true); estrela.holes.push(furo);
      for (const f of [cabo, boca, estrela]) m(extr(f, 0.032, 0.007, 2, 10), aco, g);
    },
  };
  const eixoX = new THREE.Vector3(1, 0, 0), eixoY = new THREE.Vector3(0, 1, 0);
  const QX = new THREE.Quaternion().setFromAxisAngle(eixoX, INCLINA), QT = new THREE.Quaternion().setFromAxisAngle(eixoX, A_TAMPA);
  // "para cima" e "para a câmera" de uma peça em destaque (UF, NF) e de uma peça paralela à tampa aberta (UT, NT)
  const UF = new THREE.Vector3(0, Math.sin(INCLINA), -Math.cos(INCLINA)), NF = new THREE.Vector3(0, Math.cos(INCLINA), Math.sin(INCLINA));
  const UT = new THREE.Vector3(0, Math.sin(A_TAMPA), -Math.cos(A_TAMPA)), NT = new THREE.Vector3(0, Math.cos(A_TAMPA), Math.sin(A_TAMPA));
  const fioGeo = new THREE.CylinderGeometry(0.007, 0.007, 1, 6);
  const pecas = [];
  for (let i = 0; i < PECAS.length; i++) {
    const d = PECAS[i], car = new THREE.Group(), corpo = new THREE.Group(); car.add(corpo); base.add(car); montar[d.id](corpo, d);
    await pausa();
    // etiqueta de preço: fica no espaço da maleta (não cresce com a peça) e pende pelo furo, presa à peça por um fio
    const e = etiquetas[i] || { valor: "", tipo: "" }, [c, x] = tela2d(TPX, TPY); desenharEtiqueta(x, TPX, TPY, e, famValor);
    const t = sobe(cor(c)); redesenhar.push(() => { desenharEtiqueta(x, TPX, TPY, e, famValor); t.needsUpdate = true; });
    const tag = new THREE.Group(); tag.visible = false; base.add(tag);
    m(folha(TW, TH), impresso(t, { side: THREE.DoubleSide, alphaTest: 0.5 }), tag).position.set(TW / 2 - FX, 0, TH / 2 - FZ);   // a origem é o furo
    const fio = m(fioGeo, linha, base); fio.visible = false;
    const rep = new THREE.Vector3(d.x, 0.2, d.z), qRep = new THREE.Quaternion().setFromAxisAngle(eixoY, d.ry);
    car.position.copy(rep); car.quaternion.copy(qRep);
    // lugar: "nicho" (guardada na maleta) ou "ar" (solta, fora dela: é assim durante a noite, com a tampa fechada)
    pecas.push({ d, car, tag, fio, rep, qRep, pos: rep.clone(), q: qRep.clone(), s: 1, e: 0, ts: 1, naConta: false, foco: ocupa(d, d.giro), lugar: "nicho" });
    await pausa();
  }
  if (!aTempo) fontes.then(() => redesenhar.forEach((f) => f()));   // as fontes chegaram depois: as texturas com texto são redesenhadas

  // ----- a luz da virada: o clarão sobre o berço, dois fachos cruzados que sobem da boca da maleta e a poeira dourada no facho.
  // Mistura normal (não aditiva): no papel claro a luz aditiva some; assim ela vira um véu dourado, e no escuro continua luz.
  const luzG = new THREE.Group(); luzG.visible = false; base.add(luzG);
  const AF = 2.7, NP = leve ? 16 : 34, fachos = [], sem = [], frestas = [];
  let clarao = null, poeira = null;
  {
    const [c1, x1] = tela2d(128, 128), g1 = x1.createRadialGradient(64, 64, 3, 64, 64, 62);
    g1.addColorStop(0, "rgba(255,248,226,1)"); g1.addColorStop(0.42, "rgba(255,229,165,.6)"); g1.addColorStop(1, "rgba(255,216,134,0)"); x1.fillStyle = g1; x1.fillRect(0, 0, 128, 128);
    const tRad = sobe(cor(c1));
    clarao = m(folha(LI * 1.04, PIN * 1.04), new THREE.MeshBasicMaterial({ map: tRad, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }), luzG); clarao.position.y = 0.05 + HF + 0.01;
    // facho: forte na boca da maleta, some no alto e nas bordas, e abre um pouco para cima
    const FW = 128, FH = 256, [c2, x2] = tela2d(FW, FH);
    for (let j = 0; j < FH; j += 2) {
      const v = j / FH, larg = (0.98 - 0.4 * v) * FW, a = Math.pow(v, 1.9) * 0.8, x0 = (FW - larg) / 2;   // v = 0 é o alto do facho
      const g = x2.createLinearGradient(x0, 0, x0 + larg, 0); g.addColorStop(0, "rgba(246,200,112,0)"); g.addColorStop(0.5, `rgba(255,228,160,${a.toFixed(3)})`); g.addColorStop(1, "rgba(246,200,112,0)");
      x2.fillStyle = g; x2.fillRect(x0, j, larg, 2);
    }
    const tFacho = sobe(cor(c2)), gFacho = new THREE.PlaneGeometry(LI * 1.5, AF).translate(0, AF / 2, 0);
    for (const giro of [0.5, -0.62]) {
      const f = m(gFacho, new THREE.MeshBasicMaterial({ map: tFacho, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, opacity: 0 }), luzG);
      f.position.set(0, HB - 0.12, 0.04); f.rotation.y = giro; f.renderOrder = 3; fachos.push(f);
    }
    // a fresta: de noite, com a maleta fechada, um fio de luz dourada vaza pela emenda da tampa (o que há lá dentro é a virada)
    const [c3, x3] = tela2d(128, 64), id = x3.createImageData(128, 64);
    for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) {
      const v = (j + 0.5) / 64 - 0.5, u = (i + 0.5) / 128, borda = Math.min(1, u / 0.16, (1 - u) / 0.16), a = (Math.exp(-Math.pow(v / 0.045, 2)) + 0.3 * Math.exp(-Math.pow(v / 0.2, 2))) * suave(borda);
      const k = (j * 128 + i) * 4; id.data[k] = 255; id.data[k + 1] = 214; id.data[k + 2] = 132; id.data[k + 3] = Math.round(255 * Math.min(1, a));
    }
    x3.putImageData(id, 0, 0);
    const mFresta = new THREE.MeshBasicMaterial({ map: sobe(cor(c3)), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0 });
    for (const [px, pz, ry, w] of [[0, P / 2 + 0.014, 0, L - 2 * R + 0.1], [L / 2 + 0.014, 0, Math.PI / 2, P - 2 * R + 0.1], [-L / 2 - 0.014, 0, Math.PI / 2, P - 2 * R + 0.1]]) {
      const f = m(new THREE.PlaneGeometry(w, 0.34), mFresta, base); f.position.set(px, HB, pz); f.rotation.y = ry; f.renderOrder = 2; f.visible = false; frestas.push(f);
    }
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < NP; i++) sem.push([rnd() * 2 - 1, rnd(), rnd() * 2 - 1, 0.6 + rnd() * 0.9]);   // x, fase, z, pressa
    const gp = new THREE.BufferGeometry(); gp.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
    poeira = new THREE.Points(gp, new THREE.PointsMaterial({ map: tRad, size: leve ? 0.075 : 0.06, sizeAttenuation: true, transparent: true, depthWrite: false, toneMapped: false, color: "#f0c868", opacity: 0 }));
    poeira.frustumCulled = false; poeira.renderOrder = 4; luzG.add(poeira);
  }
  await pausa();

  // ---------- movimento ----------
  const est = { abre: 0, luz: 0, kA: 0.3, ent: 0, visto: -9, pos: new THREE.Vector3(), rot: new THREE.Euler(), s: 0.001, ini: true, noSoma: false, somaT: -9 };
  const alvoP = new THREE.Vector3(), alvoQ = new THREE.Quaternion(), qa = new THREE.Quaternion(), qg = new THREE.Quaternion();
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vd = new THREE.Vector3();
  // o que o mundo.js precisa saber para pintar o fundo: quanto de luz sai da maleta e onde fica a boca dela na cena
  const clima = { luz: 0, abre: 0, pos: new THREE.Vector3() };   // o que o mundo precisa saber: quanto de luz sai, quanto a tampa abriu e de onde
  // aberta: a pessoa chegou pelo fim do capítulo (subindo a página): a maleta já aparece aberta e acesa
  const repor = (aberta) => {
    est.abre = est.luz = aberta ? 1 : 0; est.kA = aberta ? 1 : 0.3; est.ent = 0; est.ini = true; est.noSoma = false;
    for (const pc of pecas) { pc.pos.copy(pc.rep); pc.q.copy(pc.qRep); pc.s = 1; pc.e = 0; pc.ts = 1; pc.lugar = "nicho"; }
  };
  // quanto a maleta ocupa na tela, de baixo (a alça) ao alto (a tampa), em unidades dela, para uma inclinação rx
  const ocupaY = (rx, aberta) => { const c = Math.cos(rx), s = Math.sin(rx); return [0.16 * c - 1.16 * s, aberta ? 2.08 * c + 1.6 * s : (HB + HT) * c + 0.85 * s]; };
  const ALTO = (([b, a]) => a - b)(ocupaY(0.72, true));   // o pior caso: aberta e mais deitada
  // estica uma haste (de altura 1) de a até b; devolve o comprimento
  const liga = (haste, a, b) => { const comp = a.distanceTo(b); haste.position.copy(a).add(b).multiplyScalar(0.5); haste.scale.set(1, Math.max(0.001, comp), 1); haste.quaternion.setFromUnitVectors(eixoY, vd.copy(b).sub(a).normalize()); return comp; };

  // p: progresso do capítulo (negativo enquanto ele ainda está chegando na tela; maior que 1 quando já está saindo)
  // noite: quanto do escuro o mundo.js está mostrando (0 a 1); só muda o reflexo dos materiais
  function atualizar(dt, t, p, { VW, VH, retrato, reduce, noite = 0 }) {
    if (t - est.visto > 0.6) repor(p >= FAIXAS.fecho);
    est.visto = t; grupo.visible = true;
    const n = pecas.length, chegando = p < 0, saindo = p > 1, passo = chegando ? -1 : passoDe(Math.min(p, 1), n);
    const virada = passo === n + 1, soma = passo === n, peca = passo >= 0 && passo < n;
    // a maleta aberta cabe inteira na tela: no computador ocupa 3/4 da altura; no celular, a parte de cima
    const S = retrato ? Math.min((VW * 0.86) / L, (VH * 0.365) / ALTO) : Math.min(1.12, (VW * 0.37) / L, (VH * 0.73) / ALTO);
    for (const [mat, v] of reflexo) mat.envMapIntensity = v * (1 - 0.72 * noite);
    // na conta as peças entram uma a uma
    if (soma && !est.noSoma) est.somaT = t; est.noSoma = soma;

    // a tampa só abre na virada, e só depois que as peças soltas sumiram do ar e já estão guardadas nos nichos.
    // Os fechos estalam, depois a tampa sobe e passa um pouco do ponto; voltando para a noite, o caminho inverso
    const querAberta = virada && pecas.every((pc) => pc.lugar === "nicho");
    est.abre = clamp(est.abre + (querAberta ? dt / 1.3 : -dt / 0.7));
    if (reduce) est.abre = querAberta ? 1 : 0;
    const kFecho = suave(clamp(est.abre / 0.26)), kTampa = clamp((est.abre - 0.2) / 0.8);
    for (const f of fechos) f.rotation.x = -kFecho * 2.15;
    tampa.rotation.x = -(querAberta ? volta(kTampa) : suave(kTampa)) * ABRE;
    const aberta = est.abre > 0.78, fechada = est.abre < 0.08;
    // a luz: começa a vazar assim que a tampa descola e cresce com ela
    est.luz = reduce ? (querAberta ? 1 : 0) : damp(est.luz, querAberta && est.abre > 0.2 ? 1 : 0, querAberta ? 2.4 : 9, dt);
    {
      const kf = reduce ? 0 : noite * (0.3 + 0.1 * Math.sin(t * 1.1) + 0.05 * Math.sin(t * 2.7 + 1) + 0.6 * clamp(est.abre / 0.2)) * (1 - clamp((est.abre - 0.2) / 0.16)) * clamp(est.ent * 2);
      for (const f of frestas) { f.visible = kf > 0.01; f.material.opacity = kf; }
    }
    luzG.visible = est.luz > 0.01;
    if (luzG.visible) {
      const kl = est.luz, pisca = reduce ? 0 : 1;
      clarao.material.opacity = kl * (0.82 + 0.08 * pisca * Math.sin(t * 2.3));
      fachos.forEach((f, j) => { f.material.opacity = kl * (j ? 0.5 : 0.66) * (0.92 + 0.08 * pisca * Math.sin(t * 1.4 + j * 2.2)); f.scale.set(0.86 + 0.14 * kl, 0.2 + 0.8 * suave(kl), 1); });
      const arr = poeira.geometry.attributes.position.array;
      for (let i = 0; i < NP; i++) {
        const q = sem[i], sobeK = (q[1] + t * 0.1 * q[3] * pisca) % 1;
        arr[i * 3] = q[0] * LI * 0.36 * (1 + sobeK * 0.7) + Math.sin(t * 0.8 + i) * 0.04; arr[i * 3 + 1] = HB * 0.7 + sobeK * AF * 0.82 * suave(kl); arr[i * 3 + 2] = q[2] * PIN * 0.32 * (1 - sobeK * 0.4);
      }
      poeira.geometry.attributes.position.needsUpdate = true; poeira.material.opacity = kl * 0.85;
    }
    {
      const c = Math.cos(tampa.rotation.x), s = Math.sin(tampa.rotation.x);
      for (const b of bracos) {
        va.set(b.userData.x, HB - 0.04, -P / 2 + 0.42); vb.set(b.userData.x, tampa.position.y + 0.07 * c - 0.5 * s, tampa.position.z + 0.07 * s + 0.5 * c);
        b.visible = liga(b, va, vb) > 0.2;
      }
    }

    // a maleta: sobe com a página. Fechada, na abertura do capítulo, fica mais de frente (fechos e alça à vista);
    // com as peças soltas no ar fica mais deitada, como quando estava aberta; na virada, aberta, mostra os nichos
    const rx = retrato ? (peca ? 0.72 : soma || virada ? 0.62 : 0.5) : peca ? 0.68 : soma ? 0.58 : virada ? 0.6 : 0.42;
    const ry = (retrato ? (peca || soma || virada ? -0.24 : -0.5) : virada ? -0.42 : peca || soma ? -0.3 : -0.62) + (reduce ? 0 : Math.sin(t * 0.45) * 0.05);
    // o quadro é o da maleta aberta sempre que há algo acima dela (as peças soltas, ou a tampa): fechada e sozinha, ela sobe para o meio
    est.kA = reduce ? (peca || soma || virada ? 1 : 0.3) : damp(est.kA, peca || soma || virada ? 1 : 0.3, 4, dt);
    const kA = est.kA, [b0, a0] = ocupaY(rx, false), [b1, a1] = ocupaY(rx, true);
    const meio = ((b0 + a0) / 2) * (1 - kA) + ((b1 + a1) / 2) * kA;   // o meio do que ela ocupa: é ele que fica centrado
    alvoP.set(retrato ? 0 : VW * 0.21, VH * (retrato ? 0.18 : 0.005) - meio * S, 0);   // no celular fica abaixo do rótulo do capítulo e acima do texto
    if (chegando) alvoP.y -= clamp(-p) * VH; else if (saindo) alvoP.y += (p - 1) * VH;
    est.ent = clamp(est.ent + dt / 0.8);
    const k = reduce ? 60 : 5.5;
    if (est.ini) { est.pos.copy(alvoP); est.rot.x = rx; est.rot.y = ry; est.s = S; est.ini = false; }
    est.pos.x = damp(est.pos.x, alvoP.x, k, dt); est.pos.y = damp(est.pos.y, alvoP.y, chegando || saindo ? 40 : k, dt); est.pos.z = damp(est.pos.z, alvoP.z, k, dt);
    est.rot.x = damp(est.rot.x, rx, k, dt); est.rot.y = damp(est.rot.y, ry, k, dt);
    est.s = damp(est.s, S, k, dt);
    grupo.position.copy(est.pos); grupo.rotation.set(est.rot.x, est.rot.y, 0); grupo.scale.setScalar(est.s * (0.86 + 0.14 * volta(est.ent)));

    // as peças: no nicho, em destaque na frente da tampa (a do passo) ou as cinco lado a lado (a conta)
    // em destaque o par cresce até FOCO, mas não passa da faixa livre da tela (ao lado do texto; no celular, a largura toda)
    const kFoco = Math.max(1, Math.min(FOCO, ((retrato ? 0.88 : 0.47) * VW) / (PAR * S * 1.2)));
    pecas.forEach((pc, i) => {
      const d = pc.d, foco = !virada && passo === i, naConta = soma && (reduce || t - est.somaT > i * 0.09), noAr = foco || naConta;
      let esc = 0, tagAlvo = 0, tsAlvo = 1, kp = reduce ? 60 : 8;
      alvoP.copy(pc.pos); alvoQ.copy(pc.q);   // parada onde está, a menos que um dos casos abaixo diga outra coisa
      if (pc.lugar === "nicho") {
        if (virada || !fechada) {
          // guardada: com a tampa aberta, levita um pouco sobre o nicho, dentro da luz
          alvoP.copy(pc.rep); alvoQ.copy(pc.qRep); esc = 1;
          if (virada && aberta) alvoP.y += 0.12 + (reduce ? 0 : Math.sin(t * 1.3 + i * 1.7) * 0.022);
        } else { pc.lugar = "ar"; pc.s = 0.001; }   // a tampa já fechou sobre ela: passa a existir fora da maleta, ainda invisível
      }
      if (pc.lugar === "ar") {
        if (virada) {
          // some do ar; assim que sumiu, já está no nicho (a tampa ainda está fechada: ninguém vê a troca)
          kp = reduce ? 60 : 14;
          if (pc.s < 0.06) { pc.lugar = "nicho"; pc.pos.copy(pc.rep); pc.q.copy(pc.qRep); pc.s = 1; pc.e = 0; alvoP.copy(pc.rep); alvoQ.copy(pc.qRep); esc = 1; }
        } else if (foco) {
          const bob = reduce ? 0 : Math.sin(t * 1.5 + i) * 0.025, vira = reduce ? 0 : Math.sin(t * 0.8 + i * 1.3) * 0.06;
          // em destaque a peça e a etiqueta crescem (FOCO): é o tamanho que deixa o texto legível. Juntas ficam centradas
          // sobre a maleta, e viram de frente para a câmera (desfazem boa parte do giro da maleta: o texto fica reto)
          esc = d.esc * kFoco; alvoP.set(-((TW + 0.1) * kFoco) / 2 - DESVIO, 1.7 + bob, -0.3);
          alvoQ.copy(qa.setFromAxisAngle(eixoY, vira - est.rot.y * RETO)).multiply(QX).multiply(qg.setFromAxisAngle(eixoY, d.giro || 0)); tsAlvo = kFoco;
        } else if (naConta) {
          const bob = reduce ? 0 : Math.sin(t * 1.2 + i * 1.1) * 0.02;
          // duas colunas acima da maleta, no plano em que a tampa ficaria aberta; em cada linha, a peça e a etiqueta juntas ficam centradas na coluna
          alvoP.set(d.col - (TW * MINI + 0.1 * MINI) / 2, HB + 0.013, -P / 2).addScaledVector(UT, d.lin + 0.3 + bob).addScaledVector(NT, 0.14);   // +0,3: acima da tampa fechada
          esc = d.mini; alvoQ.copy(QT); tsAlvo = MINI;
        } else kp = reduce ? 60 : 13;   // fora de cena: encolhe onde está
        // surge do escuro: nasce pequena, um pouco atrás e acima do lugar dela, e vem para a frente
        if (noAr && !virada && pc.s < 0.06) { pc.pos.copy(alvoP); pc.pos.y += 0.22; pc.pos.z -= 0.7; pc.q.copy(alvoQ); }
        tagAlvo = noAr && !virada && pc.s > esc * 0.55 ? 1 : 0;
      }
      pc.pos.x = damp(pc.pos.x, alvoP.x, kp, dt); pc.pos.z = damp(pc.pos.z, alvoP.z, kp, dt); pc.pos.y = damp(pc.pos.y, alvoP.y, kp, dt);
      pc.q.slerp(alvoQ, 1 - Math.exp(-kp * dt)); pc.s = damp(pc.s, esc, kp, dt);
      pc.car.position.copy(pc.pos); pc.car.quaternion.copy(pc.q); pc.car.scale.setScalar(Math.max(0.001, pc.s)); pc.car.visible = pc.s > 0.02;

      // a etiqueta: pende pelo furo do canto, à direita da peça, presa a ela por um fio; entra balançando até assentar
      if (tagAlvo) pc.naConta = soma;   // ao sumir, continua no jeito em que estava
      pc.e = damp(pc.e, tagAlvo, reduce ? 60 : tagAlvo ? 5 : 16, dt); pc.ts = damp(pc.ts, tsAlvo, reduce ? 60 : 8, dt);
      const mostra = pc.e > 0.03; pc.tag.visible = pc.fio.visible = mostra;
      if (!mostra) return;
      const nc = pc.naConta, ts = pc.ts, U = nc ? UT : UF, N = nc ? NT : NF;
      const pende = 0.07 + (reduce ? 0 : Math.sin(t * 1.7 + i * 2.1) * 0.035) + (1 - pc.e) * 0.7;   // um pouco levantada: compensa o giro da maleta e o valor fica mais reto na tela
      const [lx, lz] = (!nc && d.preso) || [d.w / 2 - 0.03, -d.d / 2 + 0.04];
      va.set(lx * pc.s, 0.03 * pc.s, lz * pc.s).applyQuaternion(pc.q).add(pc.pos);   // onde o fio amarra na peça
      vb.copy(va).addScaledVector(U, -0.1 * ts).addScaledVector(N, 0.02);               // o furo da etiqueta
      vb.x = Math.max(va.x + 0.17 * ts, pc.pos.x + ((nc ? d.w : pc.foco[0]) * pc.s) / 2 + (0.1 + FX) * ts);   // a etiqueta começa depois da borda da peça: nunca a cobre
      if (nc) pc.tag.quaternion.copy(QT); else pc.tag.quaternion.setFromAxisAngle(eixoY, -est.rot.y * RETO).multiply(QX);   // de frente para a câmera, como a peça
      pc.tag.quaternion.multiply(qa.setFromAxisAngle(eixoY, pende));
      pc.tag.position.copy(vb); pc.tag.scale.setScalar(Math.max(0.001, pc.e * ts));
      liga(pc.fio, va, vb);
    });
    // para o fundo: a luz que sai e onde fica a boca da maleta
    grupo.updateMatrix(); grupo.updateWorldMatrix(true, false);
    clima.luz = est.luz * (saindo ? clamp(1 - (p - 1) * 1.7) : 1); clima.abre = est.abre;   // saindo da tela, o clarão do fundo vai embora com ela
    clima.pos.set(0, HB + 0.3, 0.05).applyMatrix4(grupo.matrixWorld);
  }
  return { grupo, atualizar, clima };
}
