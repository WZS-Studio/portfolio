// Atendimento automático da WZS Studio: o painel da conversa.
// O roteiro vem de conteudo/site.mjs (atendente); o gerador grava em atendente-dados.js.
// Este módulo, o roteiro e o CSS só são pedidos quando alguém abre o assistente (veja app.js).
//
// Não chama servidor nenhum e não guarda nada: a conversa fica nesta página e só sai pelo link do WhatsApp,
// quando a pessoa toca nele. Nada do que ela digita vai para a medição (só o id do tema e a opção escolhida).
import D from "./atendente-dados.js";

const SVG = "http://www.w3.org/2000/svg";
const reduz = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const folha = () => matchMedia("(max-width: 760px)").matches;        // no celular o painel é uma folha que sobe de baixo
const pagina = () => document.body.dataset.pagina || "portal";

// a mesma limpeza que o gerador aplica às palavras do roteiro: sem acento, minúsculas, só letras e números
export const normalizar = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// soma o tamanho das palavras do tema que aparecem na pergunta (frase vale mais que palavra solta).
// "agend*" casa com o começo de uma palavra; as outras, só com a palavra ou a frase inteira
export function pontos(norm, palavras) {
  const alvo = ` ${norm} `;
  let s = 0;
  for (const p of palavras) {
    if (p.endsWith("*")) { const r = p.slice(0, -1); if (alvo.includes(" " + r)) s += r.length; }
    else if (alvo.includes(` ${p} `)) s += p.length;
  }
  return s;
}

// os temas em ordem de acerto (os de "frente", como preço, passam na frente dos outros); o pedido de orçamento concorre como um tema
const TEMAS = [...D.temas, { id: "orcamento", palavras: D.orcamento.palavras, peso: D.orcamento.peso }];
export function classificar(norm) {
  return TEMAS.map((t) => { const bruto = pontos(norm, t.palavras); return { t, bruto, s: bruto * (t.peso || 1) }; })
    .filter((x) => x.bruto >= 2).sort((a, b) => (b.t.frente ? 1 : 0) - (a.t.frente ? 1 : 0) || b.s - a.s);
}
export const ehAlerta = (norm) => pontos(norm, D.alerta.palavras) > 0 && pontos(norm, D.alerta.exceto) === 0;

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...filhos.filter(Boolean));
  return n;
}
function ico(id, cls = "ico", viewBox) {
  const s = document.createElementNS(SVG, "svg"), u = document.createElementNS(SVG, "use");
  if (cls) s.setAttribute("class", cls);
  if (viewBox) s.setAttribute("viewBox", viewBox);
  s.setAttribute("aria-hidden", "true"); u.setAttribute("href", "#" + id); s.appendChild(u);
  return s;
}
// *texto* vira destaque (o texto do roteiro é nosso; o que a pessoa escreve entra sempre como texto puro)
function rico(s) {
  const f = document.createDocumentFragment();
  String(s).split(/\*(.+?)\*/g).forEach((parte, i) => f.append(i % 2 ? el("strong", { text: parte }) : parte));
  return f;
}

