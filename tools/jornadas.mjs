// Páginas das duas jornadas, contadas em capítulos:
// abertura → a logo expande → o problema → como eu faço → resultado → números → trabalhos → oportunidade → planos.
// Cada capítulo (.cap) fica preso na tela enquanto a pessoa rola; os passos (.passo) trocam por faixa de
// rolagem (data-de / data-ate) e o mundo 3D recebe o mesmo progresso (data-cap).
export function criarJornadas(h) {
  const { esc, rico, palavras, zap, ico, img, lista, marca, whatsapp, sites, criativos, clientes = [], vagas, faqHtml, casoHtml, doc, orgLd, faqLd, dadosMundo, hv, midiaV, leve } = h;
  const n2 = (k) => String(k).padStart(2, "0");

  const passo = (de, ate, html, cls = "") => `<div class="passo${cls ? " " + cls : ""}" data-de="${de}" data-ate="${ate}">${html}</div>`;
  const faixas = (n, ini = 0, fim = 1) => Array.from({ length: n }, (_, i) => [ini + ((fim - ini) * i) / n, i === n - 1 ? 1.01 : ini + ((fim - ini) * (i + 1)) / n].map((x) => x.toFixed(3)));
  const titulo = (t, texto, tag = "h3", id = "") => `<${tag} class="passo__titulo display"${id ? ` id="${id}"` : ""}>${palavras(t)}</${tag}>${texto ? `<p class="passo__texto">${rico(texto)}</p>` : ""}`;
  const numero = (x) => `<p class="passo__num display" style="--n:${[...String(x.numero)].length}">${esc(x.numero)}</p><p class="passo__texto">${rico(x.texto)}</p>${x.fonte ? `<p class="passo__fonte">${esc(x.fonte)}</p>` : ""}`;
  // selo da parceria de hospedagem: "mini" dentro de um capítulo, completo (com texto e botão) abaixo dos planos
  const selo = (pc, mini) => !pc ? "" : `<aside class="parceria${mini ? " parceria--mini" : " sobe"}" aria-label="${esc(pc.rotulo)}: WZS Studio e ${esc(pc.nome)}">
  <span class="parceria__selo" aria-hidden="true"><svg viewBox="0 0 424 422"><use href="#wzs-mark"/></svg><span class="parceria__x">×</span><img class="parceria__logo" src="${esc(midiaV(pc.logo))}" alt="" width="536" height="138" decoding="async"></span>
  ${mini ? `<span class="parceria__txt"><b class="parceria__mini">${esc(pc.rotulo)}</b></span>`
    : `<div class="parceria__txt"><p class="parceria__titulo display">${esc(pc.rotulo)}</p><p class="parceria__texto">${rico(pc.texto)}</p></div>`}
</aside>`;
  const verificado = '<svg class="cliente__ok" viewBox="0 0 24 24" aria-label="conta verificada" role="img"><path d="M12 2.5l2.3 1.7 2.8-.2 1 2.6 2.4 1.5-.6 2.8 1.2 2.6-2 2-.3 2.8-2.7.8-1.6 2.3-2.7-.9-2.7.9-1.6-2.3-2.7-.8-.3-2.8-2-2 1.2-2.6-.6-2.8 2.4-1.5 1-2.6 2.8.2z" fill="currentColor"/><path d="m8.4 12.3 2.5 2.4 4.8-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const clienteHtml = (cl, mini) => !cl ? "" : mini
    ? `<div class="cliente cliente--mini">${img(cl.foto, `Foto de ${cl.nome}`, { cls: "cliente__foto" })}<div><p class="cliente__nome">${esc(cl.especialidade)}</p><p class="cliente__reg">${esc(cl.registro)}</p><p class="cliente__arroba"><a href="${esc(cl.instagram)}" target="_blank" rel="noopener">${esc(cl.arroba)}${cl.verificado ? verificado : ""} ↗</a> ·${lista(cl.numeros.slice(0, 1), (x) => `<b>${esc(x.valor)}</b> ${esc(x.rotulo)}`)}</p></div></div>`
    : `<article class="cliente sobe">
        <div class="cliente__topo">${img(cl.foto, `Foto de ${cl.nome}`, { cls: "cliente__foto" })}<div><p class="cliente__rotulo">Cliente</p><h3 class="cliente__nome display">${esc(cl.nome)}${cl.verificado ? verificado : ""}</h3><p class="cliente__reg">${esc(cl.especialidade)} · ${esc(cl.registro)}</p></div></div>
        <p class="cliente__arroba"><a href="${esc(cl.instagram)}" target="_blank" rel="noopener" data-cursor="Abrir">${esc(cl.arroba)} ↗</a></p>
        <div class="cliente__nums">${lista(cl.numeros, (x) => `<div><strong class="display">${esc(x.valor)}</strong><span>${esc(x.rotulo)}</span></div>`)}</div>
        <ul class="cliente__feito">${lista(cl.feito, (x) => `<li>${rico(x)}</li>`)}</ul>
        <div class="cliente__acoes"><a class="btn btn--linha" href="#trabalhos">Ver os vídeos ${ico("dir")}</a>${cl.site ? `<a class="link-seta" href="${esc(cl.site)}" target="_blank" rel="noopener" data-cursor="Abrir site">Ver a landing do livro ${ico("seta")}</a>` : ""}</div>
        <p class="cliente__fonte">${esc(cl.fonte)}</p>
      </article>`;
  const passos = (lista_, id) => { const f = faixas(lista_.length); return lista_.map((x, i) => passo(f[i][0], f[i][1], (x.numero ? numero(x) : titulo(x.titulo, x.texto, i ? "h3" : "h2", i ? "" : id)) + (x.parceria ? selo(sites.parceria, true) : ""))).join(""); };
  const camadasPassos = (cm, id) => passo("0", "0.120", `<h2 class="passo__titulo display" id="${id}">${palavras(cm.titulo)}</h2>`)
    + cm.camadas.map((c, i) => passo((0.12 + i * 0.14).toFixed(3), (i === cm.camadas.length - 1 ? 1.01 : 0.26 + i * 0.14).toFixed(3),
      `<p class="passo__n mono">${n2(i + 1)} / ${n2(cm.camadas.length)}${c.trilha ? ` · trilha ${esc(c.trilha)}` : c.arquivo ? ` · ${esc(c.arquivo)}` : ""}</p><h3 class="passo__titulo display">${esc(c.nome)}</h3><p class="passo__texto">${rico(c.texto)}</p>`)).join("");

  // recepção digital: 00 é a abertura do capítulo; os demais levam "01 / 05 · nome" e o último, o botão da demonstração
  const recepcaoPassos = (rc, id) => { const f = faixas(rc.passos.length), n = rc.passos.length - 1;
    return rc.passos.map((x, i) => passo(f[i][0], f[i][1], (i ? `<p class="passo__n mono">${n2(i)} / ${n2(n)} · ${esc(x.nome)}</p>` : "")
      + titulo(x.titulo, x.texto, i ? "h3" : "h2", i ? "" : id)
      + (x.demo && rc.demo ? `<div class="passo__acoes"><a class="btn" href="${esc(rc.demo.url)}" target="_blank" rel="noopener" data-cursor="Abrir demonstração">${esc(rc.demo.rotulo)} ${ico("seta")}</a></div><p class="passo__fonte">${esc(rc.demo.nota)}</p>` : ""),
      // os passos trocam de lado com o notebook: nos ímpares o texto fica à direita (só no computador)
      i % 2 ? "passo--dir" : "")).join(""); };

  // dados: atributos a mais na seção; rotuloHtml: o rótulo já montado (a maleta troca de rótulo no meio do capítulo)
  const capitulo = ({ id, cap, altura, cena, alt, rotulo, rotuloHtml = "", rotuloId, conteudo, extra = "", cls = "", centro = false, dados = "" }) => `
<section class="cap${cls ? " " + cls : ""}" id="${id}" data-cap="${cap}" data-cena="${cena}"${dados ? " " + dados : ""} style="--altura:${altura}"${rotuloId ? ` aria-labelledby="${rotuloId}"` : ""}>
  <div class="cap__palco">
    ${alt ? `<figure class="cap__alt" aria-hidden="true">${img(alt, "")}</figure>` : ""}
    ${rotuloHtml || (rotulo ? `<p class="cap__rotulo rotulo"><b>${esc(rotulo)}</b></p>` : "")}
    <div class="cap__texto${centro ? " cap__texto--centro" : ""}">${conteudo}</div>
    ${extra}
  </div>
</section>`;

  const expande = (id, pergunta, prox) => `
<section class="cap cap--expande" id="${id}" data-cap="expande" data-prox="${prox || "-"}" data-cena="hero" style="--altura:150">
  <div class="cap__palco">
    <div class="cap__veu" aria-hidden="true"></div>
    <div class="cap__texto cap__texto--centro">${passo("0.300", "1.010", `<p class="expande__pergunta display">${palavras(pergunta)}</p>`)}</div>
  </div>
</section>`;

  // ---------- editor de vídeo (camadas de verdade) ----------
  const ondas = Array.from({ length: 64 }, (_, i) => `<i style="--h:${(18 + Math.abs(Math.sin(i * 1.7)) * 70 + (i % 7) * 3).toFixed(0)}%"></i>`).join("");
  const editorReel = (cm) => `
<div class="editor" aria-hidden="true">
  <div class="editor__topo"><span class="editor__rec">● REC</span><b>${esc(cm.arquivo || "reel.mp4")}</b><span class="editor__tc" data-tc>00:00:00</span></div>
  <div class="editor__corpo">
    <div class="editor__regua">${["0s", "3s", "10s", "20s", "30s", "40s"].map((t, i) => `<span style="left:${[0, 7.5, 25, 50, 75, 100][i]}%">${t}</span>`).join("")}</div>
    <div class="editor__trilhas">
      <div class="trilha" data-i="0"><span class="trilha__n">V1</span><div class="trilha__pista"><div class="clip clip--v">${lista(cm.quadros, (q) => `<i style="background-image:url(${esc(midiaV(q))})"></i>`)}</div></div></div>
      <div class="trilha" data-i="1"><span class="trilha__n">T1</span><div class="trilha__pista"><div class="clip clip--t" style="--x:0%;--w:16%"><b>T</b>FA: DÁ PRA VIVER ANOS. FV: MINUTOS.</div></div></div>
      <div class="trilha" data-i="2"><span class="trilha__n">TXT</span><div class="trilha__pista">${["ele se mexe…", "mas não", "bombeia", "sangue", "comenta", "A ou B"].map((w, i) => `<div class="clip clip--l" style="--x:${8 + i * 13}%;--w:11%">${w}</div>`).join("")}</div></div>
      <div class="trilha" data-i="3"><span class="trilha__n">A1</span><div class="trilha__pista"><div class="clip clip--a"><span class="ondas">${ondas}</span><b>trilha + efeitos</b></div></div></div>
      <div class="trilha" data-i="4"><span class="trilha__n">FX</span><div class="trilha__pista"><div class="clip clip--fx" style="--x:82%;--w:18%">Comenta A ou B 👇</div></div></div>
    </div>
    <span class="editor__cabeca"></span>
  </div>
</div>`;

  // ---------- editor de código (o site sendo escrito) ----------
  const realce = (l) => l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/("[^"]*")/g, '<i class="st">$1</i>')
    .replace(/(&lt;\/?[a-z0-9]+)/g, '<i class="tg">$1</i>')
    .replace(/(@media|:root)/g, '<i class="kw">$1</i>')
    .replace(/(--[a-z]+|#[0-9a-f]{6}|\b\d+px\b)/g, '<i class="vr">$1</i>');
  const codigoSite = (cm) => `
<div class="codigo" aria-hidden="true">
  <div class="codigo__abas">${lista(cm.camadas, (c, i) => `<span data-i="${i}">${esc(c.arquivo)}</span>`)}</div>
  <div class="codigo__corpo">${cm.camadas.map((c, i) => c.codigo.map((l, j) => `<div class="ln" data-i="${i}" data-j="${j}" data-n="${c.codigo.length}"><em>${n2(i * 4 + j + 1)}</em><code>${realce(l)}</code></div>`).join("")).join("")}</div>
  <div class="codigo__rodape"><span>● salvo</span><span data-camada>${esc(cm.camadas[0].nome)}</span></div>
</div>`;

  // ---------- notificações do reel viralizando ----------
  const svg = { coracao: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor"/></svg>', pessoa: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c1-4.4 4.4-6.5 8-6.5s7 2.1 8 6.5z" fill="currentColor"/></svg>', balao: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 1 3.6 6.7L4 20l1.2-3.4A8 8 0 0 1 4 12z" fill="currentColor"/></svg>' };
  const notifSucesso = `
<div class="notif" aria-hidden="true">
  <div class="notif__pilula"><span>${svg.coracao}<b data-conta="99">0</b></span><span>${svg.pessoa}<b data-conta="99">0</b></span><span>${svg.balao}<b data-conta="99">0</b></span></div>
  <ul class="notif__lista">
    <li data-de="0.34">${svg.coracao}<span><b>99+ pessoas</b> curtiram seu reel</span></li>
    <li data-de="0.48">${svg.pessoa}<span><b>99+ novos seguidores</b> nesta hora</span></li>
    <li data-de="0.62">${svg.balao}<span><b>99+ comentários</b> esperando resposta</span></li>
  </ul>
</div>`;

  // ---------- carrossel 3D ----------
  const carrossel = ({ id, cena, rotulo, titulo, itens, card, extra = "" }) => `
<section class="sec carrossel" id="${id}" data-cena="${cena}" style="--n:${itens.length}" aria-labelledby="t-${id}">
  <div class="carrossel__palco">
    <header class="carrossel__cab"><p class="rotulo"><b>${esc(rotulo)}</b></p><h2 class="display" id="t-${id}">${palavras(titulo)}</h2></header>
    <div class="carrossel__trilho">${itens.map(card).join("")}</div>
    <p class="carrossel__dica mono" aria-hidden="true">role para passar <span>→</span></p>
    ${extra}
  </div>
</section>`;
  const cartVideo = (v) => `
<article class="cart" data-video="${esc(v.id)}">
  <button class="cart__tela vid__tela" type="button" data-play="${esc(v.id)}" data-src="${esc(hv(v.arquivo))}"${leve(v.arquivo)} data-titulo="${esc(v.titulo)}" data-conta="${esc(v.conta)}" data-cursor="Reproduzir" aria-label="Reproduzir vídeo: ${esc(v.titulo)} (${esc(v.conta)})">
    ${img(v.poster, "", { cls: "vid__poster" })}
    <span class="cart__ui"><span class="cart__conta"><i></i>${esc(v.conta)}${v.verificado ? verificado : ""}</span><span class="cart__titulo">${esc(v.titulo)}</span></span>
    ${v.selo ? `<span class="cart__selo">${esc(v.selo)}</span>` : ""}
    <span class="vid__play"><i>${ico("play", "ico ico--fill")}</i>Assistir</span>
  </button>
  ${v.metricas?.length ? `<p class="cart__met">${lista(v.metricas.filter((m) => m.valor), (m) => `<span><b>${esc(m.valor)}</b> ${esc(m.tipo)}</span>`)}</p>` : `<p class="cart__met cart__met--vazio">${esc(v.objetivo || "")}</p>`}
</article>`;
  const cartSite = (pj) => `
<article class="cart cart--site" data-projeto="${pj.slug}">
  <button class="cart__janela" type="button" data-abrir-caso="${pj.slug}" data-cursor="Ver projeto" aria-label="Abrir o estudo de caso: ${esc(pj.nome)}">
    <span class="cart__barra"><i></i><i></i><i></i><em>${esc((pj.url || pj.barra || pj.slug).replace(/^https?:\/\//, ""))}</em></span>
    ${img(pj.capturas?.desktop?.[0], `${pj.nome} no computador`)}
    ${pj.capturas?.celular?.[0] ? `<span class="cart__cel">${img(pj.capturas.celular[0], "")}</span>` : ""}
  </button>
  <p class="cart__tipo mono">${esc(pj.tipo)}</p><h3 class="cart__nome display">${esc(pj.nome)}</h3>
</article>`;

  // ---------- planos em caixas 3D ----------
  const vagaSelo = (v) => !v ? "" : v.abertas > 0
    ? `<p class="vagas"><span class="vagas__ponto" aria-hidden="true"></span><b>${v.abertas} de ${v.total} vagas abertas</b> para ${esc(vagas.mes)}</p>`
    : `<p class="vagas vagas--fechada"><b>Agenda de ${esc(vagas.mes)} completa.</b> Chame para entrar na fila do próximo mês.</p>`;
  // celular atrás da caixa (Criativos): o anúncio ou o reel de verdade rodando na interface do Instagram
  const IG = {
    curtir: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.6-4.7-7.6-10.4A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 7.6 2.6c0 5.7-7.6 10.4-7.6 10.4z"/></svg>',
    comentar: '<svg viewBox="0 0 24 24"><path d="M20.2 11.6a8.1 8.1 0 0 1-11.8 7.2L3.8 20l1.3-4.2a8.1 8.1 0 1 1 15.1-4.2z"/></svg>',
    enviar: '<svg viewBox="0 0 24 24"><path d="M21 3 3.2 10.4l7.3 2.9L13.4 21z"/><path d="m21 3-10.5 10.3"/></svg>',
  };
  // o vídeo da vitrine é o mesmo que a cena 3D já tocou num capítulo anterior: o endereço tem de ser idêntico ao que ela pede
  // (o -leve com a marca do arquivo principal, como em assets/js/dispositivos.js) e no mesmo modo (crossorigin), senão o
  // navegador não reaproveita e baixa o arquivo de novo (eram 2,7 MB a mais em Criativos, medido em 05/12/2026)
  const comoNo3d = (p) => (p.endsWith("-leve.mp4") ? hv(p.slice(0, -9) + ".mp4").replace(".mp4?", "-leve.mp4?") : hv(p));
  const vitrine = (vt) => !vt ? "" : `<div class="vitrine${vt.patrocinado ? " vitrine--anuncio" : ""}" style="--av:${vt.cor}" aria-hidden="true">
          <div class="vitrine__cel"><div class="vitrine__tela">
            <video muted loop playsinline preload="none" crossorigin="anonymous" data-poster="${midiaV(vt.poster)}" data-src="${comoNo3d(vt.video)}"></video>
            <span class="vitrine__ig">
              ${vt.patrocinado ? "" : '<b class="vitrine__reels">Reels</b>'}
              <span class="vitrine__acoes">${[["curtir", vt.curtidas], ["comentar", vt.comentarios], ["enviar", vt.envios]].map(([k, n]) => `<i>${IG[k]}${n ? `<small>${esc(n)}</small>` : ""}</i>`).join("")}</span>
              <span class="vitrine__pe">
                <span class="vitrine__conta"><span class="vitrine__av">${vt.avatar ? img(vt.avatar, "") : esc(vt.conta[0].toUpperCase())}</span><span><b>${esc(vt.conta)}</b>${vt.patrocinado ? "<small>Patrocinado</small>" : ""}</span>${vt.patrocinado ? "" : "<em>Seguir</em>"}</span>
                <span class="vitrine__leg">${esc(vt.legenda)}</span>
                ${vt.cta ? `<span class="vitrine__cta">${esc(vt.cta)}<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></span>` : ""}
              </span>
            </span>
          </div></div>
          ${vt.selo ? `<p class="vitrine__selo"><small>${esc(vt.selo.rotulo)}</small><b>${esc(vt.selo.valor)}</b>${vt.selo.nota ? `<span>${esc(vt.selo.nota)}</span>` : ""}</p>` : ""}
        </div>`;
  const planosHtml = (pl, v, jornada, msg, efeito) => `
<section class="sec planos" id="planos" data-cena="leitura" aria-labelledby="t-planos">
  <div class="sec__in">
    <header class="planos__cab"><p class="rotulo sobe"><b>Planos</b></p><h2 class="display entra" id="t-planos">${palavras(pl.titulo)}</h2>${vagaSelo(v)}</header>
    <div class="planos__grade planos__grade--${pl.itens.length}">${lista(pl.itens, (it, i) => `
      <article class="caixa sobe" style="--d:${i * 90}ms;--i:${i}" id="plano-${it.slug}" data-efeito="${efeito(it)}">
        <div class="caixa__palco">${vitrine(it.vitrine)}<div class="caixa__3d">
          <div class="caixa__face caixa__face--frente">
            <p class="plano__n">${n2(i + 1)}${it.rotulo ? `<span>${esc(it.rotulo)}</span>` : ""}</p>
            <h3 class="plano__nome display">${esc(it.nome)}</h3>
            <p class="plano__resumo">${rico(it.resumo)}</p>
            <ul class="plano__inclui">${lista(it.inclui, (x) => `<li>${rico(x)}</li>`)}</ul>
            ${it.metrica ? `<div class="plano__metrica"><span>${esc(it.metrica.rotulo)}</span><ul>${lista(it.metrica.itens, (x) => `<li>${esc(x)}</li>`)}</ul></div>` : ""}
            <a class="btn plano__cta" href="${zap(msg(it.interesse))}" target="_blank" rel="noopener" data-zap="${jornada}|${esc(it.interesse)}|plano">${ico("zap")} ${esc(it.cta)}</a>
          </div>
          <span class="caixa__face caixa__face--tras" aria-hidden="true"></span>
          <span class="caixa__face caixa__face--esq" aria-hidden="true"><i>WZS STUDIO</i></span>
          <span class="caixa__face caixa__face--dir" aria-hidden="true"><i>${n2(i + 1)} · ${esc(it.nome)}</i></span>
          <span class="caixa__face caixa__face--base" aria-hidden="true"></span>
          <span class="caixa__miolo" aria-hidden="true"></span>
          <span class="caixa__feixe" aria-hidden="true"></span>
          <span class="caixa__tampa" aria-hidden="true">
            <span class="tampa tampa--topo"><svg viewBox="0 0 424 422"><use href="#wzs-mark"/></svg></span>
            <span class="tampa tampa--frente"></span><span class="tampa tampa--tras"></span><span class="tampa tampa--esq"></span><span class="tampa tampa--dir"></span>
          </span>
        </div></div>
        <span class="caixa__sombra" aria-hidden="true"></span>
      </article>`)}
    </div>
    ${pl.nota ? `<p class="planos__nota">${rico(pl.nota)}</p>` : ""}
    ${jornada === "sites" ? selo(sites.parceria, false) : ""}
    <p class="contato__alt sobe">Prefere escrever do seu jeito? <a href="${zap(whatsapp.mensagens.geral)}" target="_blank" rel="noopener" data-zap="${jornada}|geral|planos">${esc(whatsapp.exibicao)}</a> <a href="mailto:${esc(marca.email)}">${esc(marca.email)}</a></p>
  </div>
</section>`;

  // ---------- a maleta (Sites): capítulo com a maleta de couro em 3D (assets/js/maleta.js) ----------
  // Dois atos (veja conteudo/site.mjs, sites.maleta). Noite, o mercado (passo--noite): a abertura, uma peça por vez
  // (benefícios e o valor de mercado dela contratada à parte) e a conta. Virada, a WZS (passo--luz): a frase e o orçamento.
  // As faixas são as mesmas de FAIXAS em assets/js/maleta.js (0,08 · 0,70 · 0,86): mude nos dois lugares.
  // MAL_VIRADA vai também na seção (data-virada): é onde o app.js devolve a luz ao fundo.
  const MAL = { A: 0.08, B: 0.7, C: 0.86 };
  const maletaRotulo = (m) => `<p class="cap__rotulo rotulo mal__rotulo"><b class="mal__rotulo-noite">${esc(m.rotulo)}</b><span class="mal__aviso">${esc(m.aviso)}</span><b class="mal__rotulo-luz">${esc(m.rotuloLuz)}</b></p>`;
  const maletaPassos = (m) => {
    const n = m.itens.length, { A, B, C } = MAL, f = (x) => x.toFixed(3);
    const preco = (it) => `<p class="mal__preco"><span class="mal__rot">${esc(m.mercado)}</span><b>${it.preco.rotulo === "no mercado" ? "" : `<small>${esc(it.preco.rotulo || "a partir de")}</small> `}${esc(it.preco.valor)}</b><i>${esc(it.preco.tipo)}</i></p>`;
    return passo("0", f(A), `<h2 class="passo__titulo display" id="t-mal">${palavras(m.titulo)}</h2><p class="passo__texto">${rico(m.lead)}</p>`, "passo--abre passo--noite")
      + m.itens.map((it, i) => passo(f(A + ((B - A) * i) / n), f(A + ((B - A) * (i + 1)) / n), `
        <p class="passo__n mono">${n2(i + 1)} / ${n2(n)}</p>
        <h3 class="passo__titulo display">${esc(it.nome)}</h3>
        ${it.tec?.length ? `<p class="mal__tec">${lista(it.tec, (t) => `<span>${esc(t)}</span>`)}</p>` : ""}
        <p class="passo__texto">${rico(it.chamada)}</p>
        <ul class="mal__lista">${lista(it.beneficios, (x) => `<li>${rico(x)}</li>`)}</ul>
        ${preco(it)}`, "passo--peca passo--noite")).join("")
      + passo(f(B), f(C), `<h3 class="passo__titulo display">${palavras(m.total.titulo)}</h3>
        <ul class="mal__conta">${lista(m.itens, (it) => `<li><span>${esc(it.nome)}</span><b>${esc(it.preco.valor)}</b><i>${esc(it.preco.tipo)}</i></li>`)}</ul>
        <p class="mal__total"><span class="mal__rot">${esc(m.total.rotulo)}</span><b>${esc(m.total.unico)} <em>+</em> ${esc(m.total.mensal)}</b>${m.total.ano ? `<small>${esc(m.total.ano)}</small>` : ""}</p>
        <p class="passo__fonte">${esc(m.nota)}</p>`, "passo--conta passo--noite")
      + passo(f(C), "1.010", `<p class="mal__chapeu">${esc(m.virada.chapeu)}</p>
        <h3 class="passo__titulo display">${palavras(m.virada.titulo)}</h3><p class="passo__texto">${rico(m.virada.texto)}</p>
        <p class="passo__acoes"><a class="btn btn--grande" href="${zap(m.mensagem)}" target="_blank" rel="noopener" data-zap="sites|maleta|virada">${ico("zap")} ${esc(m.virada.cta)}</a></p>`, "passo--fecho passo--luz");
  };
  // depois do capítulo: a frase, o botão do WhatsApp, as vagas, os caminhos menores e de onde vêm os valores
  const maletaFimHtml = (m, pl, v) => `
<section class="sec planos maleta-sec" id="planos" data-cena="leitura" aria-labelledby="t-planos">
  <div class="sec__in">
    <div class="maleta__fim">
      <h2 class="maleta__frase display entra" id="t-planos">${palavras(m.fecho)}</h2>
      <div class="maleta__acoes sobe"><a class="btn btn--grande" href="${zap(m.mensagem)}" target="_blank" rel="noopener" data-zap="sites|maleta|planos">${ico("zap")} ${esc(m.cta)}</a><p class="maleta__resposta">${rico(m.resposta)}</p></div>
      ${vagaSelo(v)}
      <p class="maleta__menor sobe">${esc(m.menor)} ${lista(pl.itens.filter((x) => x.slug !== "site-do-zero"), (it) => `<a class="maleta__chip" href="${zap(whatsapp.mensagens.sites(it.interesse))}" target="_blank" rel="noopener" data-zap="sites|${esc(it.interesse)}|maleta">${esc(it.nome)} ${ico("seta")}</a>`)}</p>
    </div>
    <div class="maleta__nota sobe"><p>${esc(m.nota)}</p>${m.fontes?.length ? `<details><summary>De onde vêm os valores</summary><ul>${lista(m.fontes, (f) => `<li>${esc(f.item)}: ${(f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener nofollow">${esc(f.nome)} ↗</a>` : esc(f.nome)).replace(/R\$ /g, () => "R$&nbsp;")}${f.data ? ` · ${esc(f.data)}` : ""}</li>`)}</ul></details>` : ""}</div>
    ${selo(sites.parceria, false)}
    <p class="contato__alt sobe">Prefere escrever do seu jeito? <a href="${zap(whatsapp.mensagens.geral)}" target="_blank" rel="noopener" data-zap="sites|geral|planos">${esc(whatsapp.exibicao)}</a> <a href="mailto:${esc(marca.email)}">${esc(marca.email)}</a></p>
  </div>
</section>`;

  const faqCurto = (faq) => faqHtml(faq, "").replace('<p class="rotulo sobe"><b></b> Perguntas frequentes</p>', '<p class="rotulo sobe"><b>Dúvidas</b></p>');
  const heroHtml = (h, msgZap, track, sec) => `<section class="hero hero--curto" id="inicio" data-cena="hero" aria-labelledby="t-hero">
  <div class="hero__in"><div class="hero__copy">
    <p class="rotulo sobe"><b>${esc(h.rotulo)}</b></p>
    <h1 class="display entra" id="t-hero">${palavras(h.titulo, true)}</h1>
    ${h.linha ? `<p class="hero__linha sobe" style="--d:250ms">${rico(h.linha)}</p>` : ""}
    <div class="hero__cta sobe" style="--d:350ms"><a class="btn" href="${zap(msgZap)}" target="_blank" rel="noopener" data-zap="${track}|geral|hero">${ico("zap")} ${esc(h.cta)}</a>${sec}</div>
    ${h.prova?.length ? `<div class="hero__prova sobe" style="--d:500ms">${lista(h.prova, (p) => `<div><strong>${esc(p.valor)}</strong><span>${esc(p.rotulo)}</span></div>`)}</div>` : ""}
  </div></div>
</section>`;

  // ======================================================== SITES
  function paginaSites() {
    const s = sites, hi = s.historia;
    const cmd = hi.caso, md = s.projetos.find((p) => p.slug === cmd.projeto), cl = clientes.find((x) => x.slug === (md?.cliente || cmd.projeto));
    const secoes = [];
    secoes.push(heroHtml(s.hero, whatsapp.mensagens.sitesGeral, "sites", `<a class="btn btn--linha" href="#cap-recepcao">${esc(s.hero.ctaSecundario)} ${ico("dir")}</a>`));
    secoes.push(expande("abre-sites", hi.abertura, "s-problema"));
    secoes.push(capitulo({ id: "cap-problema", cap: "s-problema", altura: 240, cena: "fundo", rotulo: hi.problema.rotulo, rotuloId: "t-sp", conteudo: passos(hi.problema.passos, "t-sp") }));
    // a recepção digital da Compasso gravada no notebook e no celular (assets/js/dispositivos.js, cena s-recepcao);
    // a logo sai de cena ("texto"): com o aparelho à direita e passos de duas linhas, ela ficava em cima do título
    secoes.push(capitulo({ id: "cap-recepcao", cap: "s-recepcao", altura: 360, cena: "texto", cls: "cap--recepcao", alt: "/media/sites/compasso/recepcao/painel-notebook.webp", rotulo: hi.recepcao.rotulo, rotuloId: "t-sr", conteudo: recepcaoPassos(hi.recepcao, "t-sr"),
      // legenda do que a gravação mostra naquele segundo (preenchida pelo dispositivos.js); decorativa: o texto do passo já conta tudo
      extra: `<p class="rec-legenda mono" aria-hidden="true"><i></i><span></span></p>` }));
    const fm = faixas(cmd.passos.length);
    // cena "caso": a logo desce para o canto de baixo, longe do nome do cliente e do notebook
    secoes.push(capitulo({ id: "cap-caso", cap: "s-caso", altura: 340, cena: "caso", alt: md?.capturas?.desktop?.[0], rotulo: cmd.rotulo, rotuloId: "t-mg",
      conteudo: cmd.passos.map((x, i) => {
        let h2 = titulo(x.titulo, x.texto, i ? "h3" : "h2", i ? "" : "t-mg");
        if (!i) h2 = h2.replace("passo__titulo", "passo__titulo passo__titulo--gigante passo__titulo--nome");
        if (x.barras) h2 += `<div class="barras" aria-label="${x.barras.rotulo ? esc(x.barras.rotulo) + ": " : ""}antes ${esc(x.barras.antes)}, depois ${esc(x.barras.depois)}">${x.barras.rotulo ? `<p class="barras__rotulo">${esc(x.barras.rotulo)}</p>` : ""}<div class="barras__l"><span>Antes</span><i style="--w:1"></i><b>${esc(x.barras.antes)}</b></div><div class="barras__l barras__l--depois"><span>Depois</span><i style="--w:${x.barras.proporcao}"></i><b>${esc(x.barras.depois)}</b></div><p class="passo__fonte">${esc(x.barras.fonte)}</p></div>`;
        if (x.fonte) h2 += `<p class="passo__fonte">${esc(x.fonte)}</p>`;
        if (x.cliente && cl) h2 += clienteHtml(cl, true);
        if (x.acoes && md) h2 += `<div class="passo__acoes"><button class="btn" type="button" data-abrir-caso="${md.slug}" data-cursor="Ver projeto">Estudo de caso completo ${ico("dir")}</button>${md.url ? `<a class="btn btn--linha" href="${esc(md.url)}" target="_blank" rel="noopener" data-cursor="Abrir site">Ver no ar ${ico("seta")}</a>` : ""}</div>`;
        return passo(fm[i][0], fm[i][1], h2);
      }).join("") }));
    if (hi.depoimento) {
      const dp = hi.depoimento, fd = faixas(dp.passos.length);
      // agenda de uma semana: os horários se preenchem conforme a rolagem (--p vem do app.js, em [data-progresso])
      const dias = ["Seg", "Ter", "Qua", "Qui", "Sex"], horas = ["08:00", "09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00"];
      const ordemCh = (d, h) => ((d * 5 + h * 3) % 40);
      const agenda = `<div class="agenda" data-progresso aria-hidden="true"><div class="agenda__cab"><b>Agenda</b><span class="agenda__vazia">nenhum horário marcado</span><span class="agenda__cheia">sem horário livre</span></div>
        <div class="agenda__grade"><span></span>${dias.map((d) => `<span class="agenda__dia">${d}</span>`).join("")}${horas.map((h, hi_) => `<span class="agenda__hora">${h}</span>${dias.map((_, di) => `<i style="--o:${ordemCh(di, hi_)}"></i>`).join("")}`).join("")}</div></div>`;
      secoes.push(capitulo({ id: "cap-depoimento", cap: "s-depoimento", altura: 240, cena: "texto", rotulo: dp.rotulo, rotuloId: "t-sd", extra: agenda,
        conteudo: dp.passos.map((x, i) => passo(fd[i][0], fd[i][1], titulo(x.titulo, x.texto, i ? "h3" : "h2", i ? "" : "t-sd")
          + (x.depoimento ? `<figure class="depo"><blockquote>“${esc(x.depoimento.texto)}”</blockquote><figcaption><b>${esc(x.depoimento.nome)}</b> · ${esc(x.depoimento.cargo)}</figcaption></figure>` : ""))).join("") }));
    }
    secoes.push(carrossel({ id: "projetos", cena: "trabalhos", rotulo: "Projetos", titulo: "Os sites por trás dos números.", itens: s.projetos, card: cartSite,
      extra: s.maisProjetos?.length ? `<p class="outros__mais">Também: ${lista(s.maisProjetos, (m, i) => `${i ? " · " : ""}${m.url ? `<a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.nome)} ↗</a>` : esc(m.nome)}`)}</p>` : "" }));
    // a pausa do café: a xícara 3D (cena s-cafe) com a manutenção ao lado
    if (hi.manter) secoes.push(capitulo({ id: "cap-manter", cap: "s-cafe", altura: 220, cena: "texto", rotulo: hi.manter.rotulo, rotuloId: "t-sc", conteudo: passos(hi.manter.passos, "t-sc") }));
    secoes.push(expande("convite-sites", hi.convite, ""));
    if (s.maleta) secoes.push(capitulo({ id: "cap-maleta", cap: "s-maleta", altura: 430, cena: "texto", cls: "cap--maleta", rotuloHtml: maletaRotulo(s.maleta), rotuloId: "t-mal", dados: `data-virada="${MAL.C}"`, conteudo: maletaPassos(s.maleta) }));
    secoes.push(s.maleta ? maletaFimHtml(s.maleta, s.planos, vagas.sites) : planosHtml(s.planos, vagas.sites, "sites", whatsapp.mensagens.sites, () => "codigo"));
    secoes.push(faqCurto(s.faq));
    const templates = `<div hidden>${lista(s.projetos, (pj) => `<template id="caso-${pj.slug}">${casoHtml(pj)}</template>`)}</div>`;
    return doc({
      pagina: "sites", universo: "sites", seo: { ...s.seo, caminho: "/sites/" }, main: `<main id="conteudo" class="jornada jornada--sites">${secoes.join("\n")}${templates}</main>`, dadosMundo,
      jsonld: [orgLd(), faqLd(s.faq), { "@context": "https://schema.org", "@type": "Service", serviceType: "Criação de sites e landing pages", provider: { "@type": "ProfessionalService", name: marca.nome }, areaServed: "BR", hasOfferCatalog: { "@type": "OfferCatalog", name: "Serviços de site", itemListElement: s.planos.itens.map((x) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: x.nome, description: x.resumo } })) } }],
      zapFixo: { href: zap(whatsapp.mensagens.sitesGeral), rotulo: "Conversar sobre meu site", track: "sites|geral|barra-fixa" },
    });
  }

  // ======================================================== CRIATIVOS
  function paginaCriativos() {
    const c = criativos, hi = c.historia;
    const secoes = [];
    secoes.push(heroHtml(c.hero, whatsapp.mensagens.criativosGeral, "criativos", `<a class="btn btn--linha" href="#numeros">Ver os números ${ico("dir")}</a>`));
    secoes.push(expande("abre-criativos", hi.abertura, "c-problema"));
    secoes.push(capitulo({ id: "cap-problema", cap: "c-problema", altura: 240, cena: "fundo", rotulo: hi.problema.rotulo, rotuloId: "t-cp", conteudo: passos(hi.problema.passos, "t-cp") }));
    secoes.push(capitulo({ id: "cap-explode", cap: "c-explode", altura: 180, cena: "fundo", alt: hi.explode.poster || hi.montagem.poster, rotuloId: "t-ce",
      conteudo: passo("0", "0.580", `<p class="passo__titulo display passo__titulo--gigante" aria-hidden="true">Pulou.</p>`) + passo("0.580", "1.010", titulo(hi.explode.titulo, hi.explode.texto, "h2", "t-ce")) }));
    secoes.push(capitulo({ id: "cap-montagem", cap: "c-montagem", altura: 340, cena: "painel", cls: "cap--painel", alt: hi.montagem.poster, rotulo: hi.montagem.rotulo, rotuloId: "t-cm", conteudo: camadasPassos(hi.montagem, "t-cm"), extra: editorReel(hi.montagem) }));
    if (hi.voz) {
      const onda = Array.from({ length: 48 }, (_, i) => `<i style="--h:${(22 + Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.37)) * 76).toFixed(0)}%;--d:${(i * 0.045).toFixed(2)}s"></i>`).join("");
      const voz = `<div class="voz" data-progresso aria-hidden="true"><p class="voz__rot">Narração · sua voz</p><div class="voz__onda">${onda}</div><p class="voz__leg"><span>00:00</span><b>gravação curta</b><span>→ narração pronta</span></p></div>`;
      secoes.push(capitulo({ id: "cap-voz", cap: "c-voz", altura: 200, cena: "texto", rotulo: hi.voz.rotulo, rotuloId: "t-cv", conteudo: passos(hi.voz.passos, "t-cv"), extra: voz }));
    }
    const su = hi.sucesso;
    secoes.push(capitulo({ id: "cap-sucesso", cap: "c-sucesso", altura: 240, cena: "fundo", cls: "cap--invertido", alt: su.poster, rotuloId: "t-cs", extra: notifSucesso,
      conteudo: passo("0", "0.300", `<h2 class="passo__titulo display" id="t-cs">${palavras(su.titulo)}</h2>`)
        + passo("0.300", "0.640", `<h3 class="passo__titulo display">${palavras(su.meio)}</h3>`)
        + passo("0.640", "1.010", `<p class="passo__num display" style="--n:${[...String(su.numero)].length}"><span data-contador="${su.contador}" data-final="${esc(su.numero)}">${esc(su.numero)}</span></p><p class="passo__texto">${esc(su.rotuloNumero)} · ${esc(su.legenda)}</p><p class="passo__fonte">${esc(su.fonte)}</p>`) }));

    secoes.push(`<section class="sec fontes" id="numeros" data-cena="leitura" aria-labelledby="t-fontes">
  <div class="sec__in">
    <header class="sec__cab"><p class="rotulo sobe"><b>Números reais</b></p><h2 class="display entra" id="t-fontes">${palavras("De quem já está fazendo.")}</h2></header>
    <div class="fontes__grade fontes__grade--${c.fontes.length + clientes.length}">${lista(clientes, (cl) => clienteHtml(cl, false))}${lista(c.fontes, (f, i) => `
      <article class="fonte sobe" style="--d:${i * 80}ms">
        <p class="fonte__conta">${f.foto ? img(f.foto, "", { cls: "fonte__foto" }) : ""}${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.conta)} ↗</a>` : esc(f.conta)}<span>${esc(f.tema)}</span></p>
        <p class="fonte__num display" data-contar="${esc(f.numero)}">${esc(f.numero)}</p>
        <p class="fonte__rotulo">${esc(f.rotulo)}</p>
        <ul class="fonte__extras">${lista(f.extras, (x) => `<li>${esc(x)}</li>`)}</ul>
      </article>`)}
    </div>
    <p class="fontes__nota">${rico(c.fontesNota)}</p>
    ${c.noInstagram?.length ? `<div class="noinsta sobe"><p class="rotulo"><b>Mais vistos, direto no Instagram</b></p><ul>${lista(c.noInstagram, (x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener" data-cursor="Abrir"><b>${esc(x.numero)}</b><span>${esc(x.titulo)}</span><em>${esc(x.conta)} ↗</em></a></li>`)}</ul></div>` : ""}
  </div>
</section>`);

    // conteúdo médico na frente; séries com publicar: false e vídeos com oculto: true ficam guardados no conteúdo, fora do carrossel
    const ordem = ["dr-lucastosi", "dra-kiane", "felipen-med", "marcas-proprias", "nilo", "wzs-studio"];
    const noAr = c.series.filter((se) => se.publicar !== false);
    const organicos = [...noAr].sort((a, b) => ordem.indexOf(a.slug) - ordem.indexOf(b.slug)).flatMap((se) => se.videos.filter((v) => !v.oculto).map((v) => ({ ...v, conta: se.conta, foto: se.foto, verificado: se.verificado })));
    secoes.push(carrossel({ id: "trabalhos", cena: "trabalhos", rotulo: "Para o perfil", titulo: "Os vídeos por trás dos números.", itens: organicos, card: cartVideo }));
    secoes.push(capitulo({ id: "cap-dinheiro", cap: "c-dinheiro", altura: 220, cena: "fundo", alt: hi.dinheiro.poster || c.anuncios?.videos?.[0]?.poster, rotulo: hi.dinheiro.rotulo, rotuloId: "t-cd", conteudo: passos(hi.dinheiro.passos, "t-cd") }));
    if (c.anuncios?.videos?.length) secoes.push(carrossel({ id: "anuncios", cena: "trabalhos", rotulo: "Para anunciar", titulo: c.anuncios.titulo, itens: c.anuncios.videos.map((v) => ({ ...v, conta: v.conta || (v.id.startsWith("exemplo") || v.id.startsWith("motion") ? "Peça de demonstração" : "MedGrind · anúncio") })), card: cartVideo }));
    secoes.push(capitulo({ id: "cap-oportunidade", cap: "c-oportunidade", altura: 220, cena: "globo", rotulo: hi.oportunidade.rotulo, rotuloId: "t-co", conteudo: passos(hi.oportunidade.passos, "t-co") }));
    secoes.push(expande("convite-criativos", hi.convite, ""));
    secoes.push(planosHtml(c.planos, vagas.criativos, "criativos", whatsapp.mensagens.criativos, (it) => (it.slug === "anunciar" ? "dinheiro" : "coracoes")));
    secoes.push(faqCurto(c.faq));
    const videosLd = noAr.flatMap((s) => s.videos.filter((v) => !v.oculto).map((v) => ({ "@type": "VideoObject", name: v.titulo, description: v.objetivo || s.tema, thumbnailUrl: marca.dominio + v.poster, contentUrl: marca.dominio + v.arquivo, uploadDate: v.data || undefined })));
    return doc({
      pagina: "criativos", universo: "criativos", seo: { ...c.seo, caminho: "/criativos/" }, main: `<main id="conteudo" class="jornada jornada--criativos">${secoes.join("\n")}</main>`, dadosMundo,
      jsonld: [orgLd(), faqLd(c.faq), ...(videosLd.some((v) => v.uploadDate) ? [{ "@context": "https://schema.org", "@graph": videosLd.filter((v) => v.uploadDate) }] : [])],
      zapFixo: { href: zap(whatsapp.mensagens.criativosGeral), rotulo: "Conversar sobre criativos", track: "criativos|geral|barra-fixa" },
    });
  }
  return { paginaSites, paginaCriativos };
}
