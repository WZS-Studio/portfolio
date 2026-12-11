// Medição das ações principais. Configure os IDs em conteudo/site.mjs (medicao) e gere as
// páginas de novo. Sem ID configurado, os eventos só vão para window.dataLayer (pronto para GTM).
// Eventos: escolha_especialidade, abrir_projeto, reproduzir_video, clique_whatsapp.
// Do atendimento automático: abrir_assistente, assistente_tema (interesse = id do tema), assistente_sem_resposta,
// assistente_pedido_inicio e assistente_pedido (interesse = a opção escolhida). O que a pessoa digita nunca é medido.
// Nunca envie dados pessoais: só nomes de especialidade, projeto, vídeo e posição do botão.
//
// Pixel da Meta (medicao.metaPixel): liga quando a pessoa entra, e o aviso de cookies deixa recusar (LGPD,
// legítimo interesse com opção de recusa; decisão de 11/12/2026 para a campanha medir o toque no WhatsApp).
// A escolha fica só no navegador (localStorage "wzs-cookies" = "sim" ou "nao"): "nao" revoga na visita atual e
// deixa o Pixel desligado nas próximas; o botão "Cookies" do rodapé reabre o aviso. Vão para a Meta só PageView, Lead + Contact (toque no WhatsApp, com a jornada: o Lead é o
// resultado das campanhas de cadastro no site) e ViewContent (projeto ou vídeo aberto); a especialidade e o que
// vem do assistente ficam de fora.

const PERMITIDOS = new Set(["especialidade", "origem", "projeto", "video", "conta", "jornada", "interesse", "posicao", "destino"]);
const CHAVE_COOKIES = "wzs-cookies";
const PARA_META = {   // cada ação do site vira um ou mais eventos da Meta
  clique_whatsapp: (d) => [["Lead", { content_category: d.jornada || "" }], ["Contact", { content_category: d.jornada || "" }]],
  abrir_projeto: (d) => [["ViewContent", { content_type: "projeto", content_name: d.projeto || "" }]],
  reproduzir_video: (d) => [["ViewContent", { content_type: "video", content_name: d.video || "" }]],
};

function carregar(src, attrs = {}) {
  const s = document.createElement("script");
  s.async = true; s.src = src;
  Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
  document.head.appendChild(s);
}

const lerEscolha = () => { try { return localStorage.getItem(CHAVE_COOKIES); } catch { return null; } };
const gravarEscolha = (v) => { try { localStorage.setItem(CHAVE_COOKIES, v); } catch { /* navegador sem armazenamento: pergunta de novo na próxima visita */ } };

// o mesmo código-base da Meta (fbevents.js), escrito aqui para não precisar de script inline na página
let pixelLigado = false;
function ligarPixel(id) {
  if (pixelLigado) { window.fbq?.("consent", "grant"); return; }
  pixelLigado = true;
  if (!window.fbq) {
    const f = (window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); });
    if (!window._fbq) window._fbq = f;
    f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
    carregar("https://connect.facebook.net/en_US/fbevents.js");
  }
  window.fbq("consent", "grant");
  window.fbq("set", "autoConfig", false, id);   // sem cliques automáticos nem leitura da página: só os eventos de PARA_META
  window.fbq("init", id);
  window.fbq("track", "PageView");
}

function fecharAviso() { document.getElementById("cookies")?.remove(); }

function abrirAviso() {
  if (document.getElementById("cookies")) return;
  const caixa = document.createElement("div");
  caixa.className = "cookies"; caixa.id = "cookies";
  caixa.setAttribute("role", "region"); caixa.setAttribute("aria-label", "Aviso de cookies");
  caixa.innerHTML = `<p>Usamos o Pixel da Meta para medir nossos anúncios e mostrá-los a quem já visitou o site. Se não quiser, toque em Recusar. <a href="/privacidade.html#cookies">Política de privacidade</a></p><div class="cookies__acoes"><button type="button" class="btn btn--linha btn--sm" data-cookies="nao">Recusar</button><button type="button" class="btn btn--sm" data-cookies="sim">Ok</button></div>`;
  document.body.appendChild(caixa);
}

function escolher(valor) {
  const id = window.WZS_MEDICAO?.metaPixel;
  gravarEscolha(valor);
  fecharAviso();
  if (valor === "sim" && id) ligarPixel(id);
  if (valor === "nao" && pixelLigado) window.fbq?.("consent", "revoke");   // recusou com o Pixel já ligado: para de enviar
}

export function iniciarMedicao() {
  const cfg = window.WZS_MEDICAO || {};
  window.dataLayer = window.dataLayer || [];
  // Toque no WhatsApp (todo link com data-zap, inclusive os que o assistente cria depois) é medido aqui, antes de tudo:
  // o Lead da campanha não pode depender do resto do app.js (3D, rolagem, cursor) iniciar sem erro no celular.
  // Captura: roda antes de qualquer outro clique. auxclick: botão do meio do mouse (abrir em outra aba).
  const zap = (e) => {
    if (e.type === "auxclick" && e.button !== 1) return;
    const a = e.target?.closest?.("[data-zap]");
    if (!a) return;
    const [jornada, interesse, posicao] = a.dataset.zap.split("|");
    medir("clique_whatsapp", { jornada, interesse, posicao });
  };
  document.addEventListener("click", zap, true);
  document.addEventListener("auxclick", zap, true);
  if (cfg.gtm) {
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    carregar(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(cfg.gtm)}`);
  }
  if (cfg.ga4) {
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", cfg.ga4, { anonymize_ip: true });
    carregar(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.ga4)}`);
  }
  if (cfg.plausible) {
    window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };
    carregar("https://plausible.io/js/script.tagged-events.js", { "data-domain": cfg.plausible, defer: "" });
  }
  if (cfg.metaPixel) {
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cookies]");
      if (!b) return;
      if (b.dataset.cookies === "abrir") abrirAviso(); else escolher(b.dataset.cookies);
    });
    const escolha = lerEscolha();
    if (escolha !== "nao") ligarPixel(cfg.metaPixel);   // liga ao entrar; quem já recusou fica sem Pixel
    if (!escolha) abrirAviso();
  }
}

export function medir(evento, dados = {}) {
  const limpo = {};
  for (const [k, v] of Object.entries(dados)) {
    if (PERMITIDOS.has(k) && (typeof v === "string" || typeof v === "number")) limpo[k] = String(v).slice(0, 80);
  }
  try {
    window.dataLayer?.push({ event: evento, ...limpo });
    if (typeof window.gtag === "function" && window.WZS_MEDICAO?.ga4) window.gtag("event", evento, limpo);
    if (typeof window.plausible === "function" && window.WZS_MEDICAO?.plausible) window.plausible(evento, { props: limpo });
    if (pixelLigado && PARA_META[evento]) for (const [nome, params] of PARA_META[evento](limpo)) window.fbq?.("track", nome, params);
  } catch { /* medição nunca pode quebrar a página */ }
  if (/[?&]debug-medicao\b/.test(location.search)) console.info("[medição]", evento, limpo, pixelLigado && PARA_META[evento] ? "→ Meta" : "");
}

// páginas novas (navegação sem recarregar) contam como visualização
export function medirPagina() {
  const cfg = window.WZS_MEDICAO || {};
  window.dataLayer?.push({ event: "page_view", page_path: location.pathname, page_title: document.title });
  if (typeof window.gtag === "function" && cfg.ga4) window.gtag("event", "page_view", { page_path: location.pathname, page_title: document.title });
  if (typeof window.plausible === "function" && cfg.plausible) window.plausible("pageview");
  if (pixelLigado) window.fbq?.("track", "PageView");
}