export function criarAtendente({ botao, medir = () => {}, aoAbrir, aoFechar } = {}) {
  const O = D.orcamento, TEMA = new Map(D.temas.map((t) => [t.id, t]));
  let aberto = false, saudou = false, fila = Promise.resolve(), ancora = null;
  let pedido = null;        // pedido de orçamento em andamento: { i: passo, r: respostas, interesse }
  let ultimo = null;        // o último pedido resumido (para acrescentar um detalhe)
  let espera = null;        // "detalhe": o próximo texto é o detalhe do pedido
  let oferta = false;       // a última resposta ofereceu montar o pedido: "sim" começa

  // ---------- o painel ----------
  const log = el("div", { class: "atd__log", role: "log", "aria-live": "polite", "aria-label": "Conversa", tabindex: "0" });
  const campo = el("input", { class: "atd__campo", id: "atd-campo", type: "text", autocomplete: "off", enterkeyhint: "send", maxlength: "300", placeholder: D.campo, "aria-label": D.campo });
  const form = el("form", { class: "atd__form", novalidate: true }, campo, el("button", { class: "atd__enviar", type: "submit", "aria-label": "Enviar" }, ico("i-dir")));
  const btFechar = el("button", { class: "atd__fechar", type: "button", "aria-label": "Fechar o atendimento" }, ico("i-x"));
  const painel = el("section", { class: "atd", id: "atd", role: "dialog", "aria-modal": "false", "aria-labelledby": "atd-titulo", tabindex: "-1", "data-lenis-prevent": true },
    el("header", { class: "atd__topo" },
      el("span", { class: "atd__marca", "aria-hidden": "true" }, ico("wzs-mark", "", "0 0 424 422")),
      el("div", { class: "atd__quem" }, el("h2", { id: "atd-titulo", text: D.nome }), el("p", { text: D.subtitulo })),
      btFechar),
    log, form, el("p", { class: "atd__aviso", text: D.aviso }));
  if (botao) botao.after(painel); else document.body.appendChild(painel);

  // ---------- falas ----------
  const limparChips = () => log.querySelectorAll(".atd__chips").forEach((c) => c.remove());
  // a conversa rola até a última fala da pessoa ficar no alto: a resposta é lida do começo
  const rolar = () => log.scrollTo({ top: Math.max(0, (ancora || log.lastElementChild).offsetTop - 12), behavior: reduz() ? "auto" : "smooth" });
  const naFila = (f) => (fila = fila.then(f).catch(() => {}));

  function eu(texto) {
    limparChips();
    naFila(() => { ancora = el("div", { class: "atd__msg atd__msg--eu" }, el("p", { text: texto })); log.appendChild(ancora); rolar(); });
  }

  function chip(c) {
    const b = el("button", { class: "atd__chip", type: "button", text: c.rotulo });
    b.addEventListener("click", () => { eu(c.rotulo); c.acao(); });
    return b;
  }

  const linkZap = ({ rotulo, mensagem, interesse = "geral" }) => el("a", {
    class: "btn btn--sm atd__zap", href: `https://wa.me/${D.numero}?text=${encodeURIComponent(mensagem)}`, target: "_blank", rel: "noopener",
    "data-zap": `${pagina()}|${interesse}|assistente`,      // o medicao.js mede o clique (clique_whatsapp)
  }, ico("i-zap"), rotulo);

  function linkPagina(l) {
    if (l.href) return el("a", { class: "atd__link", href: l.href, target: "_blank", rel: "noopener" }, l.rotulo, ico("i-seta"));
    const caminho = l.pagina === "portal" ? "/" : `/${l.pagina}/`, hash = l.ancora ? "#" + l.ancora : "";
    const a = el("a", { class: "atd__link", href: caminho + hash }, l.rotulo, ico("i-dir"));
    // na própria página o link vira âncora (o app.js rola até lá); em outra, a página troca sem recarregar e a conversa continua
    a.addEventListener("click", () => {
      a.setAttribute("href", pagina() === l.pagina && hash ? hash : caminho + hash);
      if (folha()) fechar({ foco: false });
    });
    return a;
  }

  function bot(paragrafos, extras = {}) {
    const txt = [].concat(paragrafos);
    return naFila(async () => {
      if (!reduz()) {
        const d = el("div", { class: "atd__msg atd__msg--bot atd__digita", "aria-hidden": "true" }, el("i"), el("i"), el("i"));
        log.appendChild(d); log.scrollTo({ top: log.scrollHeight });
        await new Promise((ok) => setTimeout(ok, Math.min(780, 280 + txt.join(" ").length * 3)));
        d.remove();
      }
      const msg = el("div", { class: "atd__msg atd__msg--bot" }, ...txt.map((p) => el("p", {}, rico(p))));
      if (extras.lista?.length) msg.appendChild(el("ul", { class: "atd__resumo" }, ...extras.lista.map(([k, v]) => el("li", {}, el("b", { text: k }), v))));
      log.appendChild(msg);
      const acoes = [...(extras.links || []).map(linkPagina), extras.zap && linkZap(extras.zap)].filter(Boolean);
      if (acoes.length) log.appendChild(el("div", { class: "atd__acoes" }, ...acoes));
      if (extras.nota) log.appendChild(el("p", { class: "atd__nota", text: extras.nota }));
      const chips = (extras.chips || []).filter(Boolean);
      if (chips.length) log.appendChild(el("div", { class: "atd__chips" }, ...chips.map(chip)));
      if (!ancora) ancora = msg;
      rolar();
    });
  }

  // ---------- roteiro ----------
  const chipTema = (id) => {
    if (id === "orcamento") return { rotulo: O.rotulo, acao: () => iniciarPedido("botao") };
    const t = TEMA.get(id);
    return t && t.rotulo ? { rotulo: t.rotulo, acao: () => responderTema(t) } : null;
  };
  const atalhos = () => (D.atalhos[pagina()] || D.atalhos.portal || []).map(chipTema);

  function saudar() {
    bot([D.saudacao, D.convitePorPagina[pagina()] || D.convitePorPagina.portal], { chips: atalhos() });
  }

  function responderTema(t, segundo, { soResposta = false } = {}) {
    medir("assistente_tema", { jornada: pagina(), interesse: t.id });
    oferta = !!t.oferece && !soResposta;
    let chips = [];
    if (soResposta || t.id === "paciente") chips = [];
    else if (t.atalhos) chips = atalhos();
    else chips = [...new Set([...(t.oferece ? ["orcamento"] : []), ...(segundo ? [segundo.id] : []), ...(t.depois || []), "orcamento"])].map(chipTema);
    bot(t.resposta, { links: t.links, zap: t.zap && { ...D.zap, interesse: t.id }, chips });
  }

  function naoSei(texto) {
    medir("assistente_sem_resposta", { jornada: pagina() });
    oferta = false;
    bot(D.naoSei.resposta, { zap: { rotulo: D.naoSei.enviar, mensagem: `${D.naoSei.abre} "${texto.trim().slice(0, 300)}"`, interesse: "duvida" }, chips: atalhos() });
  }

  // ---------- pedido de orçamento ----------
  function iniciarPedido(origem) {
    oferta = false; espera = null;
    pedido = { i: 0, r: {}, interesse: "geral" };
    medir("assistente_pedido_inicio", { jornada: pagina(), origem });
    bot(O.abertura);
    perguntar();
  }
  function perguntar() {
    const p = O.passos[pedido.i];
    const chips = (p.opcoes || []).map((o) => ({ rotulo: o.rotulo, acao: () => responderPasso(o.rotulo, o) }));
    if (p.pular) chips.push({ rotulo: O.pular, acao: () => responderPasso("") });
    chips.push({ rotulo: O.sair, acao: sairPedido });
    campo.placeholder = p.exemplo || D.campo;
    bot(p.pergunta, { chips });
  }
  function responderPasso(texto, opcao) {
    const p = O.passos[pedido.i], valor = String(texto).trim().slice(0, 160);
    if (p.opcoes && !opcao) { const n = normalizar(valor); opcao = p.opcoes.find((o) => normalizar(o.rotulo) === n); }
    if (p.opcoes) pedido.interesse = opcao ? opcao.interesse : "outro";
    if (valor) pedido.r[p.id] = opcao ? opcao.rotulo : valor;
    pedido.i++;
    if (pedido.i < O.passos.length) return perguntar();
    const pronto = pedido;
    pedido = null; campo.placeholder = D.campo;
    resumir(pronto);
  }
  function sairPedido() {
    pedido = null; espera = null; campo.placeholder = D.campo;
    bot(O.saiu, { chips: atalhos() });
  }
  function resumir(p) {
    ultimo = p;
    const linhas = O.passos.filter((s) => p.r[s.id]).map((s) => [s.rotulo, p.r[s.id]]);
    if (p.r.detalhe) linhas.push([O.detalhe.rotulo, p.r.detalhe]);
    const mensagem = [O.abre, ...linhas.map(([k, v]) => `${k}: ${v}`), O.fecha].join("\n");
    if (!p.medido) { p.medido = true; medir("assistente_pedido", { jornada: pagina(), interesse: p.interesse }); }
    bot(O.resumo, {
      lista: linhas, zap: { rotulo: O.enviar, mensagem, interesse: p.interesse }, nota: O.nota,
      chips: [
        !p.r.detalhe && { rotulo: O.detalhe.botao, acao: () => { espera = "detalhe"; bot(O.detalhe.pergunta); if (!folha()) campo.focus({ preventScroll: true }); } },
        { rotulo: O.refazer, acao: () => iniciarPedido("refazer") },
      ],
    });
  }

  // ---------- o que a pessoa escreveu ----------
  function responder(texto) {
    const n = normalizar(texto);
    if (!n) return;
    // emergência de saúde tem prioridade sobre tudo, inclusive sobre um pedido em andamento
    if (ehAlerta(n)) {
      pedido = null; espera = null; oferta = false; campo.placeholder = D.campo;
      medir("assistente_tema", { jornada: pagina(), interesse: "alerta" });
      return bot(D.alerta.resposta);
    }
    if (espera === "detalhe" && ultimo) { espera = null; ultimo.r.detalhe = texto.trim().slice(0, 300); return resumir(ultimo); }
    const r = classificar(n);
    if (pedido) {
      // uma pergunta no meio do pedido é respondida, e o pedido continua de onde parou
      if (/\?\s*$/.test(texto) && r[0] && r[0].t.id !== "orcamento") { responderTema(r[0].t, null, { soResposta: true }); bot(O.voltando); return perguntar(); }
      return responderPasso(texto);
    }
    const sim = D.sim.includes(n), nao = D.nao.includes(n);
    if (oferta && sim) return iniciarPedido("sim");
    if (oferta && nao) { oferta = false; return bot(D.tudoBem, { chips: atalhos() }); }
    if (sim || nao) return responderTema(TEMA.get("oi"));
    if (!r.length) return naoSei(texto);
    if (r[0].t.id === "orcamento") return iniciarPedido("texto");
    const seg = r[1] && r[1].s >= r[0].s * 0.6 && r[1].t.rotulo && r[1].t.id !== "orcamento" ? r[1].t : null;
    responderTema(r[0].t, seg);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const t = campo.value.trim();
    if (!t) return;
    campo.value = "";
    eu(t); responder(t);
  });

  // ---------- abrir e fechar ----------
  // no celular, o teclado cobre a parte de baixo da tela: a folha sobe junto com ele
  // Há dois jeitos de o teclado aparecer: encolhendo só a janela visível (Chrome do Android, Safari do iPhone, que ainda
  // pode deslocá-la) ou encolhendo a página inteira (Firefox, Samsung Internet). Nos dois, o que vale é a janela visível.
  const vv = window.visualViewport;
  function ajustar() {
    if (!aberto) return;
    const normal = vv && vv.scale < 1.02;                        // com zoom de pinça a conta do teclado não vale
    const alt = normal ? vv.height : innerHeight;
    const tec = normal ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0;
    const doFim = log.scrollHeight - log.scrollTop - log.clientHeight;
    painel.style.setProperty("--atd-vh", alt + "px");
    painel.style.setProperty("--atd-teclado", tec + "px");
    painel.classList.toggle("is-baixa", alt < 500);              // pouca altura: cabeçalho menor e sem o aviso, para sobrar conversa
    painel.classList.toggle("is-minima", alt < 240);             // celular deitado com teclado: o cabeçalho sai até o teclado descer
    painel.classList.toggle("is-teclado", tec > 60);
    log.scrollTop = Math.max(0, log.scrollHeight - log.clientHeight - doFim);   // a conversa fica no mesmo ponto, contado de baixo
  }
  vv?.addEventListener("resize", ajustar);
  vv?.addEventListener("scroll", ajustar);

  function abrir(origem = "botao") {
    if (aberto) return;
    aberto = true; ajustar();
    void painel.offsetWidth;                                   // o painel acabou de entrar na página: sem isto ele não anima
    painel.classList.add("is-on"); document.documentElement.classList.add("atd-aberto");
    botao?.setAttribute("aria-expanded", "true");
    medir("abrir_assistente", { jornada: pagina(), posicao: origem });
    aoAbrir?.(folha());
    if (!saudou) { saudou = true; saudar(); }
    // no toque o teclado não sobe sozinho: o foco vai para o painel e o campo fica a um toque
    (folha() || matchMedia("(hover: none)").matches ? painel : campo).focus({ preventScroll: true });
  }
  function fechar({ foco = true } = {}) {
    if (!aberto) return;
    aberto = false; campo.blur();
    painel.classList.remove("is-on"); document.documentElement.classList.remove("atd-aberto");
    botao?.setAttribute("aria-expanded", "false");
    aoFechar?.();
    if (foco) botao?.focus({ preventScroll: true });
  }
  btFechar.addEventListener("click", () => fechar());
  painel.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); fechar(); } });
  botao?.setAttribute("aria-controls", "atd");

  return { abrir, fechar, alternar: (origem) => (aberto ? fechar() : abrir(origem)), folha, get aberto() { return aberto; } };
}
