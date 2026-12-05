/* Recepção · carga (≈2 KB). Vai em todas as páginas, com defer.
   Desenha o botão do assistente e só busca o módulo (recepcao.js, recepcao.css e a configuração da clínica)
   no primeiro toque, quando a página fica ociosa ou quando a página tem uma parte do módulo ([data-recepcao]).
   Atributos da tag <script>: data-config, data-js, data-css (endereços), data-raiz (caminho até a raiz do site),
   data-rotulo (texto do botão), data-cores (JSON com fundo, texto e borda do botão), data-ocultar-no-topo. */
(function () {
  'use strict';
  var s = document.currentScript;
  if (!s || window.RecepcaoCarga) return;
  var d = s.dataset, doc = document;
  var gravar = new URLSearchParams(location.search).get('gravar');
  var estado = 0, pendentes = [], botao = null;

  function pronto() {
    var f;
    while ((f = pendentes.shift())) { try { f(window.Recepcao); } catch (e) { if (window.console) console.warn('recepção: ' + e.message); } }
  }
  function carregar(cb) {
    if (cb) pendentes.push(cb);
    if (estado === 2) return pronto();
    if (estado === 1) return;
    estado = 1;
    var l = doc.createElement('link');
    l.rel = 'stylesheet'; l.href = d.css;
    var cssOk = new Promise(function (r) { l.onload = r; l.onerror = r; });
    doc.head.appendChild(l);
    var jsOk = new Promise(function (r, x) {
      var e = doc.createElement('script');
      e.src = d.js; e.async = true; e.onload = r; e.onerror = function () { x(new Error('módulo não carregou')); };
      doc.head.appendChild(e);
    });
    var cfgOk = fetch(d.config, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('configuração ' + r.status); return r.json(); });
    Promise.all([cfgOk, jsOk, cssOk]).then(function (v) {
      window.Recepcao.iniciar(v[0], { raiz: d.raiz || '', lancador: botao });
      estado = 2;
      if (botao) botao.removeAttribute('aria-busy');
      pronto();
    }).catch(function (e) {
      estado = 0;
      if (botao) botao.removeAttribute('aria-busy');
      if (window.console) console.warn('recepção: ' + e.message);
    });
  }
  window.RecepcaoCarga = { carregar: carregar };

  var pagina = doc.querySelector('[data-recepcao]');
  var tipoPagina = pagina && pagina.getAttribute('data-recepcao');
  var semBotao = tipoPagina === 'painel' || (gravar && gravar !== 'assistente');

  if (!semBotao) {
    var cores = {};
    try { cores = JSON.parse(d.cores || '{}'); } catch (e) { /* padrão */ }
    var st = doc.createElement('style');
    st.textContent = '.rc-lancador{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:55;display:inline-flex;align-items:center;gap:9px;height:50px;padding:0 20px 0 16px;border-radius:999px;border:1px solid ' + (cores.borda || 'rgba(0,0,0,.15)') + ';background:' + (cores.fundo || '#fff') + ';color:' + (cores.texto || '#111') + ';font-family:inherit;font-weight:600;font-size:15px;line-height:1;letter-spacing:-.005em;box-shadow:0 14px 34px -14px rgba(0,0,0,.55);cursor:pointer;transition:transform .3s cubic-bezier(.22,1,.36,1),opacity .3s}'
      + '.rc-lancador svg{width:21px;height:21px;flex:none}.rc-lancador:focus-visible{outline:2px solid currentColor;outline-offset:3px}'
      + '.rc-lancador.rc-oculto{transform:translateY(160%);opacity:0;pointer-events:none}.rc-lancador[aria-busy=true]{opacity:.75}'
      + '.rc-lancador[hidden]{display:none}@media (prefers-reduced-motion:reduce){.rc-lancador{transition:none}}';
    doc.head.appendChild(st);
    botao = doc.createElement('button');
    botao.type = 'button';
    botao.className = 'rc-lancador';
    botao.setAttribute('aria-haspopup', 'dialog');
    botao.setAttribute('aria-controls', 'rc-assistente');
    botao.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.5-4.9A8 8 0 1 1 21 12Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></svg><span></span>';
    botao.querySelector('span').textContent = d.rotulo || 'Dúvidas';
    botao.addEventListener('click', function () {
      botao.setAttribute('aria-busy', 'true');
      carregar(function (R) { R.assistente.abrir(); });
    });
    var poe = function () { doc.body.appendChild(botao); };
    if (doc.body) poe(); else doc.addEventListener('DOMContentLoaded', poe);
    // no celular, sai do caminho: dos botões da primeira tela (data-ocultar-no-topo) e dos botões de avançar
    // das páginas com uma parte do módulo (agendar, pré-consulta), que já têm o próprio caminho
    if ((d.ocultarNoTopo || pagina) && gravar !== 'assistente') {
      var mede = function () { botao.classList.toggle('rc-oculto', innerWidth < 720 && (!!pagina || scrollY < innerHeight * 0.6)); };
      addEventListener('scroll', mede, { passive: true });
      addEventListener('resize', mede);
      mede();
    }
  }
  // outros links da página podem abrir o assistente
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-recepcao-abrir]');
    if (!a) return;
    e.preventDefault();
    carregar(function (R) { R.assistente.abrir(a.getAttribute('data-recepcao-abrir') || ''); });
  });

  if (pagina || gravar) carregar();
  else {
    var ocioso = function () { setTimeout(function () { (window.requestIdleCallback || setTimeout)(function () { carregar(); }, { timeout: 5000 }); }, 2000); };
    if (doc.readyState === 'complete') ocioso(); else addEventListener('load', ocioso);
  }
})();
