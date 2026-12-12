// Celular e notebook em 3D que contam a história das jornadas, guiados pela rolagem.
// Cada capítulo recebe um progresso p (0 → 1). Quem manda no ritmo é o visitante.
//   c-problema    feed do Reels com vídeos que são pulados
//   c-explode     o celular antigo explode e um novo chega com um reel bem feito (do Dr. Lucas Tosi)
//   c-montagem    prévia do editor: corte, gancho, legenda, som e chamada entram camada a camada
//   c-sucesso     o reel publicado viraliza (contadores e corações dentro da tela)
//   c-dinheiro    para anunciar: cada clique custa, o criativo paga (no celular, um vídeo do Dr. Lucas Tosi)
//   c-oportunidade  o vídeo chega a quem não segue
//   s-problema    o site genérico perde o paciente: não abre, não diz a especialidade, não tem como agendar, e ele marca com outro consultório
//   s-recepcao    a recepção digital da Compasso gravada: assistente, agenda online, pré-consulta (no celular), painel e o alerta,
//                 com um plano do notebook para cada passo, seguindo a rolagem, e uma câmera que aproxima dentro da tela seguindo o dedo do roteiro
//   s-caso        o caso em destaque (landing do livro do Dr. Lucas Tosi): o notebook abre e a landing de verdade voa pela rolagem; o celular sobe pela frente
//   s-cafe        a pausa do café (Para manter): a colher mexe, o redemoinho gira e o vapor sobe
//   (s-montagem e s-oportunidade saíram da página de Sites em 03/12/2026; as cenas ficam aqui, sem uso, caso voltem)
import * as THREE from "three";
import { FORMA_CAFE, geometriasCafe } from "./cafe-forma.js";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const faixa = (p, a, b) => clamp((p - a) / (b - a));
const suave = (x) => x * x * (3 - 2 * x);
const glide = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// lê uma curva dada por pontos igualmente espaçados em 0–1
const curva = (x, c) => { if (!c?.length) return x; const f = clamp(x) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(f)); return c[i] + (c[i + 1] - c[i]) * (f - i); };
const fmt = (n) => (n < 1000 ? String(Math.round(n)) : n < 1e6 ? (n / 1000).toFixed(n < 1e4 ? 1 : 0).replace(".", ",").replace(",0", "") + " mil" : (n / 1e6).toFixed(1).replace(".", ",") + " mi");

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const TELA_FRAG = /* glsl */ `
  uniform sampler2D uA, uB; uniform float uMix, uAspect, uRaio, uLuz, uTemA, uTemB, uAlpha, uBordaK;
  uniform vec2 uEscA, uEscB; uniform vec3 uBorda; uniform vec4 uJanA;
  varying vec2 vUv;
  float sdR(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  // jan: a câmera dentro da tela (deslocamento xy, escala zw); (0, 0, 1, 1) mostra a imagem inteira
  vec3 amostra(sampler2D t, vec2 esc, float tem, vec4 jan) { if (tem < 0.5) return vec3(0.01, 0.015, 0.03); return texture2D(t, (vUv - 0.5) * esc * jan.zw + 0.5 + jan.xy).rgb; }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float d = sdR(p, vec2(uAspect * 0.5, 0.5), uRaio);
    float aa = fwidth(d) * 1.5;
    float dentro = 1.0 - smoothstep(-aa, aa, d);
    if (dentro < 0.01) discard;
    vec3 c = mix(amostra(uA, uEscA, uTemA, uJanA), amostra(uB, uEscB, uTemB, vec4(0.0, 0.0, 1.0, 1.0)), uMix) * uLuz;
    c += uBorda * (1.0 - smoothstep(0.0, 0.014, abs(d))) * uBordaK;
    gl_FragColor = vec4(c, dentro * uAlpha);
    #include <colorspace_fragment>
  }
`;
// estilhaços da tela: cada quadradinho gira e voa a partir do próprio centro
const CACO_VERT = /* glsl */ `
  attribute vec3 aCentro; attribute vec3 aDir; attribute vec4 aRot;
  uniform float uP;
  varying vec2 vUv; varying float vA;
  mat3 girar(vec3 a, float g) { float s = sin(g), c = cos(g), o = 1.0 - c;
    return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
  void main() {
    vUv = uv;
    float e = uP;
    vec3 local = girar(normalize(aRot.xyz), aRot.w * e * 7.0) * (position - aCentro);
    vec3 c = aCentro + aDir * (e * 2.6 + e * e * 1.4) + vec3(0.0, -e * e * 1.6, 0.0);
    vA = 1.0 - smoothstep(0.55, 1.0, e);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(c + local * (1.0 - e * 0.35), 1.0);
  }
`;
const CACO_FRAG = /* glsl */ `
  uniform sampler2D uMap; varying vec2 vUv; varying float vA;
  void main() { if (vA < 0.01) discard; vec3 c = texture2D(uMap, vUv).rgb; gl_FragColor = vec4(c + 0.08, vA);
    #include <colorspace_fragment>
  }
`;

// café: superfície que gira (redemoinho com creme) e afunda no centro quando mexe
const CAFE_VERT = /* glsl */ `
  uniform float uMexe; varying vec2 vUv;
  void main() { vUv = uv; vec3 p = position; float r = length(p.xy) / 0.5; p.z -= (1.0 - smoothstep(0.0, 0.5, r)) * 0.045 * uMexe; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }
`;
const CAFE_FRAG = /* glsl */ `
  uniform float uT, uMexe, uTemSombra; uniform sampler2D uSombra; varying vec2 vUv;
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
  vec3 L(vec3 c) { return pow(c, vec3(2.2)); }
  void main() {
    vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    // o café gira inteiro e a colher torce o centro (torção limitada: crescendo com o tempo, a textura virava borrão)
    float w = uT * (0.12 + uMexe * 0.9), rot = w + uMexe * 2.2 * (1.0 - r) * (1.0 - r);
    vec2 q = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * p;
    // a crema escorre: deformação por ruído antes das manchas
    vec2 wq = q + 0.2 * vec2(fbm(q * 2.0 + 3.0), fbm(q * 2.0 - 7.0)) - 0.1;
    float n = fbm(wq * 3.4), f = fbm(wq * 15.0);
    vec3 escuro = L(vec3(0.13, 0.065, 0.03)), cafe = L(vec3(0.31, 0.165, 0.08)), crema = L(vec3(0.64, 0.41, 0.21)), clara = L(vec3(0.8, 0.6, 0.38));
    // crema: dourada, com manchas mais escuras (as "listras de tigre") e microbolhas
    vec3 col = mix(crema, clara, smoothstep(0.48, 0.78, n) * 0.6);
    col = mix(col, cafe, smoothstep(0.44, 0.2, n) * 0.6);
    col *= 0.84 + 0.32 * f;
    // a colher abre fios escuros em espiral, quebrados pelo ruído
    float fase = a + 4.2 * log(r + 0.06) - n * 2.4 + w * 0.6;
    float fio = (1.0 - smoothstep(0.0, 0.24, abs(sin(fase * 1.5)))) * smoothstep(0.38, 0.66, fbm(wq * 5.0 + 11.0)) * smoothstep(0.96, 0.5, r) * smoothstep(0.02, 0.18, r);
    col = mix(col, escuro, fio * uMexe * 0.7);
    col = mix(col, escuro, uMexe * (1.0 - smoothstep(0.03, 0.22, r)) * 0.75);
    // borda: menisco claro, bolhinhas presas na louça e sombra no contato
    col = mix(col, clara, smoothstep(0.86, 0.99, r) * 0.42);
    col += clara * smoothstep(0.62, 0.82, vn(vec2(a * 18.0, r * 50.0))) * smoothstep(0.8, 0.93, r) * (1.0 - smoothstep(0.97, 1.0, r)) * 0.16;
    col *= 1.0 - smoothstep(0.95, 1.0, r) * 0.55;
    // reflexo suave de uma janela distante, que ondula quando a colher passa
    vec2 rp = p - vec2(-0.28, 0.42); rp.x += sin(r * 24.0 - uT * 4.0) * 0.015 * uMexe;
    rp *= vec2(3.0, 7.0); col += vec3(1.0, 0.94, 0.86) * exp(-dot(rp, rp)) * 0.15;
    // luz assada no Blender: a borda da xícara faz sombra num lado do café
    col *= mix(1.0, 0.3 + 0.8 * texture2D(uSombra, vUv).r, uTemSombra);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function rr(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }
function texCanvas(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function retArred(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
const extrudar = (w, h, r, d, bevel, seg = 24) => {
  const g = new THREE.ExtrudeGeometry(retArred(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: seg });
  g.translate(0, 0, -d / 2); return g;
};

// ícones da interface do Reels (vetor no canvas)
const ICO = {
  coracao(x, cx, cy, s, cheio, cor = "#fff") {
    x.save(); x.translate(cx, cy); x.scale(s / 24, s / 24); x.beginPath();
    x.moveTo(0, 8); x.bezierCurveTo(-12, 0, -11, -10, -5, -10); x.bezierCurveTo(-2, -10, 0, -7, 0, -5); x.bezierCurveTo(0, -7, 2, -10, 5, -10); x.bezierCurveTo(11, -10, 12, 0, 0, 8); x.closePath();
    if (cheio) { x.fillStyle = cor; x.fill(); } else { x.strokeStyle = "#fff"; x.lineWidth = 2.2; x.stroke(); }
    x.restore();
  },
  comentario(x, cx, cy, s) { x.save(); x.translate(cx, cy); x.scale(s / 24, s / 24); x.strokeStyle = "#fff"; x.lineWidth = 2.2; x.beginPath(); x.arc(0, -1, 9.5, Math.PI * 0.62, Math.PI * 2.42); x.lineTo(-9, 9); x.closePath(); x.stroke(); x.restore(); },
  enviar(x, cx, cy, s) { x.save(); x.translate(cx, cy); x.scale(s / 24, s / 24); x.strokeStyle = "#fff"; x.lineWidth = 2.2; x.lineJoin = "round"; x.beginPath(); x.moveTo(-10, -9); x.lineTo(11, -9); x.lineTo(-1, 11); x.lineTo(-3, -1); x.closePath(); x.moveTo(-3, -1); x.lineTo(11, -9); x.stroke(); x.restore(); },
  mais(x, cx, cy) { x.fillStyle = "#fff"; [-7, 0, 7].forEach((d) => { x.beginPath(); x.arc(cx + d, cy, 2.4, 0, Math.PI * 2); x.fill(); }); },
  camera(x, cx, cy) { x.strokeStyle = "#fff"; x.lineWidth = 2.2; rr(x, cx - 12, cy - 9, 24, 18, 5); x.stroke(); x.beginPath(); x.arc(cx, cy, 5, 0, Math.PI * 2); x.stroke(); },
};

export function criarDispositivos({ scene, renderer, vista, nivel, reduce, midia = {}, aquecer }) {
  const leve = nivel !== "alta";
  // tela grande (1440p, retina): vídeo 720×1280 e canvas do celular em 540×1170; nas demais, 540×960 e 432×936
  // (rede 3G ou economia de dados também fica com a versão leve)
  const rede = navigator.connection || {}, lenta = !!rede.saveData || /(^|-)(2g|3g)$/.test(rede.effectiveType || "");
  const grande = !leve && !lenta && Math.min(screen.width, screen.height) * devicePixelRatio >= 1300, ESC = grande ? 1 : 0.8;
  const raiz = new THREE.Group(); raiz.visible = false; scene.add(raiz);
  const loader = new THREE.TextureLoader();
  const cacheImg = new Map(), cacheEl = new Map();
  const imagem = (src) => {
    if (!src) return null;
    if (!cacheImg.has(src)) { const t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; cacheImg.set(src, t); }
    return cacheImg.get(src);
  };
  const imgEl = (src) => { if (!src) return null; if (!cacheEl.has(src)) { const i = new Image(); i.src = src; cacheEl.set(src, i); } return cacheEl.get(src); };
  // vídeos: um toca por vez
  const cacheVid = new Map();
  const video = (src) => {
    if (!src) return null;
    if (!cacheVid.has(src)) {
      const v = document.createElement("video");
      Object.assign(v, { src: grande ? src : src.replace(/\.mp4(?=\?|$)/, "-leve.mp4"), muted: true, loop: true, playsInline: true, preload: "auto", crossOrigin: "anonymous" });
      v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
      cacheVid.set(src, v);
    }
    return cacheVid.get(src);
  };
  let tocando = null;
  const tocar = (src) => { const v = video(src); if (!v) return null; if (tocando && tocando !== v) tocando.pause(); tocando = v; if (v.paused) v.play().catch(() => { }); return v; };
  const pararVideos = () => { tocando?.pause(); tocando = null; cacheVoo.forEach((v) => v.liberar()); };
  const pronto = (el) => !!el && ((el.readyState !== undefined && el.readyState >= 2) || (el.complete && el.naturalWidth > 0));

  // O voo do MedGrind: a landing gravada em quadros prontos (tools/voo.mjs) no lugar de um vídeo arrastado pela rolagem.
  // No vídeo cada passo da rolagem vira uma busca: durante ela o elemento fica sem quadro (a tela piscava), o tempo depende do
  // decodificador do aparelho e as duas telas saem de sincronia. Aqui uma janela de quadros fica decodificada em volta do
  // ponto atual e a tela mistura os dois vizinhos, então a passagem não tem degrau nem depende de busca.
  const cacheVoo = new Map();
  const pegarVoo = (src) => { if (!src) return null; if (!cacheVoo.has(src)) cacheVoo.set(src, criarVoo(src)); return cacheVoo.get(src); };
  function criarVoo(src) {
    const JANELA = 8;
    const novaTex = () => { const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; return t; };
    const bm = new Map(), slots = [novaTex(), novaTex()], noSlot = [-1, -1]; // bm: índice → ImageBitmap (null enquanto decodifica)
    let dados = null, ini = null, n = 0, recebidos = 0, baixado = 0, emCurso = 0, ultimo = 0, dir = 1, sA = 0, pos = -1;
    // baixa em fluxo: cada quadro já vale assim que chega, sem esperar o arquivo inteiro
    (async () => {
      const resp = await fetch(grande ? src : src.replace(/\.bin(?=\?|$)/, leve || lenta ? "-leve.bin" : "-medio.bin"));
      if (!resp.ok) return;
      const leitor = resp.body.getReader();
      let cab = new Uint8Array(0);
      for (;;) {
        const { done, value } = await leitor.read(); if (done) return;
        if (!dados) {
          const j = new Uint8Array(cab.length + value.length); j.set(cab); j.set(value, cab.length); cab = j;
          if (cab.length < 4) continue;
          const dv = new DataView(cab.buffer), q = dv.getUint32(0, true);
          if (cab.length < 4 + q * 4) continue;
          ini = new Uint32Array(q + 1); ini[0] = 4 + q * 4;
          for (let i = 0; i < q; i++) ini[i + 1] = ini[i] + dv.getUint32(4 + i * 4, true);
          dados = new Uint8Array(ini[q]); dados.set(cab); baixado = cab.length; n = q;
        } else { dados.set(value, baixado); baixado += value.length; }
        while (recebidos < n && ini[recebidos + 1] <= baixado) recebidos++;
      }
    })().catch(() => { });
    const decodificar = (i) => {
      if (i < 0 || i >= recebidos || bm.has(i) || emCurso >= (leve ? 2 : 3)) return;
      bm.set(i, null); emCurso++;
      // ImageBitmap ignora o flipY do WebGL: vira já na decodificação
      createImageBitmap(new Blob([dados.subarray(ini[i], ini[i + 1])], { type: "image/webp" }), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" })
        .then((b) => { if (bm.get(i) === null) bm.set(i, b); else b.close(); })
        .catch(() => bm.delete(i)).finally(() => emCurso--);
    };
    const porSlot = (s, i) => { if (noSlot[s] !== i) { slots[s].image = bm.get(i); slots[s].needsUpdate = true; noSlot[s] = i; } };
    return {
      // leva a tela até frac (0–1); devolve false enquanto não houver nenhum quadro para mostrar
      mostrar(u, frac, telaAsp, texAsp, dt) {
        if (!recebidos) return false;
        const meta = frac * (n - 1), vel = Math.abs(meta - ultimo) / Math.max(dt, 0.001); // quadros por segundo
        if (meta !== ultimo) dir = meta > ultimo ? 1 : -1;
        ultimo = meta;
        // andando, segue a rolagem; parada, escorrega até o quadro inteiro mais próximo para a tela não descansar misturando dois
        pos = pos < 0 ? meta : damp(pos, vel > 1.5 ? meta : Math.round(meta), 14, dt);
        const alvo = Math.min(pos, recebidos - 1), i = Math.floor(alvo);
        // a janela é mais larga para onde a rolagem está indo; quem está nas texturas só sai quando for trocado
        const de = i - (dir > 0 ? 2 : JANELA), ate = i + (dir > 0 ? JANELA : 2);
        for (const [q, b] of bm) if ((q < de || q > ate) && q !== noSlot[0] && q !== noSlot[1]) { b?.close(); bm.delete(q); }
        decodificar(i); decodificar(i + 1);
        for (let d = 1; d <= JANELA; d++) decodificar(i + dir * d);
        // o quadro pronto mais próximo: se o aparelho atrasar, a tela segura o último em vez de piscar
        let a = i; while (a >= de && !bm.get(a)) a--;
        if (a < de) { a = i + 1; while (a <= ate && !bm.get(a)) a++; if (a > ate) a = -1; }
        let mix = 0;
        if (a >= 0) {
          sA = noSlot[0] === a ? 0 : noSlot[1] === a || noSlot[0] === a + 1 ? 1 : 0;
          porSlot(sA, a);
          if (a === i && bm.get(a + 1)) { porSlot(1 - sA, a + 1); mix = suave(clamp(alvo - a)); } // curva em S: menos tempo em dupla exposição
        } else if (noSlot[sA] < 0) return false;
        porNaTela(u, "A", slots[sA], telaAsp, texAsp); porNaTela(u, "B", slots[1 - sA], telaAsp, texAsp); u.uMix.value = mix;
        return true;
      },
      // fora do capítulo não precisa segurar quadro decodificado na memória
      liberar() { pos = -1; for (const [q, b] of bm) if (q !== noSlot[0] && q !== noSlot[1]) { b?.close(); bm.delete(q); } },
    };
  }

  // materiais (a luz de estúdio vem do scene.environment)
  const matAro = new THREE.MeshPhysicalMaterial({ color: "#2a3140", metalness: 1, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 });
  const matVidro = new THREE.MeshPhysicalMaterial({ color: "#020306", metalness: 0, roughness: 0.04, clearcoat: 1, envMapIntensity: 0.9 });
  const matTraseira = new THREE.MeshPhysicalMaterial({ color: "#1c2230", metalness: 0.3, roughness: 0.45, clearcoat: 0.6, envMapIntensity: 0.9 });
  const matAlu = new THREE.MeshPhysicalMaterial({ color: "#6b7280", metalness: 1, roughness: 0.3, envMapIntensity: 1.1 });
  const matTecla = new THREE.MeshStandardMaterial({ color: "#10141c", metalness: 0.2, roughness: 0.7 });

  const telaMat = (aspect, raio) => new THREE.ShaderMaterial({
    uniforms: {
      uA: { value: null }, uB: { value: null }, uMix: { value: 0 }, uAspect: { value: aspect }, uRaio: { value: raio },
      uLuz: { value: 1 }, uTemA: { value: 0 }, uTemB: { value: 0 }, uAlpha: { value: 1 },
      uEscA: { value: new THREE.Vector2(1, 1) }, uEscB: { value: new THREE.Vector2(1, 1) },
      uBorda: { value: new THREE.Color("#ffd1a6") }, uBordaK: { value: 0 }, uJanA: { value: new THREE.Vector4(0, 0, 1, 1) },
    },
    vertexShader: VERT, fragmentShader: TELA_FRAG, transparent: true, extensions: { derivatives: true },
  });
  const porNaTela = (u, slot, tex, telaAsp, texAsp) => {
    u[slot === "A" ? "uA" : "uB"].value = tex; u[slot === "A" ? "uTemA" : "uTemB"].value = tex ? 1 : 0;
    const e = u[slot === "A" ? "uEscA" : "uEscB"].value;
    if (texAsp > telaAsp) e.set(telaAsp / texAsp, 1); else e.set(1, texAsp / telaAsp);
  };

  // ---------- celular: corpo extrudado com cantos de verdade, vidro, câmeras e botões ----------
  const CEL = { w: 0.76, h: 1.62, r: 0.125, d: 0.05 };
  const TELA = { w: 0.708, h: 1.565 }, CEL_ASP = TELA.w / TELA.h;
  const celular = new THREE.Group();
  {
    const corpo = new THREE.Mesh(extrudar(CEL.w, CEL.h, CEL.r, CEL.d, 0.012, leve ? 14 : 28), matAro);
    const frente = new THREE.Mesh(new THREE.ShapeGeometry(retArred(CEL.w - 0.004, CEL.h - 0.004, CEL.r - 0.002), 24), matVidro);
    frente.position.z = CEL.d / 2 + 0.0125;
    const tras = new THREE.Mesh(new THREE.ShapeGeometry(retArred(CEL.w - 0.01, CEL.h - 0.01, CEL.r - 0.005), 24), matTraseira);
    tras.position.z = -CEL.d / 2 - 0.0125; tras.rotation.y = Math.PI;
    const ilha = new THREE.Mesh(extrudar(0.27, 0.27, 0.07, 0.016, 0.006, 12), matAro);
    ilha.position.set(0.17, 0.6, -CEL.d / 2 - 0.02);
    const lenteG = new THREE.CylinderGeometry(0.045, 0.05, 0.022, 28);
    [[0.12, 0.65], [0.22, 0.65], [0.12, 0.55]].forEach(([x, y]) => { const l = new THREE.Mesh(lenteG, matVidro); l.rotation.x = Math.PI / 2; l.position.set(x, y, -CEL.d / 2 - 0.035); celular.add(l); });
    const botaoG = new THREE.BoxGeometry(0.012, 0.16, 0.02);
    [[-1, 0.38], [-1, 0.16], [1, 0.3]].forEach(([s, y]) => { const b = new THREE.Mesh(botaoG, matAro); b.position.set(s * (CEL.w / 2 + 0.016), y, 0); celular.add(b); });
    celular.add(corpo, frente, tras, ilha);
  }
  const celTelaMat = telaMat(CEL_ASP, 0.068), celU = celTelaMat.uniforms;
  const celTela = new THREE.Mesh(new THREE.PlaneGeometry(TELA.w, TELA.h), celTelaMat);
  celTela.position.z = CEL.d / 2 + 0.0135; celTela.renderOrder = 4;
  celular.add(celTela);
  raiz.add(celular);

  // estilhaços (uma malha só, animada no shader)
  const cacosU = { uP: { value: 0 }, uMap: { value: null } };
  const cacos = (() => {
    const nx = leve ? 9 : 12, ny = leve ? 20 : 26, pos = [], uv = [], cen = [], dir = [], rot = [], idx = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x0 = -TELA.w / 2 + (i / nx) * TELA.w, x1 = x0 + TELA.w / nx, y0 = -TELA.h / 2 + (j / ny) * TELA.h, y1 = y0 + TELA.h / ny;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, b = pos.length / 3, r = () => Math.random() - 0.5;
      const d = [cx * 2.2 + r() * 0.8, cy * 1.4 + r() * 0.8, 0.8 + Math.random() * 1.6], ro = [r(), r(), r(), 0.6 + Math.random()];
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y]) => {
        pos.push(x, y, 0); uv.push((x + TELA.w / 2) / TELA.w, (y + TELA.h / 2) / TELA.h); cen.push(cx, cy, 0); dir.push(...d); rot.push(...ro);
      });
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("aCentro", new THREE.Float32BufferAttribute(cen, 3)); g.setAttribute("aDir", new THREE.Float32BufferAttribute(dir, 3));
    g.setAttribute("aRot", new THREE.Float32BufferAttribute(rot, 4)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: cacosU, vertexShader: CACO_VERT, fragmentShader: CACO_FRAG, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 8; raiz.add(m); return m;
  })();

  // ---------- notebook: fino, alumínio, teclado de verdade e a marca na tampa ----------
  const NB = { w: 2.6, d: 1.76, base: 0.045, tampa: 1.66 };
  const NB_TELA = { w: 2.46, h: 1.5375 }, NB_ASP = NB_TELA.w / NB_TELA.h;
  const notebook = new THREE.Group(), dobradica = new THREE.Group();
  const nbTelaMat = telaMat(NB_ASP, 0.02), nbU = nbTelaMat.uniforms; nbU.uBorda.value.set("#8fd3ff");
  const matAluClaro = new THREE.MeshPhysicalMaterial({ color: "#c8cdd5", metalness: 1, roughness: 0.34, envMapIntensity: 1.15, clearcoat: 0.2 });
  {
    const teclas = (() => {
      const c = canvas(1024, 400), x = c.getContext("2d");
      x.fillStyle = "#b9bec7"; x.fillRect(0, 0, 1024, 400);
      const linhas = [14, 14, 13, 12, 11], kh = 58;
      linhas.forEach((n, r) => { const kw = (1000 - (n - 1) * 8) / n; for (let i = 0; i < n; i++) { const larg = r === 4 && i === 5 ? kw * 5 : kw; if (r === 4 && i > 5 && i < 10) continue; x.fillStyle = "#16181c"; rr(x, 12 + i * (kw + 8), 14 + r * (kh + 10), larg, kh, 9); x.fill(); x.fillStyle = "rgba(255,255,255,.05)"; rr(x, 14 + i * (kw + 8), 16 + r * (kh + 10), larg - 4, 10, 6); x.fill(); } });
      return texCanvas(c);
    })();
    const marcaTampa = (() => {
      const c = canvas(256, 256), x = c.getContext("2d"); x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 7;
      x.beginPath(); x.arc(128, 128, 96, 0, Math.PI * 2); x.stroke();
      x.save(); x.beginPath(); x.arc(128, 128, 99, 0, Math.PI * 2); x.clip();
      for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(128 + i * 30, 128, 96, Math.PI * 0.5, Math.PI * 1.5); x.stroke(); }
      x.restore(); return texCanvas(c);
    })();
    const base = new THREE.Mesh(extrudar(NB.w, NB.d, 0.1, NB.base, 0.01, 18), matAluClaro); base.rotation.x = -Math.PI / 2;
    // a ShapeGeometry traz as UVs nas medidas da forma (de −1,12 a 1,12); sem normalizar, só um quarto do teclado aparecia
    const deckGeo = new THREE.ShapeGeometry(retArred(2.24, 0.86, 0.04), 10), uvD = deckGeo.attributes.uv;
    for (let i = 0; i < uvD.count; i++) uvD.setXY(i, uvD.getX(i) / 2.24 + 0.5, uvD.getY(i) / 0.86 + 0.5);
    const deck = new THREE.Mesh(deckGeo, new THREE.MeshStandardMaterial({ map: teclas, roughness: 0.6, metalness: 0.3 }));
    deck.rotation.x = -Math.PI / 2; deck.position.set(0, NB.base / 2 + 0.0125, -0.3);
    const touch = new THREE.Mesh(new THREE.ShapeGeometry(retArred(1.0, 0.56, 0.05), 12), new THREE.MeshPhysicalMaterial({ color: "#d9dde3", metalness: 0.9, roughness: 0.2, clearcoat: 1, envMapIntensity: 1.1 }));
    touch.rotation.x = -Math.PI / 2; touch.position.set(0, NB.base / 2 + 0.0125, 0.45);
    dobradica.position.set(0, NB.base / 2 + 0.006, -NB.d / 2 + 0.035);
    const eixo = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, NB.w * 0.82, 16), new THREE.MeshStandardMaterial({ color: "#2a2d33", metalness: 0.8, roughness: 0.4 }));
    eixo.rotation.z = Math.PI / 2;
    const tampa = new THREE.Mesh(extrudar(NB.w, NB.tampa, 0.08, 0.014, 0.006, 18), matAluClaro); tampa.position.set(0, NB.tampa / 2, 0);
    const moldura = new THREE.Mesh(new THREE.ShapeGeometry(retArred(NB.w - 0.02, NB.tampa - 0.02, 0.07), 18), matVidro); moldura.position.set(0, NB.tampa / 2, 0.0145);
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(NB_TELA.w, NB_TELA.h), nbTelaMat); tela.position.set(0, NB.tampa / 2 + 0.01, 0.0155); tela.renderOrder = 4;
    const cam = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), new THREE.MeshBasicMaterial({ color: "#1d2533" })); cam.position.set(0, NB.tampa - 0.04, 0.016);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: marcaTampa, transparent: true }));
    logo.position.set(0, NB.tampa / 2, -0.0145); logo.rotation.y = Math.PI;
    dobradica.add(eixo, tampa, moldura, tela, cam, logo);
    notebook.add(base, deck, touch, dobradica);
  }
  raiz.add(notebook);

  // ---------- café: xícara, pires, líquido girando, colher mexendo e vapor ----------
  const cafe = new THREE.Group(); cafe.visible = false; raiz.add(cafe);
  const cafeU = { uT: { value: 0 }, uMexe: { value: 0 }, uSombra: { value: null }, uTemSombra: { value: 0 } };
  const colher = new THREE.Group();
  // porcelana com a luz, as sombras e a oclusão assadas no Blender (tools/blender/cafe_assar.py) na mesma malha de cafe-forma.js;
  // o brilho do esmalte vem do ambiente da cena (verniz), então a cor difusa fica preta e a textura entra como emissão,
  // sem a curva de tom da cena (ela achatava os brancos e apagava as sombras assadas)
  // textura de 1 pixel até a do Blender chegar: o material já nasce com emissiveMap/map e trocar a imagem depois não
  // recompila o shader (recompilar na hora travava a rolagem por ~0,4 s ao chegar no café)
  const pixel = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const matsLouca = {}, louca = (k) => (matsLouca[k] = new THREE.MeshPhysicalMaterial({ color: "#000000", emissive: "#ffffff", emissiveMap: pixel(244, 240, 234), emissiveIntensity: 1, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9, side: THREE.DoubleSide, toneMapped: false }));
  let sombraChao = null, cafeTexturas = false;
  const texturasCafe = () => {
    if (cafeTexturas || !midia.cafe) return; cafeTexturas = true;
    const carregar = (src, ok) => loader.load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ok(t); });
    ["xicara", "pires", "alca"].forEach((k) => carregar(midia.cafe[k], (t) => { matsLouca[k].emissiveMap = t; }));
    carregar(midia.cafe.chao, (t) => { sombraChao.material.map = t; sombraChao.material.opacity = 0.34; });
    loader.load(midia.cafe.liquido, (t) => { cafeU.uSombra.value = t; cafeU.uTemSombra.value = 1; });
  };
  {
    const g = geometriasCafe(THREE, leve ? 64 : 128);
    const xicara = new THREE.Mesh(g.xicara, louca("xicara")), alca = new THREE.Mesh(g.alca, louca("alca")), pires = new THREE.Mesh(g.pires, louca("pires"));
    const liquido = new THREE.Mesh(new THREE.CircleGeometry(FORMA_CAFE.liquido.raio, leve ? 64 : 128), new THREE.ShaderMaterial({ uniforms: cafeU, vertexShader: CAFE_VERT, fragmentShader: CAFE_FRAG }));
    liquido.rotation.x = -Math.PI / 2; liquido.position.y = FORMA_CAFE.liquido.y;
    const matInox = new THREE.MeshPhysicalMaterial({ color: "#d7dbe0", metalness: 1, roughness: 0.15, envMapIntensity: 1.3 });
    const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.014, 0.78, 20), matInox); cabo.position.y = 0.4; cabo.scale.set(1.7, 1, 0.5);
    const concha = new THREE.Mesh(new THREE.SphereGeometry(0.07, 28, 18), matInox); concha.scale.set(1, 0.42, 1.45);
    colher.add(cabo, concha); colher.position.y = 0.58;
    // sombra no chão assada no Blender (preta, com transparência): sem ela a xícara parece flutuar
    sombraChao = new THREE.Mesh(g.chao, new THREE.MeshBasicMaterial({ color: "#000000", map: pixel(0, 0, 0, 0), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    cafe.add(sombraChao, pires, xicara, alca, liquido, colher);
  }
  const NV = 48, vaporPos = new Float32Array(NV * 3), vaporSem = Array.from({ length: NV }, () => Math.random());
  const vaporGeo = new THREE.BufferGeometry(); vaporGeo.setAttribute("position", new THREE.BufferAttribute(vaporPos, 3));
  const vaporTex = (() => { const c = canvas(64, 64), x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return texCanvas(c); })();
  const vapor = new THREE.Points(vaporGeo, new THREE.PointsMaterial({ size: 0.46, map: vaporTex, color: "#b9ad96", transparent: true, depthWrite: false, opacity: 0.4 }));
  vapor.frustumCulled = false; cafe.add(vapor);

  // ---------- dinheiro: cédulas de verdade (R$ 100 e R$ 50, frente e verso, imagens do Banco Central) ----------
  // uma malha instanciada; o shader dobra cada nota como papel ao vento e escolhe a face certa da folha de cédulas.
  // Só é criada (e a imagem baixada) quando o capítulo do anúncio aparece.
  const NN = leve ? 14 : 24, notasU = { uT: { value: 0 } }, aNota = new Float32Array(NN), aFase = new Float32Array(NN);
  for (let i = 0; i < NN; i++) { aNota[i] = i % 3 === 2 ? 1 : 0; aFase[i] = Math.random() * 6.283; }
  const semente = Array.from({ length: NN }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
  let notas = null, notasProntas = false;
  const criarNotas = () => {
    const g = new THREE.PlaneGeometry(0.34, 0.153, 12, 2);
    g.setAttribute("aNota", new THREE.InstancedBufferAttribute(aNota, 1)); g.setAttribute("aFase", new THREE.InstancedBufferAttribute(aFase, 1));
    const m = new THREE.MeshStandardMaterial({ map: imagem(midia.cedulas), side: THREE.DoubleSide, roughness: 0.8, metalness: 0, envMapIntensity: 0.95 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = notasU.uT;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>
attribute float aNota; attribute float aFase; uniform float uT; varying float vNota;`)
        .replace("#include <beginnormal_vertex>", `float fl = position.x * 11.0 + uT * 6.5 + aFase, cu = sin(uT * 2.3 + aFase * 1.7);
vec3 objectNormal = normalize(vec3(-(cos(fl) * 0.176 + position.x * 2.6 * cu), 0.0, 1.0));`)
        .replace("#include <begin_vertex>", `vec3 transformed = vec3(position.xy, position.z + sin(fl) * 0.016 + position.x * position.x * 1.3 * cu); vNota = aNota;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying float vNota;`)
        .replace("#include <map_fragment>", `{ // folha 1024×512: em cima a de R$ 100 (226 px de altura), embaixo a de R$ 50 (240 px); frente à esquerda, verso à direita
  vec2 q = vMapUv; if (!gl_FrontFacing) q.x = 1.0 - q.x;
  float alt = vNota < 0.5 ? 226.0 / 512.0 : 240.0 / 512.0, topo = vNota < 0.5 ? 1.0 : 0.5;
  diffuseColor *= texture2D(map, vec2((gl_FrontFacing ? 0.0 : 0.5) + q.x * 0.5, topo - alt + q.y * alt)); }`);
    };
    notas = new THREE.InstancedMesh(g, m, NN); notas.frustumCulled = false; notas.visible = false; raiz.add(notas);
    // compila em paralelo antes de aparecer (compilar no primeiro quadro travava a rolagem)
    (renderer?.compileAsync ? renderer.compileAsync(notas, new THREE.Camera(), scene) : Promise.resolve()).catch(() => { }).then(() => (notasProntas = true));
  };
  const mtx = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), vv = new THREE.Vector3(), ss = new THREE.Vector3();

  // ---------- telas desenhadas em canvas ----------
  // tela do celular: coordenadas lógicas 540×1170, desenhadas em ESC (80% ou 100%)
  const IG = canvas(540 * ESC, 1170 * ESC), igx = IG.getContext("2d"), igT = texCanvas(IG);
  const W = 540, H = 1170;
  let quadro = 0;
  function cobrir(x, el, dx, dy, dw, dh, recorte) {
    if (!pronto(el)) return false;
    const sw = el.videoWidth || el.naturalWidth || el.width, sh = el.videoHeight || el.naturalHeight || el.height;
    let sx = 0, sy = 0, cw = sw, ch = sh;
    if (recorte) { sy = sh * recorte[0]; ch = sh * (recorte[1] - recorte[0]); }
    const ra = dw / dh, rs = cw / ch;
    if (rs > ra) { const nw = ch * ra; sx += (cw - nw) / 2; cw = nw; } else { const nh = cw / ra; sy += (ch - nh) / 2; ch = nh; }
    try { x.drawImage(el, sx, sy, cw, ch, dx, dy, dw, dh); } catch { return false; }
    return true;
  }
  // interface do Reels: barra de status, título, coluna de ações, usuário, legenda, áudio, abas
  function desenharIG(o) {
    const x = igx;
    x.setTransform(ESC, 0, 0, ESC, 0, 0);
    x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
    if (o.fundo) o.fundo(x);
    else if (!cobrir(x, o.fonte, 0, 0, W, H, o.recorte)) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#26282e"); g.addColorStop(1, "#0c0d10"); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    let g = x.createLinearGradient(0, 0, 0, 190); g.addColorStop(0, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, W, 190);
    g = x.createLinearGradient(0, H - 470, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.72)"); x.fillStyle = g; x.fillRect(0, H - 470, W, 470);
    x.textAlign = "left";
    x.fillStyle = "#fff"; x.font = "600 26px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.fillText("9:41", 46, 52);
    x.fillStyle = "#000"; rr(x, W / 2 - 64, 22, 128, 38, 19); x.fill();
    x.fillStyle = "#fff"; rr(x, W - 92, 34, 44, 20, 5); x.fill(); x.fillRect(W - 46, 40, 4, 8);
    for (let i = 0; i < 4; i++) x.fillRect(W - 150 + i * 10, 52 - i * 6, 7, 6 + i * 6);
    x.font = "700 40px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.fillText("Reels", 36, 128); ICO.camera(x, W - 52, 116);
    const cx = W - 52; let y = H - 640;
    const cont = (txt) => { x.fillStyle = "#fff"; x.font = "600 22px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.textAlign = "center"; x.fillText(txt, cx, y + 44); x.textAlign = "left"; };
    ICO.coracao(x, cx, y, 46, o.curtido, "#ff3040"); if (o.curtidas != null) cont(fmt(o.curtidas)); y += 112;
    ICO.comentario(x, cx, y, 44); if (o.comentarios != null) cont(fmt(o.comentarios)); y += 112;
    ICO.enviar(x, cx, y, 44); if (o.envios != null) cont(fmt(o.envios)); y += 100;
    ICO.mais(x, cx, y); y += 70;
    x.fillStyle = "#333"; rr(x, cx - 22, y - 22, 44, 44, 9); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 3; rr(x, cx - 22, y - 22, 44, 44, 9); x.stroke();
    const by = H - 300;
    if (o.cta) {
      x.fillStyle = "#0095f6"; rr(x, 28, by - 84, W - 120, 62, 12); x.fill();
      x.fillStyle = "#fff"; x.font = "700 26px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.fillText(o.cta, 50, by - 43); x.fillText("›", W - 124, by - 43);
      if (o.toque > 0) {
        const k = o.toque, tx = W / 2 - 30, ty = by - 53;
        x.save(); rr(x, 28, by - 84, W - 120, 62, 12); x.clip();
        x.fillStyle = `rgba(255,255,255,${0.35 * (1 - k)})`; x.beginPath(); x.arc(tx, ty, 30 + k * 300, 0, Math.PI * 2); x.fill(); x.restore();
        x.fillStyle = `rgba(255,255,255,${0.55 * Math.sin(Math.min(1, k * 1.6) * Math.PI)})`; x.beginPath(); x.arc(tx, ty, 34, 0, Math.PI * 2); x.fill();
      }
    }
    x.fillStyle = o.corAvatar || "#ff4d2e"; x.beginPath(); x.arc(56, by, 26, 0, Math.PI * 2); x.fill();
    const av = o.avatar && imgEl(o.avatar);
    if (av && pronto(av)) { x.save(); x.beginPath(); x.arc(56, by, 26, 0, Math.PI * 2); x.clip(); x.drawImage(av, 30, by - 26, 52, 52); x.restore(); }
    x.fillStyle = "#fff"; x.font = "700 26px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; const u = o.usuario || "seu.perfil"; x.fillText(u, 96, by + 9);
    let wu = x.measureText(u).width;
    if (o.verificado) { const vx = 96 + wu + 18, vy = by; x.fillStyle = "#0095f6"; x.beginPath(); x.arc(vx, vy, 12, 0, Math.PI * 2); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 3; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(vx - 5, vy); x.lineTo(vx - 1, vy + 4); x.lineTo(vx + 6, vy - 4); x.stroke(); wu += 30; }
    if (!o.patrocinado) { x.strokeStyle = "#fff"; x.lineWidth = 2; rr(x, 110 + wu, by - 20, 112, 40, 9); x.stroke(); x.font = "600 22px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.fillText(o.seguindo ? "Seguindo" : "Seguir", 124 + wu, by + 8); }
    else { x.font = "400 20px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.fillStyle = "rgba(255,255,255,.85)"; x.fillText("Patrocinado", 96, by + 36); }
    x.fillStyle = "#fff"; x.font = "400 24px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.fillText((o.legenda || "").slice(0, 34), 36, by + 74);
    x.font = "400 22px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.fillText("♫  " + (o.audio || "Áudio original"), 36, by + 116);
    x.fillStyle = "#000"; x.fillRect(0, H - 104, W, 104);
    x.strokeStyle = "#fff"; x.lineWidth = 3;
    const ab = [W * 0.1, W * 0.3, W * 0.5, W * 0.7, W * 0.9], ay = H - 58;
    x.beginPath(); x.moveTo(ab[0] - 16, ay + 14); x.lineTo(ab[0] - 16, ay - 4); x.lineTo(ab[0], ay - 18); x.lineTo(ab[0] + 16, ay - 4); x.lineTo(ab[0] + 16, ay + 14); x.closePath(); x.stroke();
    x.beginPath(); x.arc(ab[1] - 2, ay - 2, 13, 0, Math.PI * 2); x.moveTo(ab[1] + 8, ay + 8); x.lineTo(ab[1] + 17, ay + 17); x.stroke();
    rr(x, ab[2] - 16, ay - 16, 32, 32, 8); x.stroke(); x.beginPath(); x.moveTo(ab[2], ay - 8); x.lineTo(ab[2], ay + 8); x.moveTo(ab[2] - 8, ay); x.lineTo(ab[2] + 8, ay); x.stroke();
    x.fillStyle = "#fff"; rr(x, ab[3] - 16, ay - 16, 32, 32, 8); x.fill(); x.fillStyle = "#000"; x.beginPath(); x.moveTo(ab[3] - 5, ay - 8); x.lineTo(ab[3] + 8, ay); x.lineTo(ab[3] - 5, ay + 8); x.fill();
    x.beginPath(); x.arc(ab[4], ay, 15, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "#fff"; rr(x, W / 2 - 70, H - 14, 140, 6, 3); x.fill();
    (o.coracoes || []).forEach((c) => { x.globalAlpha = Math.max(0, c.a); ICO.coracao(x, c.x, c.y, c.s, true, c.cor || "#ff3040"); x.globalAlpha = 1; });
    if (o.selo) { x.globalAlpha = o.selo.a; x.fillStyle = "#ff3040"; rr(x, W / 2 - 92, 300, 184, 54, 27); x.fill(); x.fillStyle = "#fff"; x.font = "800 26px -apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif"; x.textAlign = "center"; x.fillText(o.selo.txt, W / 2, 336); x.textAlign = "left"; x.globalAlpha = 1; }
    igT.needsUpdate = true;
  }

  // feed com reels de verdade: o atual toca sem som, o dedo passa e o próximo entra
  function desenharFeed(off) {
    const lista = midia.feed || [], n = lista.length || 1;
    const i0 = Math.floor(off), f = suave(off - i0), a = lista[((i0 % n) + n) % n] || {}, b = lista[(((i0 + 1) % n) + n) % n] || {};
    const va = tocar(a.v); video(b.v); // o próximo já vai carregando, para não entrar parado
    desenharIG({
      usuario: a.conta || "seu.perfil", legenda: a.legenda || "", corAvatar: a.cor || "#6b7280",
      fundo: (x) => {
        x.save(); x.translate(0, -f * H);
        if (!cobrir(x, pronto(va) ? va : imgEl(a.poster), 0, 0, W, H)) { x.fillStyle = "#111"; x.fillRect(0, 0, W, H); }
        if (f > 0.001) cobrir(x, imgEl(b.poster), 0, H, W, H);
        x.restore();
      },
      selo: f > 0.05 && f < 0.95 ? { txt: "↑ pulou", a: Math.sin(f * Math.PI) } : null,
    });
  }

  // prévia do editor: as camadas entram por cima de um clipe cru (o vídeo é arrastado pela rolagem)
  const LEG = ["ele", "se", "mexe…", "mas", "não", "bombeia", "sangue"];
  const GANCHO = ["FA: DÁ PRA", "VIVER ANOS.", "FV: MINUTOS."];
  function desenharEdicao(p, cam, el) {
    const x = igx; x.setTransform(ESC, 0, 0, ESC, 0, 0); x.fillStyle = "#050608"; x.fillRect(0, 0, W, H); x.textAlign = "left";
    if (cam[0] > 0) { x.globalAlpha = cam[0]; cobrir(x, el, 0, 0, W, H, [0.18, 0.76]); x.globalAlpha = 1; }
    else if (p < 0.12) { x.fillStyle = "rgba(255,255,255,.35)"; x.font = "500 28px DM Sans, sans-serif"; x.textAlign = "center"; x.fillText("linha do tempo vazia", W / 2, H / 2); x.textAlign = "left"; }
    else { x.strokeStyle = "rgba(143,211,255,.12)"; x.lineWidth = 1; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo((i * W) / 6, 0); x.lineTo((i * W) / 6, H); x.stroke(); } for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(0, (i * H) / 12); x.lineTo(W, (i * H) / 12); x.stroke(); } }
    if (cam[1] > 0) {
      x.globalAlpha = cam[1]; x.textAlign = "center"; x.lineJoin = "round";
      GANCHO.forEach((l, i) => { x.font = `800 62px DM Sans, "Arial Narrow", sans-serif`; x.strokeStyle = "#000"; x.lineWidth = 12; x.strokeText(l, W / 2, 230 + i * 72); x.fillStyle = i === 2 ? "#ff4d6e" : "#fff"; x.fillText(l, W / 2, 230 + i * 72); });
      x.textAlign = "left"; x.globalAlpha = 1;
    }
    if (cam[2] > 0) {
      x.globalAlpha = cam[2]; const k = Math.floor(p * 40) % LEG.length, frase = LEG.slice(Math.max(0, k - 2), k + 1);
      x.font = "800 44px DM Sans, sans-serif"; const tw = x.measureText(frase.join(" ")).width;
      x.fillStyle = "rgba(0,0,0,.55)"; rr(x, W / 2 - tw / 2 - 22, H - 470, tw + 44, 70, 14); x.fill();
      let c0 = W / 2 - tw / 2;
      frase.forEach((w, i) => { x.fillStyle = i === frase.length - 1 ? "#ffe14d" : "#fff"; x.fillText(w, c0, H - 422); c0 += x.measureText(w + " ").width; });
      x.globalAlpha = 1;
    }
    if (cam[3] > 0) {
      x.globalAlpha = cam[3]; const b = Math.abs(Math.sin(p * 60));
      for (let i = 0; i < 18; i++) { const h = 8 + Math.abs(Math.sin(i * 1.7 + p * 50)) * 40 * (0.5 + b * 0.5); x.fillStyle = "#ffb547"; x.fillRect(40 + i * 12, H - 180 - h / 2, 6, h); }
      x.fillStyle = "#fff"; x.font = "600 24px DM Sans, sans-serif"; x.fillText("♫ trilha + efeitos", 270, H - 172); x.globalAlpha = 1;
    }
    if (cam[4] > 0) {
      x.globalAlpha = cam[4]; x.fillStyle = "#ff4d2e"; rr(x, 70, H - 330, W - 140, 86, 43); x.fill();
      x.fillStyle = "#0a1220"; x.font = "800 34px DM Sans, sans-serif"; x.textAlign = "center"; x.fillText("Comenta A ou B 👇", W / 2, H - 274); x.textAlign = "left"; x.globalAlpha = 1;
    }
    x.fillStyle = "rgba(255,77,46,.95)"; x.beginPath(); x.arc(46, 52, 9, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#fff"; x.font = "600 22px DM Sans, sans-serif"; x.fillText("PRÉVIA", 64, 60);
    igT.needsUpdate = true;
  }

  // ---------- s-problema: o site genérico que perde o paciente ----------
  // A tela conta os quatro passos do texto, cada um na sua faixa da rolagem (0–0,25 · 0,25–0,5 · 0,5–0,75 · 0,75–1):
  //   1. a página não abre (os segundos correm) e ele fecha a aba;
  //   2. abriu, mas a busca na página por "ginecologia" não acha nada;
  //   3. rola até o rodapé, não há botão de agendar, e a busca por "agendar" também não acha;
  //   4. volta à pesquisa, clica no outro consultório, que agenda pelo WhatsApp, e a consulta fica marcada lá.
  // Desenho em 960×600 (escala RS no canvas); só redesenha quando a cena muda, porque cada envio da textura pesa na placa.
  const RS = grande ? 1.5 : 1;
  const siteC = canvas(960 * RS, 600 * RS), sx = siteC.getContext("2d"), siteT = texCanvas(siteC);
  let siteChave = "";
  const NAV = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif', ARIAL = "Arial, Helvetica, sans-serif";
  const TOPO = 86, ABA = { x: 84, w: 236 }, FECHA = { x: ABA.x + ABA.w - 24, y: 24 };
  // posição do cursor por quadros-chave [p, x, y], com aceleração suave entre eles
  const trajeto = (p, k) => {
    if (p <= k[0][0]) return [k[0][1], k[0][2]];
    for (let i = 1; i < k.length; i++) if (p <= k[i][0]) { const e = glide(faixa(p, k[i - 1][0], k[i][0])); return [k[i - 1][1] + (k[i][1] - k[i - 1][1]) * e, k[i - 1][2] + (k[i][2] - k[i - 1][2]) * e]; }
    const u = k[k.length - 1]; return [u[1], u[2]];
  };
  const girando = (x, cx, cy, r, t, cor, lw) => { const a = t * 6; x.strokeStyle = cor; x.lineWidth = lw; x.lineCap = "round"; x.beginPath(); x.arc(cx, cy, r, a, a + 4.4); x.stroke(); };
  // sombra em camadas: o shadowBlur do canvas custa caro a cada redesenho
  const sombra = (x, X, Y, W, H, r, k = 1) => { for (let i = 4; i >= 1; i--) { x.fillStyle = `rgba(0,0,0,${0.028 * k})`; rr(x, X - i * 1.6, Y - i * 1.6 + 3, W + i * 3.2, H + i * 3.2, r + i * 1.6); x.fill(); } };
  const check = (x, cx, cy, s, cor, lw) => { x.strokeStyle = cor; x.lineWidth = lw; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(cx - s * 0.5, cy); x.lineTo(cx - s * 0.12, cy + s * 0.38); x.lineTo(cx + s * 0.55, cy - s * 0.4); x.stroke(); };
  function navegador(x, aba, t) {
    // aba: { titulo, icone: "carregando" | "site" | "busca" | "chat", fecha: 0–1, url }
    x.fillStyle = "#dee1e6"; x.fillRect(0, 0, 960, 44);
    ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(22 + i * 20, 22, 6.5, 0, Math.PI * 2); x.fill(); });
    const lw = aba.titulo ? ABA.w * (1 - (aba.fecha || 0)) : 0;
    if (lw > 4) {
      x.fillStyle = "#fff"; rr(x, ABA.x, 8, lw, 36, 10); x.fill(); x.fillRect(ABA.x, 30, lw, 14);
      x.save(); x.beginPath(); x.rect(ABA.x, 8, lw, 36); x.clip();
      if (aba.icone === "carregando") girando(x, ABA.x + 22, 26, 7, t, "#1a73e8", 2.6);
      else { x.fillStyle = aba.icone === "chat" ? "#25d366" : aba.icone === "busca" ? "#5f6368" : "#2f6fb2"; x.beginPath(); x.arc(ABA.x + 22, 26, 8, 0, Math.PI * 2); x.fill();
        if (aba.icone === "site") { x.fillStyle = "#fff"; x.fillRect(ABA.x + 20.5, 21, 3, 10); x.fillRect(ABA.x + 17, 24.5, 10, 3); } }
      x.fillStyle = "#202124"; x.font = `400 15px ${NAV}`; x.textAlign = "left"; x.fillText(aba.titulo, ABA.x + 40, 31);
      x.strokeStyle = "#5f6368"; x.lineWidth = 1.8; x.lineCap = "round"; x.beginPath();
      x.moveTo(ABA.x + lw - 29, 21); x.lineTo(ABA.x + lw - 19, 31); x.moveTo(ABA.x + lw - 19, 21); x.lineTo(ABA.x + lw - 29, 31); x.stroke();
      x.restore();
    }
    // "+" de nova aba
    const mx = ABA.x + lw + 22; x.strokeStyle = "#5f6368"; x.lineWidth = 2; x.beginPath(); x.moveTo(mx - 7, 26); x.lineTo(mx + 7, 26); x.moveTo(mx, 19); x.lineTo(mx, 33); x.stroke();
    // barra de endereço
    x.fillStyle = "#fff"; x.fillRect(0, 44, 960, 42);
    x.strokeStyle = "#5f6368"; x.lineWidth = 2; x.lineJoin = "round"; x.lineCap = "round";
    x.beginPath(); x.moveTo(30, 65); x.lineTo(20, 65); x.moveTo(25, 59); x.lineTo(19, 65); x.lineTo(25, 71); x.stroke();
    x.strokeStyle = "#bdc1c6"; x.beginPath(); x.moveTo(52, 65); x.lineTo(62, 65); x.moveTo(57, 59); x.lineTo(63, 65); x.lineTo(57, 71); x.stroke();
    x.strokeStyle = "#5f6368"; x.beginPath(); x.arc(91, 65, 7, -0.4, Math.PI * 1.6); x.stroke();
    x.fillStyle = "#f1f3f4"; rr(x, 118, 50, 740, 30, 15); x.fill();
    if (aba.url) {
      x.strokeStyle = "#5f6368"; x.lineWidth = 1.8;
      // na página de resultados o navegador mostra a própria pesquisa (lupa); nos sites, o cadeado
      if (aba.lupa) { x.beginPath(); x.arc(138, 63, 5.5, 0, Math.PI * 2); x.moveTo(142, 67); x.lineTo(146, 71); x.stroke(); }
      else { rr(x, 133, 63, 11, 9, 2); x.stroke(); x.beginPath(); x.arc(138.5, 62, 3.6, Math.PI, 0); x.stroke(); }
      x.fillStyle = "#202124"; x.font = `400 16px ${NAV}`; x.fillText(aba.url, 156, 70);
    } else { x.fillStyle = "#80868b"; x.font = `400 16px ${NAV}`; x.fillText("Pesquise ou digite um endereço", 140, 70); }
    x.fillStyle = "#5f6368"; [0, 1, 2].forEach((i) => { x.beginPath(); x.arc(934, 58 + i * 7, 2, 0, Math.PI * 2); x.fill(); });
    x.fillStyle = "#dadce0"; x.fillRect(0, TOPO - 1, 960, 1);
  }
  function seta(x, cx, cy, clique) {
    if (clique > 0 && clique < 1) { x.strokeStyle = `rgba(26,115,232,${(1 - clique) * 0.9})`; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 8 + clique * 26, 0, Math.PI * 2); x.stroke(); }
    x.save(); x.translate(cx, cy); x.scale(1.35, 1.35);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 21); x.lineTo(5, 16.5); x.lineTo(8.6, 24.5); x.lineTo(12, 23); x.lineTo(8.5, 15.2); x.lineTo(15, 15.2); x.closePath();
    x.lineJoin = "round"; x.strokeStyle = "#fff"; x.lineWidth = 3; x.stroke(); x.fillStyle = "#111"; x.fill();
    x.restore();
  }
  // busca na página (Ctrl+F): o texto vai sendo digitado e, no fim, "0 de 0" em vermelho
  function buscaNaPagina(x, texto, n, achou, a) {
    if (a <= 0) return;
    const X = 520, Y = TOPO + 12, W = 420, H = 58, falhou = achou === false;
    x.save(); x.globalAlpha = a; x.translate(0, (1 - a) * -10);
    sombra(x, X, Y, W, H, 12, 1.4); x.fillStyle = "#fff"; rr(x, X, Y, W, H, 12); x.fill();
    x.strokeStyle = falhou ? "#d93025" : "#1a73e8"; x.lineWidth = 2.5; rr(x, X, Y, W, H, 12); x.stroke();
    x.strokeStyle = "#5f6368"; x.lineWidth = 2.6; x.beginPath(); x.arc(X + 30, Y + 26, 9, 0, Math.PI * 2); x.moveTo(X + 37, Y + 33); x.lineTo(X + 44, Y + 40); x.stroke();
    const vis = texto.slice(0, n); x.fillStyle = falhou ? "#c5221f" : "#202124"; x.font = `500 26px ${NAV}`; x.textAlign = "left"; x.fillText(vis, X + 58, Y + 38);
    if (!falhou && n <= texto.length) { const cw = x.measureText(vis).width; x.fillStyle = "#1a73e8"; x.fillRect(X + 60 + cw, Y + 16, 2.5, 28); }
    if (falhou) {
      x.fillStyle = "#d93025"; x.font = `700 24px ${NAV}`; x.textAlign = "right"; x.fillText("0 de 0", X + W - 20, Y + 37);
      x.textAlign = "left"; x.fillStyle = "#fce8e6"; rr(x, X, Y + H + 10, W, 46, 10); x.fill();
      x.fillStyle = "#c5221f"; x.font = `600 21px ${NAV}`; x.fillText(`Nenhum “${texto}” nesta página`, X + 20, Y + H + 40);
    }
    x.restore();
  }
  // o site genérico (sem especialidade, sem botão de agendar); rolar = deslocamento da página em px
  // A página inteira é desenhada uma vez num canvas próprio; a cada quadro só se copia o trecho visível.
  const PAG_H = 1000;
  let pagC = null;
  function paginaGenerica(x, rolar) {
    if (!pagC) { pagC = canvas(960 * RS, PAG_H * RS); const c = pagC.getContext("2d"); c.setTransform(RS, 0, 0, RS, 0, 0); desenharPagina(c); }
    x.drawImage(pagC, 0, rolar * RS, 960 * RS, (600 - TOPO) * RS, 0, TOPO, 960, 600 - TOPO);
  }
  function desenharPagina(x) {
    x.fillStyle = "#fff"; x.fillRect(0, 0, 960, PAG_H);
    // topo do site: logo genérica e menu
    x.fillStyle = "#2f6fb2"; x.fillRect(40, 24, 30, 30); x.fillStyle = "#fff"; x.fillRect(51, 29, 8, 20); x.fillRect(45, 35, 20, 8);
    x.fillStyle = "#2f6fb2"; x.font = `700 24px ${ARIAL}`; x.textAlign = "left"; x.fillText("Seu Consultório", 82, 48);
    x.fillStyle = "#555"; x.font = `400 17px ${ARIAL}`; let mx = 470; for (const m of ["Início", "Quem somos", "Serviços", "Blog", "Contato"]) { x.fillText(m, mx, 46); mx += x.measureText(m).width + 30; }
    // banner de banco de imagens
    const g = x.createLinearGradient(0, 78, 960, 330); g.addColorStop(0, "#6f97bd"); g.addColorStop(1, "#a9c2d8"); x.fillStyle = g; x.fillRect(0, 78, 960, 262);
    x.fillStyle = "rgba(255,255,255,.12)"; x.beginPath(); x.arc(780, 210, 150, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(880, 120, 90, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#fff"; x.font = `700 42px ${ARIAL}`; x.textAlign = "center"; x.fillText("Bem-vindo ao nosso site!", 480, 190);
    x.font = `400 21px ${ARIAL}`; x.fillText("Cuidando de você com carinho e dedicação.", 480, 228);
    x.strokeStyle = "#fff"; x.lineWidth = 2; rr(x, 410, 252, 140, 42, 4); x.stroke(); x.font = `700 16px ${ARIAL}`; x.fillText("SAIBA MAIS", 480, 279);
    x.font = `700 34px ${ARIAL}`; x.fillStyle = "rgba(255,255,255,.7)"; x.fillText("‹", 36, 222); x.fillText("›", 924, 222);
    [0, 1, 2].forEach((i) => { x.fillStyle = i ? "rgba(255,255,255,.45)" : "#fff"; x.beginPath(); x.arc(462 + i * 18, 322, 5, 0, Math.PI * 2); x.fill(); });
    // sobre nós: missão, visão e valores
    x.fillStyle = "#333"; x.font = `700 28px ${ARIAL}`; x.fillText("Sobre nós", 480, 396);
    x.fillStyle = "#777"; x.font = `400 17px ${ARIAL}`; x.fillText("Somos uma equipe comprometida com a sua saúde e o seu bem-estar.", 480, 428);
    ["Missão", "Visão", "Valores"].forEach((nome, i) => {
      const cx = 180 + i * 300; x.fillStyle = "#e3edf6"; x.beginPath(); x.arc(cx, 492, 30, 0, Math.PI * 2); x.fill(); x.fillStyle = "#2f6fb2"; x.beginPath(); x.arc(cx, 492, 9, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#333"; x.font = `700 20px ${ARIAL}`; x.fillText(nome, cx, 552);
      for (let l = 0; l < 3; l++) { x.fillStyle = "#d6d9de"; x.fillRect(cx - 100 + (l === 2 ? 30 : 0), 570 + l * 18, l === 2 ? 140 : 200, 8); }
    });
    // nossa estrutura: fotos que não carregaram
    x.fillStyle = "#333"; x.font = `700 28px ${ARIAL}`; x.fillText("Nossa estrutura", 480, 680);
    [0, 1, 2].forEach((i) => {
      const X = 60 + i * 290; x.fillStyle = "#eceef1"; x.fillRect(X, 704, 260, 130);
      x.strokeStyle = "#c3c8cf"; x.lineWidth = 2.5; x.lineJoin = "round"; x.beginPath(); x.moveTo(X + 96, 790); x.lineTo(X + 122, 758); x.lineTo(X + 140, 778); x.lineTo(X + 152, 766); x.lineTo(X + 170, 790); x.closePath(); x.stroke();
      x.beginPath(); x.arc(X + 158, 744, 7, 0, Math.PI * 2); x.stroke();
    });
    // rodapé: só um e-mail, nenhum botão de agendar
    x.fillStyle = "#2b2f36"; x.fillRect(0, 866, 960, PAG_H - 866);
    x.textAlign = "left"; x.fillStyle = "#fff"; x.font = `700 20px ${ARIAL}`; x.fillText("Seu Consultório", 60, 906);
    x.fillStyle = "#aab0b9"; x.font = `400 16px ${ARIAL}`; x.fillText("Rua Exemplo, 123 · Centro", 60, 934); x.fillText("contato@seuconsultorio.com.br", 60, 958);
    x.textAlign = "right"; x.fillText("© 2019 · Todos os direitos reservados", 900, 958);
    x.textAlign = "left";
  }
  // a página de resultados também fica pronta de antemão, nas duas versões (com e sem o 1º resultado em destaque)
  const pesqC = [];
  function paginaPesquisa(x, foco) {
    const k = foco ? 1 : 0;
    if (!pesqC[k]) { const c = canvas(960 * RS, (600 - TOPO) * RS), cx = c.getContext("2d"); cx.setTransform(RS, 0, 0, RS, 0, 0); desenharPesquisa(cx, foco); pesqC[k] = c; }
    x.drawImage(pesqC[k], 0, TOPO, 960, 600 - TOPO);
  }
  function desenharPesquisa(x, foco) {
    x.save();
    x.fillStyle = "#fff"; x.fillRect(0, 0, 960, 600 - TOPO);
    x.strokeStyle = "#dfe1e5"; x.lineWidth = 1.5; rr(x, 40, 18, 620, 46, 23); x.stroke();
    x.fillStyle = "#202124"; x.font = `400 19px ${NAV}`; x.textAlign = "left"; x.fillText("ginecologista perto de mim", 70, 48);
    x.strokeStyle = "#5f6368"; x.lineWidth = 2.4; x.beginPath(); x.arc(622, 39, 8, 0, Math.PI * 2); x.moveTo(628, 45); x.lineTo(635, 52); x.stroke();
    x.fillStyle = "#ebebeb"; x.fillRect(0, 80, 960, 1);
    // 1º resultado: o outro consultório, que agenda pelo WhatsApp
    x.fillStyle = foco ? "#f2f8f3" : "#fff"; rr(x, 30, 96, 650, 196, 14); x.fill(); if (foco) { x.strokeStyle = "#bfe3c6"; x.lineWidth = 1.5; rr(x, 30, 96, 650, 196, 14); x.stroke(); }
    x.fillStyle = "#4d5156"; x.font = `400 15px ${NAV}`; x.fillText("outroconsultorio.com.br", 54, 126);
    x.fillStyle = "#1a0dab"; x.font = `500 25px ${NAV}`; x.fillText("Outro consultório · Ginecologia", 54, 160);
    x.fillStyle = "#e8a400"; x.font = `400 18px ${NAV}`; x.fillText("★★★★★", 54, 190); x.fillStyle = "#4d5156"; x.fillText("4,9 · 212 avaliações", 140, 190);
    x.fillText("Atendimento para mulheres em todas as fases da vida.", 54, 218);
    x.fillStyle = "#25d366"; rr(x, 54, 234, 262, 44, 22); x.fill();
    x.fillStyle = "#fff"; x.font = `700 18px ${NAV}`; x.fillText("Agendar pelo WhatsApp", 82, 262);
    // 2º: o site dele, já visitado
    x.fillStyle = "#4d5156"; x.font = `400 15px ${NAV}`; x.fillText("seuconsultorio.com.br", 54, 330);
    x.fillStyle = "#681da8"; x.font = `500 23px ${NAV}`; x.fillText("Seu Consultório · Bem-vindo ao nosso site!", 54, 362);
    x.fillStyle = "#70757a"; x.font = `400 17px ${NAV}`; x.fillText("Você visitou esta página hoje.", 54, 390);
    for (let l = 0; l < 2; l++) { x.fillStyle = "#e8eaed"; x.fillRect(54, 430 + l * 40, l ? 420 : 560, 10); x.fillRect(54, 448 + l * 40, l ? 300 : 460, 8); }
    x.restore();
  }
  // a conversa com o outro consultório termina com a consulta marcada (q de 0 a 1)
  function paginaChat(x, q, t) {
    x.save(); x.beginPath(); x.rect(0, TOPO, 960, 600 - TOPO); x.clip(); x.translate(0, TOPO);
    x.fillStyle = "#efeae2"; x.fillRect(0, 0, 960, 600);
    x.fillStyle = "#f0f2f5"; x.fillRect(0, 0, 960, 70); x.fillStyle = "#e0e3e7"; x.fillRect(0, 70, 960, 1);
    x.fillStyle = "#25a36a"; x.beginPath(); x.arc(56, 35, 24, 0, Math.PI * 2); x.fill(); x.fillStyle = "#fff"; x.font = `700 19px ${NAV}`; x.textAlign = "center"; x.fillText("OC", 56, 42);
    const digitando = (q > 0.18 && q < 0.36) || (q > 0.58 && q < 0.72);
    x.textAlign = "left"; x.fillStyle = "#111b21"; x.font = `600 21px ${NAV}`; x.fillText("Outro consultório · Ginecologia", 96, 32);
    x.fillStyle = digitando ? "#1fa855" : "#667781"; x.font = `400 16px ${NAV}`; x.fillText(digitando ? "digitando…" : "online", 96, 56);
    const msg = (txt, eu, y, a, hora) => {
      if (a <= 0) return 0; x.font = `400 22px ${NAV}`; const w = x.measureText(txt).width + (eu ? 96 : 80), X = eu ? 960 - 40 - w : 40;
      x.save(); x.globalAlpha = a; x.translate(0, (1 - a) * 12);
      x.fillStyle = eu ? "#d9fdd3" : "#fff"; rr(x, X, y, w, 50, 10); x.fill();
      x.fillStyle = "#111b21"; x.fillText(txt, X + 16, y + 33);
      x.fillStyle = "#667781"; x.font = `400 13px ${NAV}`; x.textAlign = "right"; x.fillText(hora, X + w - (eu ? 36 : 14), y + 38); x.textAlign = "left";
      if (eu) { x.strokeStyle = "#53bdeb"; x.lineWidth = 2; x.lineCap = "round"; x.beginPath(); for (const d of [0, 6]) { x.moveTo(X + w - 30 + d, y + 33); x.lineTo(X + w - 26 + d, y + 37); x.lineTo(X + w - 19 + d, y + 28); } x.stroke(); }
      x.restore(); return 62;
    };
    const ap = (a, b) => suave(faixa(q, a, b));
    let y = 92;
    y += msg("Oi! Quero marcar uma consulta.", true, y, ap(0.02, 0.12), "10:12");
    if (digitando && q < 0.4) { x.fillStyle = "#fff"; rr(x, 40, y, 84, 44, 10); x.fill(); [0, 1, 2].forEach((i) => { x.fillStyle = `rgba(102,119,129,${0.4 + 0.6 * Math.max(0, Math.sin(t * 8 - i))})`; x.beginPath(); x.arc(64 + i * 18, y + 22, 5, 0, Math.PI * 2); x.fill(); }); }
    y += msg("Claro! Temos terça, às 14h. Pode ser?", false, y, ap(0.36, 0.46), "10:13");
    y += msg("Pode marcar!", true, y, ap(0.48, 0.56), "10:13");
    if (digitando && q > 0.5) { x.fillStyle = "#fff"; rr(x, 40, y, 84, 44, 10); x.fill(); [0, 1, 2].forEach((i) => { x.fillStyle = `rgba(102,119,129,${0.4 + 0.6 * Math.max(0, Math.sin(t * 8 - i))})`; x.beginPath(); x.arc(64 + i * 18, y + 22, 5, 0, Math.PI * 2); x.fill(); }); }
    // cartão de confirmação
    const c = ap(0.72, 0.86);
    if (c > 0) {
      x.save(); x.globalAlpha = c; const s = 0.92 + 0.08 * c; x.translate(40, y); x.scale(s, s);
      sombra(x, 0, 0, 470, 132, 14); x.fillStyle = "#fff"; rr(x, 0, 0, 470, 132, 14); x.fill();
      x.fillStyle = "#1fa855"; x.beginPath(); x.arc(58, 66, 34, 0, Math.PI * 2); x.fill(); check(x, 58, 67, 34, "#fff", 6);
      x.fillStyle = "#111b21"; x.font = `700 32px ${NAV}`; x.fillText("Consulta marcada", 112, 58);
      x.fillStyle = "#3b4a54"; x.font = `400 20px ${NAV}`; x.fillText("Terça, às 14h · Outro consultório", 112, 92);
      x.restore();
    }
    x.restore();
  }
  // O que a tela mostra no ponto p da rolagem, em valores arredondados: a chave só muda quando algo visível muda,
  // e só então a textura é redesenhada e enviada à placa. O carregando e o "digitando…" giram sozinhos a 15 q/s.
  function cenaSite(p, t) {
    const q = (v, n) => Math.round(v * n) / n, giro = Math.floor(t * 15) / 15, pos = (k) => trajeto(p, k).map(Math.round);
    if (p < 0.25) {
      const fecha = q(faixa(p, 0.2, 0.225), 20);
      return { f: 1, fecha, seg: 1 + Math.floor(faixa(p, 0.01, 0.19) * 8), barra: q(faixa(p, 0, 0.2), 60), t: fecha < 1 ? giro : 0,
        cur: pos([[0, 640, 470], [0.12, 640, 470], [0.195, FECHA.x, FECHA.y + 2]]), clique: q(faixa(p, 0.196, 0.24), 24) };
    }
    if (p < 0.5) return { f: 2, n: Math.round(faixa(p, 0.305, 0.37) * 11), falhou: p > 0.385, a: q(suave(faixa(p, 0.28, 0.3)), 20), cur: pos([[0.25, 640, 470], [0.28, 560, 420]]) };
    if (p < 0.75) return { f: 3, rolar: Math.round(glide(faixa(p, 0.505, 0.62)) * (PAG_H - (600 - TOPO))), n: Math.round(faixa(p, 0.645, 0.69) * 7), falhou: p > 0.7,
      a: q(suave(faixa(p, 0.625, 0.645)), 20), cur: pos([[0.5, 560, 420], [0.56, 380, 470], [0.62, 300, 530]]) };
    if (p >= 0.835) { const qc = q(faixa(p, 0.845, 0.99), 100); return { f: 4, chat: true, qc, t: (qc > 0.18 && qc < 0.36) || (qc > 0.58 && qc < 0.72) ? giro : 0 }; }
    return { f: 4, chat: false, foco: p > 0.8, cur: pos([[0.75, 300, 530], [0.81, 200, 342]]), clique: q(faixa(p, 0.812, 0.85), 24) };
  }
  function desenharSite(p, t) {
    const c = cenaSite(p, t), chave = JSON.stringify(c);
    if (chave === siteChave) return;
    siteChave = chave;
    const x = sx; x.setTransform(RS, 0, 0, RS, 0, 0); x.textAlign = "left"; x.globalAlpha = 1;
    const SITE = { titulo: "Seu Consultório", icone: "site", url: "seuconsultorio.com.br" };
    if (c.f === 1) {
      // 1. não abre: os segundos correm, ele leva o cursor até o ✕ e fecha a aba
      navegador(x, { titulo: c.fecha < 1 ? "Carregando…" : "", icone: "carregando", fecha: c.fecha, url: c.fecha < 1 ? "seuconsultorio.com.br" : "" }, c.t);
      x.fillStyle = "#fff"; x.fillRect(0, TOPO, 960, 600 - TOPO);
      if (c.fecha < 1) {
        x.fillStyle = "#1a73e8"; x.fillRect(0, TOPO - 1, 960 * (0.06 + 0.22 * c.barra), 3);
        girando(x, 480, 286, 34, c.t, "#9aa0a6", 6);
        x.textAlign = "center"; x.fillStyle = "#5f6368"; x.font = `500 24px ${NAV}`; x.fillText("Carregando…", 480, 364);
        x.fillStyle = "#9aa0a6"; x.font = `700 46px ${NAV}`; x.fillText(`${c.seg} s`, 480, 424);
        x.textAlign = "left"; x.fillStyle = "#f1f3f4"; rr(x, 8, 556, 330, 34, 8); x.fill(); x.fillStyle = "#3c4043"; x.font = `400 16px ${NAV}`; x.fillText("Aguardando seuconsultorio.com.br…", 20, 579);
      } else {
        x.textAlign = "center"; x.strokeStyle = "#dfe1e5"; x.lineWidth = 1.5; rr(x, 250, 300, 460, 50, 25); x.stroke();
        x.fillStyle = "#9aa0a6"; x.font = `400 18px ${NAV}`; x.fillText("Pesquise ou digite um endereço", 480, 332); x.textAlign = "left";
      }
    } else if (c.f === 2) {
      // 2. abriu, mas o site não diz a especialidade: a busca por "ginecologia" não acha nada
      navegador(x, SITE, t); paginaGenerica(x, 0);
      buscaNaPagina(x, "ginecologia", c.n, c.falhou ? false : null, c.a);
    } else if (c.f === 3) {
      // 3. rola até o rodapé: nenhum botão de agendar; a busca por "agendar" também não acha
      navegador(x, SITE, t); paginaGenerica(x, c.rolar);
      x.fillStyle = "rgba(0,0,0,.28)"; rr(x, 948, TOPO + 6 + (c.rolar / PAG_H) * (600 - TOPO), 6, ((600 - TOPO) / PAG_H) * (600 - TOPO) - 12, 3); x.fill();
      buscaNaPagina(x, "agendar", c.n, c.falhou ? false : null, c.a);
    } else if (c.chat) {
      // 4b. a conversa com o outro consultório termina com a consulta marcada
      navegador(x, { titulo: "Outro consultório", icone: "chat", url: "web.whatsapp.com" }, t); paginaChat(x, c.qc, c.t);
    } else {
      // 4a. volta à pesquisa e clica no outro consultório, que agenda pelo WhatsApp
      navegador(x, { titulo: "ginecologista perto de mim", icone: "busca", url: "ginecologista perto de mim", lupa: true }, t); paginaPesquisa(x, c.foco);
    }
    if (c.cur) seta(x, c.cur[0], c.cur[1], c.clique || 0);
    siteT.needsUpdate = true;
  }

  // o site de um consultório sendo construído (k de 0 a 5): mensagem → design → conteúdo → celular → ação.
  // É a abertura do site do Dr. Valter Dias; no fim a tela vira a captura real (midia.obra).
  const obraC = canvas(1008, 630), ox = obraC.getContext("2d"), obraT = texCanvas(obraC);
  const obraCelC = canvas(540 * ESC, 1170 * ESC), ocx = obraCelC.getContext("2d"), obraCelT = texCanvas(obraCelC);
  const SERIFA = '"Cormorant Garamond", Georgia, "Times New Roman", serif';
  const OB = { ouro: "#b99a5b", ouroE: "#8a6b22", creme: "#f7f4ee", tinta: "#1d1a16", a: "Estética que começa", b: "pela sua saúde",
    sobre: ["FARMÁCIA CLÍNICA & SAÚDE ESTÉTICA · ADAMANTINA"], sobreCel: ["FARMÁCIA CLÍNICA & SAÚDE", "ESTÉTICA · ADAMANTINA"],
    texto: ["Antes de indicar qualquer procedimento, avalio sua pele,", "sua rotina e os remédios que você usa."],
    textoCel: ["Antes de indicar qualquer", "procedimento, avalio sua pele, sua", "rotina e os remédios que você usa."], cta: "Agendar minha avaliação" };
  // medidas de cada tela: barra do topo, faixa do mármore, estrela, sobretítulo, título, parágrafo e botão
  const medObra = (ehCel) => (ehCel
    ? { w: 540, h: 1170, topo: 78, faixa: 452, estrela: 590, sobre: 640, sobreTam: 15, ty: 748, tam: 53, passo: 60, par: 876, parTam: 25, parPasso: 37, bw: 400, bh: 84, by: 1014, ctaTam: 26 }
    : { w: 1008, h: 630, topo: 48, faixa: 296, estrela: 380, sobre: 410, sobreTam: 10.5, ty: 462, tam: 45, passo: 0, par: 502, parTam: 16, parPasso: 24, bw: 276, bh: 44, by: 562, ctaTam: 15 });
  const espacado = (x, txt, cx, y, sp) => { if ("letterSpacing" in x) x.letterSpacing = sp + "px"; x.fillText(txt, cx, y); if ("letterSpacing" in x) x.letterSpacing = "0px"; };
  const estrela = (x, cx, cy, r) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, q = i % 2 ? r * 0.3 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); };
  function obraFundo(x, m, ehCel) {
    const cx = m.w / 2;
    x.fillStyle = OB.creme; x.fillRect(0, 0, m.w, m.h);
    x.fillStyle = "#ebe5d8"; x.fillRect(0, m.topo, m.w, m.faixa);
    x.fillStyle = "#fbfaf6"; x.fillRect(0, 0, m.w, m.topo); x.fillStyle = "rgba(29,26,22,.1)"; x.fillRect(0, m.topo - 1, m.w, 1);
    x.textAlign = "center"; x.fillStyle = OB.tinta; x.font = "700 " + (ehCel ? 24 : 17) + "px DM Sans, sans-serif"; espacado(x, "VALTER DIAS", cx, m.topo * (ehCel ? 0.5 : 0.52), 1.5);
    x.fillStyle = "rgba(29,26,22,.72)"; x.font = "600 " + (ehCel ? 11 : 8) + "px DM Sans, sans-serif"; espacado(x, "FARMÁCIA CLÍNICA • ESTÉTICA", cx, m.topo * (ehCel ? 0.78 : 0.82), 2.4);
    x.fillStyle = OB.ouroE; estrela(x, cx, m.estrela, ehCel ? 13 : 9);
    x.font = "600 " + m.sobreTam + "px DM Sans, sans-serif"; (ehCel ? OB.sobreCel : OB.sobre).forEach((l, i) => espacado(x, l, cx, m.sobre + i * 25, 2.4));
  }
  function obraConteudo(x, m, ehCel) {
    cobrir(x, imgEl(ehCel ? midia.obra?.faixaCel : midia.obra?.faixa), 0, m.topo, m.w, m.faixa);
    x.textAlign = "center"; x.fillStyle = "rgba(29,26,22,.74)"; x.font = "400 " + m.parTam + "px DM Sans, sans-serif";
    (ehCel ? OB.textoCel : OB.texto).forEach((l, i) => x.fillText(l, m.w / 2, m.par + i * m.parPasso));
  }
  function obraTitulo(x, m, ehCel) {
    x.textAlign = "center"; x.fillStyle = OB.tinta; x.font = "500 " + m.tam + "px " + SERIFA;
    if (ehCel) { x.fillText(OB.a, m.w / 2, m.ty); x.fillText(OB.b, m.w / 2, m.ty + m.passo); } else x.fillText(OB.a + " " + OB.b, m.w / 2, m.ty);
  }
  function obraBotao(x, m, ehCel, pulso, brilho) {
    x.save(); x.translate(m.w / 2, m.by + m.bh / 2); x.scale(pulso, pulso);
    x.shadowColor = "rgba(185,154,91,.75)"; x.shadowBlur = 26 * brilho; x.fillStyle = OB.ouro; rr(x, -m.bw / 2, -m.bh / 2, m.bw, m.bh, m.bh / 2); x.fill(); x.shadowBlur = 0;
    x.fillStyle = OB.tinta; x.textAlign = "center"; x.font = "600 " + m.ctaTam + "px DM Sans, sans-serif"; x.fillText(OB.cta + "  →", 0, m.ctaTam * 0.35); x.restore();
    if (!ehCel) { x.fillStyle = OB.ouro; rr(x, m.w - 154, 11, 130, 26, 13); x.fill(); x.fillStyle = OB.tinta; x.textAlign = "center"; x.font = "600 10.5px DM Sans, sans-serif"; x.fillText("Agendar avaliação", m.w - 89, 28); }
  }
  function desenharObra(k, t, ehCel) {
    const x = ehCel ? ocx : ox, m = medObra(ehCel), w = m.w, h = m.h;
    if (ehCel) x.setTransform(ESC, 0, 0, ESC, 0, 0);
    const design = clamp(k - 1), conteudo = clamp(k - 2), acao = clamp(k - 4);
    x.globalAlpha = 1; x.textAlign = "left";
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, w, h);
    // design: creme, a barra do topo, a estrela e o sobretítulo em ouro
    if (design > 0) { x.globalAlpha = design; obraFundo(x, m, ehCel); x.globalAlpha = 1; }
    // conteúdo: o mármore da abertura e o texto de quem atende
    if (conteudo > 0) { x.globalAlpha = conteudo; obraConteudo(x, m, ehCel); x.globalAlpha = 1; }
    // mensagem: digitada sem estilo na primeira camada; com o design vira o título em serifa, no lugar
    if (design > 0.5) obraTitulo(x, m, ehCel);
    else {
      const n = Math.floor(clamp(k) * (OB.a.length + OB.b.length)), ta = OB.a.slice(0, n), tb = OB.b.slice(0, Math.max(0, n - OB.a.length));
      const tam = ehCel ? 56 : 54, ty = ehCel ? h * 0.36 : h * 0.44;
      x.textAlign = "left"; x.font = "400 " + tam + 'px "Times New Roman", serif'; x.fillStyle = "#000"; x.fillText(ta, 40, ty); x.fillText(tb, 40, ty + tam * 1.12);
      if (Math.floor(t * 2) % 2 && k < 1) { const seg = n > OB.a.length, ww = x.measureText(seg ? tb : ta).width; x.fillRect(44 + ww, (seg ? ty + tam * 1.12 : ty) - tam * 0.78, 4, tam * 0.92); }
    }
    // ação: o botão de agendar pulsando e, no computador, o cursor que clica
    if (acao > 0) {
      x.globalAlpha = acao; obraBotao(x, m, ehCel, 1 + Math.sin(t * 6) * 0.035 * acao, acao);
      if (!ehCel) {
        const q = clamp(acao * 1.4), px = w * 0.82 - q * (w * 0.82 - (w / 2 + m.bw * 0.22)), py = h * 0.97 - q * (h * 0.97 - (m.by + m.bh * 0.55));
        x.globalAlpha = 1; x.fillStyle = OB.tinta; x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 12, py + 30); x.lineTo(px + 18, py + 19); x.lineTo(px + 31, py + 15); x.closePath(); x.fill(); x.stroke();
      }
      x.globalAlpha = 1;
    }
    // guias de coluna enquanto o design não chegou
    if (design < 1) { x.globalAlpha = 0.3 * (1 - design); x.strokeStyle = OB.ouro; x.lineWidth = 1; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo((i * w) / 12, 0); x.lineTo((i * w) / 12, h); x.stroke(); } x.globalAlpha = 1; }
    (ehCel ? obraCelT : obraT).needsUpdate = true;
  }

  // conversa no WhatsApp
  const chatC = canvas(540 * ESC, 1170 * ESC), chx = chatC.getContext("2d"), chatT = texCanvas(chatC);
  const UIF = "-apple-system, SF Pro Text, Roboto, Segoe UI, sans-serif";
  // papel de parede do WhatsApp (traços miúdos), desenhado uma vez
  const papel = (() => {
    const c = canvas(540, 1170), x = c.getContext("2d"); x.fillStyle = "#0b141a"; x.fillRect(0, 0, 540, 1170);
    x.strokeStyle = "rgba(255,255,255,.045)"; x.lineWidth = 2.2; x.lineCap = "round";
    for (let i = 0; i < 170; i++) {
      const cx = (i * 97.3) % 540, cy = (i * 61.7 + (i % 7) * 13) % 1170, k = i % 4; x.beginPath();
      if (k === 0) x.arc(cx, cy, 9, 0, Math.PI * 2); else if (k === 1) { x.moveTo(cx - 10, cy); x.lineTo(cx + 10, cy); x.moveTo(cx, cy - 10); x.lineTo(cx, cy + 10); }
      else if (k === 2) { x.moveTo(cx - 9, cy + 6); x.quadraticCurveTo(cx, cy - 12, cx + 9, cy + 6); } else rr(x, cx - 8, cy - 6, 16, 12, 3);
      x.stroke();
    }
    return c;
  })();
  const balao = (x, txt, yy, direita, hora, a = 1) => {
    x.font = `400 27px ${UIF}`; const linhas = []; let l = "";
    for (const w of txt.split(" ")) { if (x.measureText(l + w).width > 340) { linhas.push(l.trim()); l = ""; } l += w + " "; }
    linhas.push(l.trim());
    const tw = Math.max(...linhas.map((s) => x.measureText(s).width)), w = Math.max(tw + 36, 170) + (direita ? 40 : 0), h = linhas.length * 35 + 44;
    const xx = direita ? 540 - w - 26 : 26, sc = 0.85 + 0.15 * a;
    x.save(); x.globalAlpha = a; x.translate(direita ? xx + w : xx, yy); x.scale(sc, sc); x.translate(-(direita ? xx + w : xx), -yy);
    x.fillStyle = direita ? "#005c4b" : "#202c33"; rr(x, xx, yy, w, h, 16); x.fill();
    x.beginPath(); if (direita) { x.moveTo(xx + w - 14, yy); x.lineTo(xx + w + 14, yy); x.lineTo(xx + w, yy + 18); } else { x.moveTo(xx + 14, yy); x.lineTo(xx - 14, yy); x.lineTo(xx, yy + 18); } x.fill();
    x.fillStyle = "#e9edef"; linhas.forEach((s, i) => x.fillText(s, xx + 18, yy + 38 + i * 35));
    x.fillStyle = "rgba(233,237,239,.6)"; x.font = `400 19px ${UIF}`; x.textAlign = "right"; x.fillText(hora, xx + w - (direita ? 50 : 16), yy + h - 14); x.textAlign = "left";
    if (direita) { x.strokeStyle = "#53bdeb"; x.lineWidth = 2.6; x.lineCap = "round"; x.beginPath(); for (const d of [0, 9]) { x.moveTo(xx + w - 44 + d, yy + h - 22); x.lineTo(xx + w - 38 + d, yy + h - 16); x.lineTo(xx + w - 27 + d, yy + h - 29); } x.stroke(); }
    x.restore(); return h;
  };
  // q 0–0,22: a mensagem do site já vem escrita na caixa · 0,22: enviada · 0,34–0,56: digitando · 0,56: resposta · 0,78: agendamento
  const MSG = "Olá! Vim pelo site e quero saber mais.";
  function desenharChat(q, t) {
    const x = chx; x.setTransform(ESC, 0, 0, ESC, 0, 0); x.textAlign = "left"; x.drawImage(papel, 0, 0);
    // barra de status e cabeçalho
    x.fillStyle = "#1f2c34"; x.fillRect(0, 0, 540, 172);
    x.fillStyle = "#e9edef"; x.font = `600 26px ${UIF}`; x.fillText("9:41", 46, 52); x.fillStyle = "#000"; rr(x, 206, 22, 128, 38, 19); x.fill();
    x.fillStyle = "#e9edef"; rr(x, 448, 34, 44, 20, 5); x.fill(); x.fillRect(494, 40, 4, 8); for (let i = 0; i < 4; i++) x.fillRect(390 + i * 10, 52 - i * 6, 7, 6 + i * 6);
    x.strokeStyle = "#e9edef"; x.lineWidth = 3.4; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(40, 104); x.lineTo(26, 120); x.lineTo(40, 136); x.stroke();
    const g = x.createLinearGradient(64, 92, 116, 148); g.addColorStop(0, "#5aa8ff"); g.addColorStop(1, "#1f5fd6"); x.fillStyle = g; x.beginPath(); x.arc(88, 120, 28, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#fff"; x.font = `700 24px ${UIF}`; x.textAlign = "center"; x.fillText("SC", 88, 129); x.textAlign = "left";
    const digitando = q > 0.34 && q < 0.56;
    x.fillStyle = "#e9edef"; x.font = `600 28px ${UIF}`; x.fillText("Seu consultório", 132, 114);
    x.fillStyle = digitando ? "#25d366" : "#8696a0"; x.font = `400 21px ${UIF}`; x.fillText(digitando ? "digitando…" : "online", 132, 144);
    x.strokeStyle = "#e9edef"; x.lineWidth = 2.8; rr(x, 398, 108, 34, 24, 6); x.stroke(); x.beginPath(); x.moveTo(432, 120); x.lineTo(446, 110); x.lineTo(446, 130); x.closePath(); x.stroke();
    x.beginPath(); x.arc(492, 118, 13, Math.PI * 0.6, Math.PI * 1.9); x.stroke();
    // etiqueta do dia
    x.fillStyle = "#182229"; rr(x, 220, 196, 100, 38, 10); x.fill(); x.fillStyle = "#8696a0"; x.font = `500 19px ${UIF}`; x.textAlign = "center"; x.fillText("HOJE", 270, 222); x.textAlign = "left";
    let y = 258;
    const ap = (a, b) => suave(faixa(q, a, b));
    if (q > 0.22) y += balao(x, MSG, y, true, "10:42", ap(0.22, 0.28)) + 16;
    if (digitando) {
      x.fillStyle = "#202c33"; rr(x, 26, y, 108, 58, 16); x.fill();
      for (let i = 0; i < 3; i++) { x.fillStyle = `rgba(233,237,239,${0.35 + 0.5 * Math.max(0, Math.sin(t * 7 - i * 0.9))})`; x.beginPath(); x.arc(56 + i * 24, y + 29, 7, 0, Math.PI * 2); x.fill(); }
    }
    if (q > 0.56) y += balao(x, "Oi! Que bom que veio. Me conta o que você procura?", y, false, "10:42", ap(0.56, 0.62)) + 16;
    if (q > 0.78) balao(x, "Quero agendar para esta semana.", y, true, "10:43", ap(0.78, 0.84));
    // caixa de mensagem: chega preenchida pelo link do site e é enviada
    x.fillStyle = "#0b141a"; x.fillRect(0, 1046, 540, 124);
    x.fillStyle = "#1f2c34"; rr(x, 18, 1060, 420, 70, 35); x.fill();
    const escrito = q < 0.22 ? MSG : "", brilho = q < 0.22 ? 0.5 + 0.5 * Math.sin(t * 6) : 0;
    x.fillStyle = escrito ? "#e9edef" : "#8696a0"; x.font = `400 25px ${UIF}`;
    x.save(); rr(x, 18, 1060, 420, 70, 35); x.clip(); x.fillText(escrito ? escrito.slice(0, 30) + "…" : "Mensagem", 40, 1104); x.restore();
    x.fillStyle = "#00a884"; x.beginPath(); x.arc(486, 1095, 36 + brilho * 4, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#fff"; x.beginPath();
    if (escrito) { x.moveTo(472, 1080); x.lineTo(506, 1095); x.lineTo(472, 1110); x.lineTo(478, 1095); x.closePath(); x.fill(); }
    else { rr(x, 478, 1076, 16, 28, 8); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 3; x.beginPath(); x.arc(486, 1096, 14, 0, Math.PI); x.moveTo(486, 1110); x.lineTo(486, 1118); x.stroke(); }
    x.fillStyle = "#fff"; rr(x, 200, 1156, 140, 6, 3); x.fill();
    chatT.needsUpdate = true;
  }

  // ---------- s-recepcao: a recepção digital da Compasso (demonstração), gravada no notebook e no celular ----------
  // Cada passo do texto tem a sua tela (midia.recepcao, na ordem dos passos): uma gravação, que toca pelo tempo e do
  // começo quando o passo entra, ou uma imagem parada. No computador o notebook fica à direita do texto e muda de plano a
  // cada passo (PLANOS_REC); no passo da pré-consulta o celular passa à frente. Em pé, só o celular.
  // Dentro da tela há uma câmera, como num gravador de tela com zoom: ela chega perto de onde o dedo do roteiro vai
  // tocar e acompanha o que muda (o rastro vem da gravação: media/sites/compasso/recepcao/foco.json, feito pelo
  // tools/recepcao-gravar.mjs); na imagem parada, aproxima devagar do ponto que importa. Para ficar nítido, o canvas
  // recebe só o pedaço que a câmera vê (com folga) da gravação em 2×, a cada 2 quadros (3 no nível leve), e o shader
  // anda com a câmera a cada quadro dentro desse pedaço, então o movimento fica liso mesmo com o vídeo a 30 q/s.
  const recNbC = canvas(Math.round(1440 * ESC), Math.round(900 * ESC)), rnx = recNbC.getContext("2d"), recNbT = texCanvas(recNbC);
  const recCelC = canvas(Math.round(540 * ESC), Math.round(1168 * ESC)), rcx = recCelC.getContext("2d"), recCelT = texCanvas(recCelC);
  const camRec = () => ({ x: 0.5, y: 0.5, z: 1 });
  const rec = { passo: -1, inicio: 0, parado: { nb: -1, cel: -1 }, celPre: -1, cam: { nb: camRec(), cel: camRec() }, corte: { nb: null, cel: null } };
  const FOLGA = 1.25, Z_MAX = 1.75;
  // em pé: onde começa o texto do passo (cada passo tem uma altura); medido de vez em quando, nunca a cada quadro
  const textoRec = { i: -1, q: -1, topo: 0.62 };
  const topoTextoRec = (i) => {
    if (textoRec.i !== i || quadro - textoRec.q > 30) {
      const el = document.querySelectorAll("#cap-recepcao .passo")[i];
      if (el) textoRec.topo = el.getBoundingClientRect().top / innerHeight;
      textoRec.i = i; textoRec.q = quadro;
    }
    return textoRec.topo;
  };
  // o rastro gravado: { passo: 0,1 s, d: [x, y, zoom, …] } com x e y em milésimos da tela e o zoom em centésimos
  const focoEm = (f, s) => {
    const d = f.d, n = d.length / 3, q = clamp(s / f.passo, 0, n - 1), i = Math.floor(q), j = Math.min(n - 1, i + 1), k = q - i;
    const v = (o) => d[i * 3 + o] + (d[j * 3 + o] - d[i * 3 + o]) * k;
    return [v(0) / 1000, v(1) / 1000, v(2) / 100];
  };
  // copia para o canvas o pedaço da gravação que a câmera vê (ou, enquanto o vídeo não tem quadro, o pôster inteiro)
  const recDesenhar = (lado, item, fonte) => {
    const el = pronto(fonte) ? fonte : imgEl(item.poster || item.img);
    if (!pronto(el)) return false;
    const [c, x, t] = lado === "nb" ? [recNbC, rnx, recNbT] : [recCelC, rcx, recCelT];
    const iw = el.videoWidth || el.naturalWidth, ih = el.videoHeight || el.naturalHeight, cam = rec.cam[lado];
    // no celular a tela vai inteira: quem aproxima é o aparelho (a tela é estreita; recortar cortaria as linhas de texto)
    const sc = el === fonte && lado === "nb" ? Math.min(1, FOLGA / cam.z) : 1, cx = clamp(cam.x, sc / 2, 1 - sc / 2), cy = clamp(cam.y, sc / 2, 1 - sc / 2);
    x.drawImage(el, (cx - sc / 2) * iw, (cy - sc / 2) * ih, sc * iw, sc * ih, 0, 0, c.width, c.height);
    rec.corte[lado] = { cx, cy, sc }; t.needsUpdate = true; return true;
  };
  // legenda ao lado do aparelho: o que a gravação mostra naquele segundo (os marcos do roteiro); some na troca de passo
  let legEl = null, legTxt = null, legLado = 0, legTexto = false;
  const legenda = (txt, ld, sobTexto = false) => {
    legEl = legEl || document.querySelector(".rec-legenda"); if (!legEl) return;
    if (txt !== legTxt) {
      legTxt = txt; legEl.classList.toggle("is-on", !!txt);
      if (txt) { legEl.lastElementChild.textContent = txt; legEl.classList.remove("troca"); void legEl.offsetWidth; legEl.classList.add("troca"); }
    }
    if (ld !== legLado) { legLado = ld; legEl.classList.toggle("rec-legenda--esq", ld < 0); }
    if (sobTexto !== legTexto) { legTexto = sobTexto; legEl.classList.toggle("rec-legenda--texto", sobTexto); }
  };
  // no computador: onde termina a coluna do texto (ele fica sempre à esquerda), para o notebook usar só a faixa livre ao lado
  const textoFimRec = { q: -99, fim: 0.4 };
  const fimTextoRec = () => {
    if (quadro - textoFimRec.q > 30) {
      const el = document.querySelector("#cap-recepcao .passo"), r = el?.getBoundingClientRect();
      if (r?.width) textoFimRec.fim = r.right / innerWidth;
      textoFimRec.q = quadro;
    }
    return textoFimRec.fim;
  };
  // Os planos do notebook, um por tela do roteiro (midia.recepcao[].tela), como as tomadas de um filme:
  //   w     largura dele na faixa livre à direita do texto (1 = a faixa inteira; a altura também limita)
  //   al    onde ele se encosta nessa faixa (0 junto do texto, 1 na borda direita)
  //   dy dz deslocamentos: dy em alturas da tampa; dz na profundidade (muda a perspectiva, não o tamanho na tela)
  //   rx ry rz  inclinação; ry negativo vira a tela para o texto
  //   alerta    a borda acende em vermelho e pulsa devagar
  // Num passo do celular (celular: true) o notebook recua e apaga, e o celular vem à frente.
  const PLANOS_REC = {
    inicio: { w: 0.82, al: 0.85, dy: 0.04, dz: -0.5, rx: 0.24, ry: -0.44, rz: 0.025 },      // a chegada: de três quartos, a tampa abrindo
    assistente: { w: 0.95, al: 0.4, dy: -0.01, dz: 0.2, rx: 0.13, ry: -0.2, rz: 0 },        // o assistente: chega mais perto, virado para o texto
    agendamento: { w: 0.9, al: 0.9, dy: 0.06, dz: 0, rx: 0.28, ry: -0.05, rz: -0.015 },     // a agenda: visto de cima, quase de frente
    preconsulta: { w: 0.78, al: 0.15, dy: 0.08, dz: -1.2, rx: 0.18, ry: -0.32, rz: 0 },     // a pré-consulta: ele dá um passo atrás
    painel: { w: 1, al: 0.5, dy: -0.02, dz: 0.3, rx: 0.1, ry: -0.1, rz: 0 },                // o painel: o plano mais aberto, de frente
    alerta: { w: 0.94, al: 0.35, dy: 0, dz: 0.55, rx: 0.15, ry: -0.26, rz: 0.012, alerta: 1 }, // o alerta: aproxima e acende em vermelho
  };
  const PLANOS_REC_RESERVA = [PLANOS_REC.assistente, PLANOS_REC.agendamento];   // uma tela nova, ainda sem plano
  const PLANO_REC_VAZIO = { w: 0.9, al: 0.5, dy: 0, dz: 0, rx: 0.15, ry: -0.2, rz: 0, recua: 0, cel: 0, alerta: 0 };
  const PARADA_REC = 0.6;   // onde a rolagem para dentro da faixa de cada passo (app.js, PARADAS)
  const BORDA_NB = new THREE.Color("#8fd3ff"), BORDA_CEL = new THREE.Color("#ffd1a6"), BORDA_ALERTA = new THREE.Color("#ff5a4a");
  let planosRecDe = null, planosRecLista = [];
  const planosRec = (lista) => {
    if (planosRecDe !== lista) {
      planosRecDe = lista;
      planosRecLista = lista.map((it, k) => {
        const b = PLANOS_REC[it.tela] || PLANOS_REC_RESERVA[k % 2], c = it.celular ? 1 : 0;
        return { w: b.w, al: b.al, dy: b.dy || 0, dz: b.dz || 0, rx: b.rx, ry: b.ry, rz: b.rz || 0, recua: c, cel: c, alerta: b.alerta || 0 };
      });
    }
    return planosRecLista;
  };
  // no computador: onde termina a etiqueta do capítulo ("Recepção digital"), para o celular ampliado não subir por cima dela
  const rotuloRec = { q: -99, fim: 0.16 };
  const fimRotuloRec = () => {
    if (quadro - rotuloRec.q > 30) { const el = document.querySelector("#cap-recepcao .cap__rotulo"); if (el) rotuloRec.fim = el.getBoundingClientRect().bottom / innerHeight; rotuloRec.q = quadro; }
    return rotuloRec.fim;
  };
  // o que a tela mostra: a janela da câmera, medida dentro do pedaço desenhado
  const recJanela = (u, lado) => {
    const k = rec.corte[lado], cam = rec.cam[lado];
    if (!k || lado === "cel") { u.uJanA.value.set(0, 0, 1, 1); return; }
    const m = 1 / (cam.z * k.sc); u.uJanA.value.set((cam.x - k.cx) / k.sc, -(cam.y - k.cy) / k.sc, m, m);
  };

  // ---------- poses ----------
  // ---------- vista explodida: cada camada é uma placa com borda e etiqueta, presa à tela do aparelho ----------
  const placa = (cw, ch, w, h, cor, rotulo, nivel = 0) => {
    const c = canvas(cw, ch), x = c.getContext("2d"), t = texCanvas(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, opacity: 0 }));
    m.visible = false;
    const moldura = () => {
      x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
      x.strokeStyle = cor; x.lineWidth = 4; x.globalAlpha = 0.95; rr(x, 2, 2, cw - 4, ch - 4, 14); x.stroke();
      x.font = "700 " + Math.round(cw * 0.05) + "px Martian Mono, monospace"; const tw = x.measureText(rotulo).width;
      x.fillStyle = cor; const ly = 14 + nivel * cw * 0.1; rr(x, 14, ly, tw + 28, cw * 0.085, cw * 0.02); x.fill(); x.fillStyle = "#06090f"; x.textBaseline = "middle"; x.fillText(rotulo, 28, ly + cw * 0.0425); x.textBaseline = "alphabetic";
      x.restore();
    };
    return { c, x, t, m, moldura, cw, ch };
  };
  // reel: V1 vídeo · T1 título · TXT legenda · A1 som · FX chamada
  const RC = [["#5d7fb8", "V1 · VÍDEO"], ["#b8923a", "T1 · TÍTULO"], ["#93a0b7", "TXT · LEGENDA"], ["#4fb89a", "A1 · SOM"], ["#e2574c", "FX · CHAMADA"]];
  const camReel = RC.map(([cor, r], i) => placa(270, 585, TELA.w, TELA.h, cor, r, i));
  const telaZ = CEL.d / 2 + 0.0135;
  camReel.forEach((k, i) => { k.m.renderOrder = 30 + i; celular.add(k.m); });
  function desenharCamadaReel(i, p, el) {
    const k = camReel[i], x = k.x, w = 540, h = 1170;
    x.setTransform(0.5, 0, 0, 0.5, 0, 0); x.clearRect(0, 0, w, h); x.textAlign = "center"; x.lineJoin = "round";
    if (i === 0) { if (el) cobrir(x, el, 0, 0, w, h, [0.18, 0.76]); else { x.fillStyle = "#0b1426"; x.fillRect(0, 0, w, h); } }
    if (i === 1) GANCHO.forEach((l, j) => { x.font = `900 64px DM Sans, "Arial Narrow", sans-serif`; x.strokeStyle = "#000"; x.lineWidth = 12; x.strokeText(l, w / 2, 230 + j * 74); x.fillStyle = j === 2 ? "#ff4d6e" : "#fff"; x.fillText(l, w / 2, 230 + j * 74); });
    if (i === 2) { const n = Math.floor(p * 40) % LEG.length, fr = LEG.slice(Math.max(0, n - 2), n + 1).join(" "); x.font = "800 46px DM Sans, sans-serif"; const tw = x.measureText(fr).width; x.fillStyle = "rgba(0,0,0,.6)"; rr(x, w / 2 - tw / 2 - 22, h - 470, tw + 44, 72, 14); x.fill(); x.fillStyle = "#ffe14d"; x.fillText(fr, w / 2, h - 420); }
    if (i === 3) { for (let j = 0; j < 22; j++) { const hh = 14 + Math.abs(Math.sin(j * 1.7 + p * 50)) * 70; x.fillStyle = "#3ddc97"; x.fillRect(60 + j * 19, h / 2 - hh / 2, 10, hh); } x.fillStyle = "#fff"; x.font = "700 30px DM Sans, sans-serif"; x.fillText("♫ trilha + efeitos", w / 2, h / 2 + 110); }
    if (i === 4) { x.fillStyle = "#ff4d2e"; rr(x, 70, h - 330, w - 140, 90, 45); x.fill(); x.fillStyle = "#0a1220"; x.font = "800 36px DM Sans, sans-serif"; x.fillText("Comenta A ou B 👇", w / 2, h - 272); }
    x.textAlign = "left"; k.moldura(); k.t.needsUpdate = true;
  }
  // site: fundo e faixa · foto e texto · título · botões
  const SC = [["#b8923a", "DESIGN"], ["#5d7fb8", "CONTEÚDO"], ["#e8d9b0", "MENSAGEM"], ["#4fb89a", "AÇÃO"]];
  const camSite = SC.map(([cor, r], i) => placa(504, 315, NB_TELA.w, NB_TELA.h, cor, r, i * 0.75));
  const nbTelaPos = new THREE.Vector3(0, NB.tampa / 2 + 0.01, 0.0155);
  camSite.forEach((k, i) => { k.m.renderOrder = 30 + i; dobradica.add(k.m); });
  const siteDesenhado = [false, false, false, false];
  function desenharCamadaSite(i) {
    const k = camSite[i], x = k.x, m = medObra(false);
    x.setTransform(0.5, 0, 0, 0.5, 0, 0); x.clearRect(0, 0, m.w, m.h); x.globalAlpha = 1;
    if (i === 0) obraFundo(x, m, false);
    if (i === 1) obraConteudo(x, m, false);
    if (i === 2) obraTitulo(x, m, false);
    if (i === 3) obraBotao(x, m, false, 1, 1);
    x.textAlign = "left"; k.moldura(); k.t.needsUpdate = true;
  }
  // grade escura: a "tela em branco" do notebook enquanto as camadas estão no ar
  const gradeC = canvas(504, 315), gx = gradeC.getContext("2d"), gradeT = texCanvas(gradeC);
  gx.fillStyle = "#0b0f14"; gx.fillRect(0, 0, 504, 315); gx.strokeStyle = "rgba(95,184,255,.16)"; gx.lineWidth = 1;
  for (let i = 1; i < 12; i++) { gx.beginPath(); gx.moveTo((i * 504) / 12, 0); gx.lineTo((i * 504) / 12, 315); gx.stroke(); }
  for (let i = 1; i < 8; i++) { gx.beginPath(); gx.moveTo(0, (i * 315) / 8); gx.lineTo(504, (i * 315) / 8); gx.stroke(); }
  gradeT.needsUpdate = true;
  // posição de cada placa: entra voando de longe, fica no ar em leque e, no fim, encaixa na tela
  function voar(k, i, base, chega, funde, t, esc) {
    const on = chega > 0.001 && funde < 0.999;
    k.m.visible = on; if (!on) return;
    const e = glide(chega), f = glide(funde);
    const xe = (i - 1.5) * 0.07 * esc, ye = 0.015 * i * esc + Math.sin(t * 1.3 + i) * 0.006 * esc, ze = (0.1 + i * 0.15) * esc;
    const x0 = xe + 0.9 * esc, y0 = ye + 0.35 * esc, z0 = ze + 1.8 * esc;
    k.m.position.set(base.x + (x0 + (xe - x0) * e) * (1 - f), base.y + (y0 + (ye - y0) * e) * (1 - f), base.z + 0.002 + (z0 + (ze - z0) * e) * (1 - f) + i * 0.0006);
    k.m.rotation.set(0, (1 - e) * 0.7 * (1 - f), (1 - e) * -0.2);
    k.m.material.opacity = Math.min(1, e * 1.4) * (1 - f) * 0.96;
  }

  const tmpQ = new THREE.Quaternion();
  const alvo = { cel: { pos: new THREE.Vector3(), rot: new THREE.Euler(), s: 0 }, nb: { pos: new THREE.Vector3(), rot: new THREE.Euler(), s: 0, tampa: -0.2 } };
  const atual = { cel: { pos: new THREE.Vector3(0, -6, 0), q: new THREE.Quaternion(), s: 0.001 }, nb: { pos: new THREE.Vector3(0, -6, 0), q: new THREE.Quaternion(), s: 0.001, tampa: 1.55 } };
  let corac = [], ultimoCap = null, vooPos = -1;
  // ---------- s-maleta: a maleta de couro do fim de Sites (assets/js/maleta.js) ----------
  // o módulo só é baixado e montado quando a pessoa chega perto do capítulo; os shaders compilam em paralelo e o
  // mundo.js desenha a maleta uma vez num pixel (aquecer) antes de ela aparecer, para não travar a rolagem
  let maleta = null, maletaPedida = false;
  const pedirMaleta = () => {
    if (maletaPedida || !midia.maleta) return; maletaPedida = true;
    import("./maleta.js").then(({ criarMaleta }) => criarMaleta({ ...midia.maleta, leve, renderer })).then((nova) => {
      raiz.add(nova.grupo);
      return (renderer?.compileAsync ? renderer.compileAsync(nova.grupo, new THREE.Camera(), scene) : Promise.resolve()).catch(() => { }).then(() => { maleta = nova; aquecer?.(nova.grupo); });
    }).catch((e) => console.warn("maleta 3D não carregou:", e));   // a página segue sem ela
  };

  function aplicar(obj, a, at, dt, k) {
    if (at.s < 0.03) at.pos.copy(a.pos);
    at.pos.x = damp(at.pos.x, a.pos.x, k, dt); at.pos.y = damp(at.pos.y, a.pos.y, k, dt); at.pos.z = damp(at.pos.z, a.pos.z, k, dt);
    tmpQ.setFromEuler(a.rot); at.q.slerp(tmpQ, 1 - Math.exp(-k * dt)); at.s = damp(at.s, a.s, k, dt);
    obj.position.copy(at.pos); obj.quaternion.copy(at.q); obj.scale.setScalar(Math.max(0.001, at.s)); obj.visible = at.s > 0.02;
  }
  // a tela do celular é redesenhada a cada 2 quadros (3 no nível leve): o vídeo tem 30 q/s e a placa de vídeo integrada não aguenta subir a tela inteira a cada quadro
  let redesenha = true;
  const ig = (o) => { if (redesenha) desenharIG(o); porNaTela(celU, "A", igT, CEL_ASP, W / H); };
  const comPoster = (src, poster) => { const v = tocar(src); return pronto(v) ? v : imgEl(poster) || v; };

  // noite: quanto do escuro do capítulo da maleta o mundo.js está mostrando (0 a 1);
  // ptr: o ponteiro amortecido do mundo.js (x e y de −1 a 1)
  function atualizar(dt, t, cap, p, ativo, noite = 0, ptr = null) {
    const { W: VW, H: VH, retrato } = vista();
    raiz.visible = !!cap && ativo;
    if (!raiz.visible) { pararVideos(); return; }
    const k = reduce ? 30 : 7;
    // em pé: o celular ocupa até 50% da altura, logo abaixo da etiqueta (o texto fica no pé); deitado: 74% da altura
    const escCel = retrato ? Math.min(VH * 0.5 / CEL.h, VW * 0.66 / CEL.w) : Math.min(1.85, VH * 0.66 / CEL.h);
    const escNb = retrato ? Math.min(VW * 0.86 / NB.w, VH * 0.34 / NB.tampa) : Math.min(1.14, VW * 0.42 / NB.w);
    const topo = (s) => VH / 2 - 0.62 - CEL.h * s / 2;
    const px = retrato ? 0 : VW * 0.2, py = retrato ? topo(escCel) : 0;
    const cel = alvo.cel, nb = alvo.nb;
    cel.s = 0; nb.s = 0; nb.tampa = -0.2; celU.uMix.value = 0; nbU.uMix.value = 0; celU.uBordaK.value = 0; nbU.uBordaK.value = 0; nbU.uLuz.value = 1; nbU.uBorda.value.copy(BORDA_NB); celU.uBorda.value.copy(BORDA_CEL);
    celU.uJanA.value.set(0, 0, 1, 1); nbU.uJanA.value.set(0, 0, 1, 1);
    cacos.visible = false; cafe.visible = false; if (notas) notas.visible = false; if (maleta) maleta.grupo.visible = false;
    if (cap === "s-maleta" || cap === "s-cafe" || cap === "s-depoimento" || cap === "s-caso") pedirMaleta();
    if (cap !== "c-montagem") camReel.forEach((k) => (k.m.visible = false));
    if (cap !== "s-montagem") camSite.forEach((k) => (k.m.visible = false));
    quadro++; redesenha = reduce || cap !== ultimoCap || quadro % (leve ? 3 : 2) === 0;
    if (cap !== ultimoCap) {
      // a gravação da recepção não segue tocando escondida no capítulo seguinte
      if (ultimoCap === "s-recepcao") { tocando?.pause(); tocando = null; legenda("", legLado); }
      corac = []; ultimoCap = cap; vooPos = -1; rec.passo = -1; rec.cam = { nb: camRec(), cel: camRec() }; rec.corte = { nb: null, cel: null }; cacheVoo.forEach((v) => v.liberar());
    }

    if (cap === "c-problema") {
      const e = glide(faixa(p, 0, 0.12));
      // deitado, o celular sobe por baixo (o texto fica ao lado). Em pé o texto fica no pé da tela e o celular esperava
      // meio à mostra em cima dele: ali ele entra pela lateral, já na altura certa
      if (retrato) cel.pos.set(px + (1 - e) * (VW / 2 + CEL.w * escCel * 0.75), py, 0);
      else cel.pos.set(px, py - (1 - e) * 2.5, 0);
      cel.rot.set(0.06 - p * 0.08, -0.38 + p * 0.45, 0.02); cel.s = escCel;
      if (redesenha) desenharFeed(p * 4.4); porNaTela(celU, "A", igT, CEL_ASP, W / H);
    } else if (cap === "c-explode") {
      // 0–0,5: o celular antigo explode em cacos; 0,5–0,85: um novo chega girando com um reel bem feito
      const ex = faixa(p, 0.04, 0.6), volta = glide(faixa(p, 0.6, 0.9));
      if (volta <= 0) {
        desenharFeed(4.4); cacosU.uMap.value = igT; cacosU.uP.value = glide(ex);
        cacos.visible = ex > 0 && ex < 1; cacos.position.set(px, py, 0.06); cacos.rotation.set(0.04, 0.04, 0.02); cacos.scale.setScalar(escCel);
        cel.pos.set(px, py, 0); cel.rot.set(0.04, 0.04, 0.02); cel.s = escCel * (1 - glide(faixa(ex, 0, 0.3)));
        porNaTela(celU, "A", igT, CEL_ASP, W / H); celU.uLuz.value = 1 - clamp(ex * 4);
      } else {
        celU.uLuz.value = 1;
        cel.pos.set(px, py, -2.4 * (1 - volta)); cel.rot.set(0.05, -0.25 + (1 - volta) * Math.PI * 1.5, 0); cel.s = escCel * Math.max(0.05, volta);
        const v = tocar(midia.videoExplode);
        ig({ fonte: pronto(v) ? v : imgEl(midia.posterExplode), usuario: "dr.lucastosi", verificado: midia.verificadoCliente, legenda: "Canetas: como agem no seu corpo", corAvatar: "#b8923a" });
        celU.uBordaK.value = Math.sin(volta * Math.PI) * 1.2;
      }
    } else if (cap === "c-montagem") {
      celU.uLuz.value = 1;
      cel.pos.set(retrato ? 0 : VW * 0.27, retrato ? topo(escCel * 0.78) : 0.05, 0); cel.rot.set(0.04, -0.28 + p * 0.2, 0); cel.s = escCel * (retrato ? 0.78 : 0.86);
      const cam = [0, 1, 2, 3, 4].map((i) => suave(faixa(p, 0.12 + i * 0.14, 0.2 + i * 0.14)));
      const vm = tocar(midia.videoMontagem), fonteV = pronto(vm) ? vm : imgEl(midia.posterMontagem);
      const funde = reduce ? 1 : faixa(p, 0.8, 0.92);
      if (p > 0.92) ig({ fonte: vm, usuario: "felipen.med", verificado: midia.verificadoAutor, legenda: "FA × FV: só um ainda bombeia", corAvatar: "#3b82f6" });
      else { if (redesenha) desenharEdicao(p, cam.map((v) => v * funde), fonteV); porNaTela(celU, "A", igT, CEL_ASP, W / H); }
      if (!reduce) camReel.forEach((k, i) => {
        const chega = faixa(p, 0.08 + i * 0.14, 0.2 + i * 0.14);
        // só redesenha o que mudou: o vídeo (V1) a cada 2 quadros; legenda e som quando a rolagem anda; título e chamada uma vez
        const muda = i === 0 ? redesenha : (i === 2 || i === 3) ? redesenha && Math.abs(p - (k.pUlt ?? -1)) > 0.002 : !k.feito;
        if (chega > 0 && funde < 1 && muda) { desenharCamadaReel(i, p, fonteV); k.feito = true; k.pUlt = p; }
        voar(k, i, { x: 0, y: 0, z: telaZ }, chega, funde, t, 1);
      });
      celU.uBordaK.value = Math.sin(faixa(p, 0.86, 0.96) * Math.PI) * 1.4;
    } else if (cap === "c-sucesso") {
      // troca de lado e viraliza: contadores sobem e os corações sobem por dentro da tela
      const lado = glide(faixa(p, 0, 0.22)), x0 = VW * 0.27, x1 = -VW * 0.2;
      cel.pos.set(retrato ? 0 : x0 + (x1 - x0) * lado, retrato ? py : Math.sin(lado * Math.PI) * 0.25, Math.sin(lado * Math.PI) * 0.6);
      cel.rot.set(0.04, -0.28 + lado * (Math.PI * 2 + 0.56), Math.sin(lado * Math.PI) * 0.12); cel.s = escCel;
      const cresce = 1 - Math.pow(1 - faixa(p, 0.25, 0.92), 3);
      if (!reduce && p > 0.25 && corac.length < 14 && Math.random() < 0.3) corac.push({ x: W - 60 + (Math.random() - 0.5) * 40, y: H - 650, vy: 200 + Math.random() * 180, vx: (Math.random() - 0.5) * 100, s: 30 + Math.random() * 36, a: 1, cor: Math.random() < 0.8 ? "#ff3040" : "#ff7aa2" });
      corac.forEach((c) => { c.y -= c.vy * dt; c.x += c.vx * dt + Math.sin(c.y / 40) * 1.2; c.a -= dt * 0.5; });
      corac = corac.filter((c) => c.a > 0);
      ig({ fonte: comPoster(midia.videoSucesso, midia.posterSucesso), usuario: "felipen.med", verificado: midia.verificadoAutor, legenda: "Você prescreveria para ele?", curtidas: 64800 * cresce, comentarios: 547 * cresce, envios: 31900 * cresce, curtido: cresce > 0.05, seguindo: cresce > 0.5, coracoes: corac, corAvatar: "#b8923a" });
    } else if (cap === "c-dinheiro") {
      cel.pos.set(px, py, 0); cel.rot.set(0.05, -0.3 + p * 0.25, 0.02); cel.s = escCel;
      ig({ fonte: comPoster(midia.videoCliente, midia.posterCliente), usuario: "dr.lucastosi", legenda: "Mioma: vira câncer?", verificado: midia.verificadoCliente, corAvatar: "#b8923a", seguindo: true });
      // as cédulas saem da altura da legenda, abrem em leque (o ar freia) e caem devagar, balançando como papel
      if (!notas) criarNotas();
      const jorro = faixa(p, 0.15, 1);
      notas.visible = notasProntas && jorro > 0; notasU.uT.value = t;
      const ox0 = atual.cel.pos.x - 0.05 * escCel, oy0 = atual.cel.pos.y - 0.36 * escCel, oz0 = atual.cel.pos.z + 0.1;
      for (let i = 0; i < NN; i++) {
        const sd = semente[i], dur = 2.6 + sd[0] * 1.6, tau = (t + sd[1] * dur) % dur, ativa = sd[3] < 0.3 + jorro * 0.7;
        const ang = 0.12 + sd[2] * (Math.PI - 0.24), vel = (1.8 + sd[3] * 2.4) * escCel * 0.5, sai = (1 - Math.exp(-2.4 * tau)) / 2.4;
        const bal = Math.sin(tau * (2.2 + sd[0]) + sd[1] * 6);
        vv.set(ox0 + Math.cos(ang) * vel * sai * 1.25 + bal * 0.3 * escCel * (1 - Math.exp(-tau * 1.5)),
          oy0 + Math.sin(ang) * vel * sai - (tau * 0.2 + tau * tau * 0.035) * escCel,
          oz0 + (0.2 + sd[0] * 1.6) * sai * escCel * 0.7 + Math.cos(tau * 2 + sd[2] * 6) * 0.12);
        ee.set(0.35 + Math.sin(tau * 2.4 + sd[1] * 6) * 0.75, tau * (0.8 + sd[2] * 1.6) + sd[3] * 6, bal * 0.7); qq.setFromEuler(ee);
        const esc = escCel * 1.05 * clamp(tau / 0.18) * clamp((dur - tau) / 0.35) * (ativa ? 1 : 0);
        ss.set(Math.max(0.0001, esc * (aNota[i] ? 0.955 : 1)), Math.max(0.0001, esc), Math.max(0.0001, esc)); mtx.compose(vv, qq, ss); notas.setMatrixAt(i, mtx);
      }
      notas.instanceMatrix.needsUpdate = true;
    } else if (cap === "c-oportunidade") {
      cel.pos.set(retrato ? -VW * 0.2 : px + VW * 0.16, retrato ? topo(escCel * 0.6) - 0.2 : -0.25, 0.3); cel.rot.set(0.05, -0.5, 0.05); cel.s = escCel * 0.6;
      ig({ fonte: comPoster(midia.videoSucesso, midia.posterSucesso), usuario: "felipen.med", verificado: midia.verificadoAutor, legenda: "Você prescreveria para ele?", curtidas: 64800, comentarios: 547, envios: 31900, curtido: true, seguindo: true, corAvatar: "#b8923a" });
    } else if (cap === "s-problema") {
      const e = glide(faixa(p, 0, 0.12));
      nb.pos.set(px, py - 0.35 - (1 - e) * 2.5, 0); nb.rot.set(0.16, -0.26 + p * 0.16, 0); nb.s = escNb;
      if (redesenha) desenharSite(p, t); porNaTela(nbU, "A", siteT, NB_ASP, 1.6);
    } else if (cap === "s-montagem") {
      // o site do consultório sendo escrito; no fim vira a captura real (computador e celular)
      const kk = clamp(p * 1.08 - 0.02) * 5.2, ob = midia.obra || {};
      nb.pos.set(retrato ? 0 : VW * 0.2, py - 0.2, 0); nb.rot.set(0.12, -0.3 + p * 0.14, 0); nb.s = retrato ? escNb : escNb * 0.84;
      const fundeS = reduce ? 1 : faixa(kk, 4.45, 4.95);
      if (redesenha && fundeS > 0) desenharObra(kk, t, false);
      if (kk < 5) { porNaTela(nbU, "A", gradeT, NB_ASP, 1.6); porNaTela(nbU, "B", obraT, NB_ASP, 1.6); nbU.uMix.value = fundeS; }
      else { porNaTela(nbU, "A", obraT, NB_ASP, 1.6); porNaTela(nbU, "B", imagem(ob.desk), NB_ASP, 1.6); nbU.uMix.value = faixa(kk, 5, 5.2); }
      // ordem de chegada: mensagem (0–1), design (1–2), conteúdo (2–3), ação (4–5); a pilha vai do fundo (design) à frente (ação)
      if (!reduce) [[1, 1], [2, 2], [0, 0], [4, 3]].forEach(([ini, i]) => {
        const k = camSite[i], chega = faixa(kk, ini + 0.15, ini + 0.85);
        if (chega > 0 && fundeS < 1 && !siteDesenhado[i]) { desenharCamadaSite(i); siteDesenhado[i] = i !== 1 || pronto(imgEl(ob.faixa)); }
        voar(k, i, nbTelaPos, chega, fundeS, t, 1.9);
      });
      if (kk > 3.5) { pegarVoo(midia.voo); pegarVoo(midia.vooCel); } // o voo do caso em destaque (próximo capítulo) já começa a baixar
      const celV = glide(faixa(kk, 3, 3.6));
      if (celV > 0) {
        if (redesenha) desenharObra(kk, t, true);
        const sai = 1 - celV;
        cel.pos.set((retrato ? 0.55 : VW * 0.2 + 1.2) + sai * (retrato ? 1.2 : 1.6), (retrato ? py - 0.05 : -0.42) - sai * 0.6, retrato ? 0.9 : 1.55);
        cel.rot.set(0.05, -0.4 - sai * 0.9, 0.03 - sai * 0.2); cel.s = escCel * (retrato ? 0.46 : 0.5) * Math.max(0.05, celV);
        porNaTela(celU, "A", obraCelT, CEL_ASP, 540 / 1170); porNaTela(celU, "B", imagem(ob.cel), CEL_ASP, 9 / 19.5); celU.uMix.value = faixa(kk, 5, 5.2);
      }
    } else if (cap === "s-recepcao") {
      // A cena segue a rolagem, como um filme que a pessoa avança (12/12/2026). Cada passo tem o seu plano (PLANOS_REC) e,
      // entre a parada de um passo e a do seguinte, o aparelho vai de um plano ao outro no ritmo do deslize. Antes o
      // notebook atravessava a tela a cada passo por um relógio de 0,85 s e o texto esperava a travessia: uma troca de passo
      // no meio dela fazia o notebook voltar para o lado de onde vinha e o texto daquele passo nem aparecia ("tem hora que
      // ele vai e volta e pula o texto"). Agora ele fica à direita, o texto fica sempre à esquerda e nada depende de relógio:
      // rolar para trás desfaz o mesmo caminho. A variação vem dos planos, da tampa que abre na chegada, do celular que passa
      // à frente na pré-consulta e da borda que acende em vermelho no alerta.
      const lista = midia.recepcao || [], n = lista.length || 1, u = clamp(p) * n, i = Math.min(n - 1, Math.floor(u)), item = lista[i] || {};
      if (i !== rec.passo) { rec.passo = i; rec.inicio = t; rec.parado = { nb: -1, cel: -1 }; rec.cam = { nb: camRec(), cel: camRec() }; rec.corte = { nb: null, cel: null }; }
      // j: o plano de onde ele vem; kf: quanto do caminho até o plano seguinte já foi feito (0 numa parada)
      const a = clamp(u - PARADA_REC, 0, Math.max(0, n - 1)), j = Math.min(Math.max(0, n - 2), Math.floor(a)), kf = n > 1 ? glide(clamp(a - j)) : 0;
      const arco = reduce ? 0 : Math.sin(kf * Math.PI), pl = planosRec(lista), A = pl[j] || PLANO_REC_VAZIO, B = pl[Math.min(n - 1, j + 1)] || A;
      const mix = (c) => A[c] + (B[c] - A[c]) * kf;
      // a tela pisca na divisa entre dois passos, onde o conteúdo troca, e a borda acende
      const db = n > 1 ? Math.abs(u - clamp(Math.round(u), 1, n - 1)) : 1, pisca = reduce ? 0 : 1 - suave(clamp(db / 0.2)), luz = 1 - 0.8 * pisca;
      const noCel = retrato || !!item.celular, lado = noCel ? "cel" : "nb", tela = item[lado], cam = rec.cam[lado];
      let fonte = null;
      if (tela?.v) { const v = video(tela.v); if (tocando !== v) { v.currentTime = 0; tocar(tela.v); } fonte = v; }
      else if (tocando) { tocando.pause(); tocando = null; }
      if (tela) {
        // a câmera dentro da tela: no vídeo segue o rastro gravado; na imagem parada aproxima devagar do ponto marcado
        let mira = null;
        if (tela.foco && pronto(fonte)) mira = focoEm(tela.foco, fonte.currentTime);
        else if (tela.kb) { const q = suave(clamp((t - rec.inicio - 0.4) / 5)); mira = [0.5 + (tela.kb[0] - 0.5) * q, 0.5 + (tela.kb[1] - 0.5) * q, 1 + (tela.kb[2] - 1) * q]; }
        if (mira && !reduce) { cam.x = damp(cam.x, mira[0], 5, dt); cam.y = damp(cam.y, mira[1], 5, dt); cam.z = damp(cam.z, mira[2], 4, dt); }
        const meia = 0.5 / cam.z; cam.x = clamp(cam.x, meia, 1 - meia); cam.y = clamp(cam.y, meia, 1 - meia);
        if (tela.v) { if (redesenha || rec.parado[lado] < 0) recDesenhar(lado, tela, fonte) && (rec.parado[lado] = i); }
        else if (rec.parado[lado] !== i && recDesenhar(lado, tela, null)) rec.parado[lado] = i;
        if (item.celular) rec.celPre = i;
      }
      let leg = "";
      if (tela?.legenda) leg = tela.legenda;
      else if (tela?.foco?.marcos && pronto(fonte)) { const ms = fonte.currentTime * 1000; for (const [tm, tx] of tela.foco.marcos) if (tm <= ms + 150) leg = tx; }
      // a legenda sai na troca de passo; com o celular na frente, ela vai para baixo do texto
      legenda(pisca > 0.3 ? "" : leg, item.celular && !retrato ? -1 : 1, !!item.celular && !retrato);
      // o próximo passo já vai baixando (o pôster e o começo do vídeo), e no fim do capítulo o voo do caso em destaque
      const prox = lista[i + 1], pt = prox && (retrato || prox.celular ? prox.cel : prox.nb);
      if (pt) { imgEl(pt.poster || pt.img); if (pt.v) video(pt.v); }
      if (p > 0.75) { pegarVoo(midia.voo); pegarVoo(midia.vooCel); }
      const e = glide(faixa(p, 0, 0.08)), perto = clamp((cam.z - 1) / (Z_MAX - 1)); // perto: 0 na tela inteira, 1 no zoom máximo
      // vida: o aparelho respira de leve e vira um pouco para o mouse
      const vivo = reduce ? 0 : 1, mx = (ptr?.x || 0) * vivo, my = (ptr?.y || 0) * vivo;
      const flut = Math.sin(t * 0.8) * 0.012 * vivo, balanco = Math.sin(t * 0.5) * 0.014 * vivo, aw = mix("alerta");
      if (!retrato) {
        // o notebook ocupa a faixa livre à direita do texto sem passar das bordas (antes a borda direita cortava a tela dele).
        // A largura dele na tela vem do plano (w); a profundidade (dz) muda só a perspectiva
        const CZ = 7.5, pn = lado === "nb" ? perto : 0, ry = mix("ry") * (1 - pn * 0.4) + arco * 0.07;
        const z = 0.55 + mix("dz") + pn * 0.15 - arco * 0.3, f = CZ / (CZ - z);
        const xL = -VW / 2 + VW * Math.min(0.5, fimTextoRec() + 0.02), xR = VW / 2 - VW * 0.025, livre = xR - xL;
        const larg = NB.w * Math.cos(ry) * f; // quanto o notebook ocupa na tela por unidade de escala
        const s = Math.min(livre * mix("w") / larg, VH * 0.6 / (NB.tampa * f)) * (1 - 0.05 * arco), W = larg * s;
        const abre = reduce ? 1 : glide(faixa(p, 0.005, 0.1));
        nb.pos.set((xL + mix("al") * (livre - W) + W / 2) / f, VH * 0.025 / f - 0.98 * s + mix("dy") * NB.tampa * s + flut - (1 - e) * 3, z);
        nb.rot.set(mix("rx") - pn * 0.03 + my * 0.035, ry + balanco + mx * 0.06, mix("rz")); nb.s = s; nb.tampa = -0.2 + 1.25 * (1 - abre);
        porNaTela(nbU, "A", recNbT, NB_ASP, 1.6); recJanela(nbU, "nb");
        nbU.uLuz.value = (1 - mix("recua") * 0.55) * luz;
        nbU.uBorda.value.copy(BORDA_NB).lerp(BORDA_ALERTA, aw);
        nbU.uBordaK.value = Math.max(pisca * 1.1, aw * (reduce ? 0.8 : 0.55 + 0.4 * Math.sin(t * 2.6)));
        // a pré-consulta é preenchida no celular: ele vem à frente pela direita e o notebook recua e apaga atrás dele
        const cw = mix("cel");
        if (cw > 0.001) {
          // chegando (ou voltando) à pré-consulta, a tela dele já mostra o primeiro quadro dela
          if (!item.celular) { const jc = lista[j]?.celular ? j : Math.min(n - 1, j + 1); if (rec.celPre !== jc && lista[jc]?.cel && recDesenhar("cel", lista[jc].cel, null)) rec.celPre = jc; }
          const cc = rec.cam.cel, pc = item.celular ? perto : 0, sB = escCel * 0.86, fc = CZ / (CZ - 1.3);
          // em z 1,3 a tela tem VH·(7,5 − 1,3)/7,5 de altura; o topo dele não passa da etiqueta do capítulo e no máximo
          // um quarto dele sai pela borda de baixo. Com zoom, ele sobe ou desce para deixar o ponto do roteiro no meio
          const VHc = VH / fc, yRot = (0.5 - fimRotuloRec()) * VHc - 0.06;
          const sc = Math.min(sB * (reduce || !item.celular ? 1 : Math.min(cc.z, 1.3)), (yRot + VHc / 2) / (0.75 * CEL.h));
          const kz = clamp((sc / sB - 1) / 0.5), yc = -0.12 + (-0.08 - (0.5 - cc.y) * TELA.h * sc + 0.12) * kz, sai = 1 - cw;
          cel.pos.set((xL + livre * 0.6) / fc + sai * 1.6, Math.min(yc, yRot - CEL.h * sc / 2) - sai * 0.9 + flut, 1.3);
          cel.rot.set(0.04 * (1 - pc) + my * 0.03, -0.3 * (1 - pc * 0.6) - sai * 0.8 + mx * 0.05, (0.03 - sai * 0.15) * (1 - pc)); cel.s = sc * Math.max(0.05, cw);
          porNaTela(celU, "A", recCelT, CEL_ASP, 540 / 1168); recJanela(celU, "cel");
          celU.uLuz.value = luz; celU.uBordaK.value = pisca * 1.1;
        }
      } else {
        // em pé: só o celular, no alto. Na troca de passo ele vira de leve de um lado para o outro, no ritmo da rolagem.
        // Ele aproxima inteiro (zoom = escala do aparelho) e sobe ou desce para deixar o ponto do roteiro (cam.y) no meio
        // da faixa livre, de baixo da etiqueta até o texto do passo; o que passar dela fica atrás do papel
        const lA = j % 2 ? -1 : 1, lB = (j + 1) % 2 ? -1 : 1, ladoAgora = lA + (lB - lA) * kf;
        const sB = escCel * 0.88; // um pouco menor: o último passo tem botão e nota
        const s = sB * (reduce ? 1 : Math.min(cam.z, VW * 0.92 / (CEL.w * sB))), yTopo = VH / 2 - 0.62;
        const yTexto = Math.min(yTopo - CEL.h * sB * 0.9, VH / 2 - VH * topoTextoRec(i) + 0.08);
        const kz = clamp((s / sB - 1) / 0.5), yBase = topo(sB);
        let Y = yBase + ((yTopo + yTexto) / 2 - (0.5 - cam.y) * TELA.h * s - yBase) * kz;
        Y = clamp(Y, Math.min(yTopo, yTexto + CEL.h * s) - CEL.h * s / 2, Math.max(yTopo - CEL.h * s / 2, yTexto + CEL.h * s / 2));
        cel.pos.set(px, Y - (1 - e) * 2.5 - arco * 0.12 + flut, -arco * 0.7);
        cel.rot.set(0.05 * (1 - perto), ladoAgora * 0.2 * (1 - perto * 0.7) + balanco, 0.02 * ladoAgora * (1 - perto)); cel.s = s;
        porNaTela(celU, "A", recCelT, CEL_ASP, 540 / 1168); recJanela(celU, "cel");
        celU.uLuz.value = luz;
        celU.uBorda.value.copy(BORDA_CEL).lerp(BORDA_ALERTA, aw);
        celU.uBordaK.value = Math.max(pisca * 1.1, aw * (reduce ? 0.8 : 0.55 + 0.4 * Math.sin(t * 2.6)));
      }
    } else if (cap === "s-cafe") {
      // menos que um cafezinho: a colher mexe, o redemoinho gira e o vapor sobe
      cafe.visible = true; texturasCafe();
      const mexe = 0.3 + 0.7 * suave(faixa(p, 0.1, 0.6));
      cafeU.uT.value = t * 0.45; cafeU.uMexe.value = reduce ? 0.4 : mexe * 0.7;
      const ang = reduce ? 0.8 : t * (0.45 + mexe * 0.6);
      colher.position.set(Math.cos(ang) * 0.24, 0.58, Math.sin(ang) * 0.24); colher.rotation.set(Math.sin(ang) * 0.58, 0, -Math.cos(ang) * 0.58);
      for (let i = 0; i < NV; i++) {
        const sd = vaporSem[i], vida = (t * (0.12 + sd * 0.1) + sd) % 1;
        vaporPos[i * 3] = Math.sin(sd * 40 + t * 0.8) * 0.18 * (0.4 + vida); vaporPos[i * 3 + 1] = 0.7 + vida * 1.4; vaporPos[i * 3 + 2] = Math.cos(sd * 31 + t * 0.6) * 0.18 * (0.4 + vida);
      }
      vaporGeo.attributes.position.needsUpdate = true; vapor.material.opacity = 0.26 * (1 - 0.3 * Math.sin(t));
      const e = glide(faixa(p, 0, 0.12)), esc = retrato ? Math.min(1.25, VW * 0.46) : 1.5;
      cafe.position.set(retrato ? 0 : VW * 0.22, (retrato ? VH * 0.11 - esc * 0.3 : -0.68) - (1 - e) * 2, 0);
      cafe.rotation.set(0.42, -0.5 + p * 0.6, 0); cafe.scale.setScalar(esc * Math.max(0.05, e));
    } else if (cap === "s-caso") {
      // o notebook chega fechado, gira e abre; na tela, a landing de verdade voa pelos capítulos no ritmo da rolagem.
      // No meio, o celular sobe pela frente (nunca por dentro do notebook) com a versão em pé, no mesmo ponto do voo.
      const chega = glide(faixa(p, 0, 0.12)), abre = glide(faixa(p, 0.05, 0.19)), celEntra = glide(faixa(p, 0.4, 0.54)), gira = suave(faixa(p, 0.06, 1));
      // no último passo a landing para na cena final (a compra); a curva dá mais rolagem aos trechos em que a página muda mais (tools/voo.mjs)
      const voo = curva(faixa(p, 0.13, 0.86), midia.vooRitmo), fora = 1 - chega;
      nb.pos.set(px - celEntra * (retrato ? 0 : 0.5) + fora * 1.4, py + (retrato ? -0.6 + celEntra * 0.25 : -0.45) - fora * 0.9, -1.6 * fora - celEntra * 0.55);
      nb.rot.set(0.2 - abre * 0.06, -0.8 + gira * 0.9, fora * 0.1); nb.s = escNb * (retrato ? 1 : 0.94 + 0.1 * (1 - celEntra));
      nb.tampa = 1.55 - 1.75 * abre; nbU.uLuz.value = faixa(p, 0.1, 0.19); nbU.uBordaK.value = Math.sin(faixa(p, 0.12, 0.26) * Math.PI) * 1.3;
      // as duas telas andam juntas pelo mesmo ponto, que persegue a rolagem com um leve atraso para não andar aos trancos
      vooPos = vooPos < 0 || reduce ? voo : damp(vooPos, voo, 8, dt);
      if (!pegarVoo(midia.voo)?.mostrar(nbU, vooPos, NB_ASP, 16 / 9, dt)) { // enquanto os primeiros quadros não chegam: as cenas paradas, em sequência
        const cenas = midia.cenas || [], n = cenas.length || 1, pos = vooPos * (n - 1), i = Math.floor(pos);
        porNaTela(nbU, "A", imagem(cenas[i]), NB_ASP, 16 / 9); porNaTela(nbU, "B", imagem(cenas[Math.min(n - 1, i + 1)]), NB_ASP, 16 / 9); nbU.uMix.value = suave(pos - i);
      }
      // já decodifica um pouco antes de o celular aparecer, para ele entrar com o quadro certo
      const celPronto = p > 0.34 && pegarVoo(midia.vooCel)?.mostrar(celU, vooPos, CEL_ASP, 540 / 1168, dt);
      if (celEntra > 0) {
        const sai = 1 - celEntra;
        cel.pos.set((retrato ? 0.5 : px + VW * 0.1) + sai * (retrato ? 1.1 : 1.5), (retrato ? py - 0.1 : -0.4) - sai * 0.9, retrato ? 0.95 : 1.5);
        cel.rot.set(0.05, -0.36 - sai * 0.8, 0.04 - sai * 0.15); cel.s = escCel * (retrato ? 0.5 : 0.56) * Math.max(0.05, celEntra);
        if (!celPronto) { const tall = midia.cenasTall || [], n = tall.length || 1; porNaTela(celU, "A", imagem(tall[Math.min(n - 1, Math.round(vooPos * (n - 1)))]), CEL_ASP, 9 / 16); }
        celU.uBordaK.value = Math.sin(celEntra * Math.PI) * 1.1;
      }
    } else if (cap === "s-oportunidade") {
      if (p > 0.3) texturasCafe();
      const vira = faixa(p, 0.58, 0.72), giro = Math.sin(vira * Math.PI);
      cel.pos.set(px, py - giro * (retrato ? 0.12 : -0.06), giro * (retrato ? 0.2 : 0.45)); cel.rot.set(0.05 - giro * 0.05, -0.3 + p * 0.22 + suave(vira) * Math.PI * 2, 0.02 - giro * 0.04); cel.s = escCel * 1.02;
      if (vira < 0.5) ig({ fonte: comPoster(midia.videoCliente, midia.posterCliente), usuario: "dr.lucastosi", legenda: "Mioma: vira câncer?", verificado: midia.verificadoCliente, corAvatar: "#b8923a", seguindo: p > 0.5 });
      else { if (redesenha) desenharChat(faixa(p, 0.66, 0.98), t); porNaTela(celU, "A", chatT, CEL_ASP, 540 / 1170); }
      celU.uBordaK.value = giro * 1.3;
    }
    // a maleta se posiciona e anima sozinha, pelo tempo: aqui só chega o progresso do capítulo (negativo enquanto ele sobe)
    if (cap === "s-maleta") maleta?.atualizar(dt, t, p, { VW, VH, retrato, reduce, noite });
    if (cap !== "c-explode" && cap !== "s-recepcao") celU.uLuz.value = 1;

    atual.nb.tampa = damp(atual.nb.tampa, nb.s > 0 ? nb.tampa : 1.55, k * 0.7, dt);
    dobradica.rotation.x = atual.nb.tampa;
    aplicar(celular, cel, atual.cel, dt, cap === "c-explode" ? k * 1.6 : k);
    aplicar(notebook, nb, atual.nb, dt, k);
  }

  // luzMaleta: a luz que sai da maleta agora e onde fica a boca dela (para o mundo.js pintar o fundo); null se ela não está em cena
  return { atualizar, pararVideos, raiz, luzMaleta: () => (maleta && maleta.grupo.visible ? maleta.clima : null) };
}
