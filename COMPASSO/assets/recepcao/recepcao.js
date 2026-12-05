/* Recepção · atendimento automático, agendamento, pré-consulta e painel para sites de clínica.
   Módulo genérico da WZS Studio: tudo o que é da clínica (serviços, convênios, unidades, horários, perguntas, textos,
   cores) vem da configuração JSON passada a Recepcao.iniciar(cfg, { raiz }). JavaScript puro, sem dependências e sem
   chamadas externas. Os dados ficam em sessionStorage (só nesta aba do navegador) e nada é enviado.
   Partes: [data-recepcao="agendar" | "preconsulta" | "painel"] na página + o assistente (Recepcao.assistente.abrir()).
   ?gravar=assistente|agendamento|preconsulta|painel roda um roteiro fixo para gravar vídeos de demonstração. */
(function () {
  'use strict';
  const R = (window.Recepcao = window.Recepcao || {});
  if (R.iniciar) return;
  const doc = document;
  const PARAMS = new URLSearchParams(location.search);
  const GRAVAR = PARAMS.get('gravar') || '';
  const menosMov = matchMedia('(prefers-reduced-motion: reduce)').matches && !GRAVAR;
  let cfg = null, raiz = '', lancador = null, seq = 0;

  /* ================================================================ utilidades */
  const pad = (n) => String(n).padStart(2, '0');
  function el(tag, props, ...filhos) {
    const e = doc.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'html') e.innerHTML = v; // só com textos e ícones da configuração da clínica, nunca com o que a pessoa digita
        else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
        else if (k === 'value') e.value = v;
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const f of filhos.flat(3)) if (f != null && f !== false) e.append(f.nodeType ? f : String(f));
    return e;
  }
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const IC = {
    fechar: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    enviar: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    recomecar: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    alerta: svg('<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>'),
    info: svg('<circle cx="12" cy="12" r="9.5"/><path d="M12 16v-4.5M12 8h.01"/>'),
    cal: svg('<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>'),
    voltar: svg('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
    seta: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    ant: svg('<path d="m15 18-6-6 6-6"/>'),
    prox: svg('<path d="m9 18 6-6-6-6"/>'),
    tel: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>'),
    clipe: svg('<path d="m21.4 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8"/>'),
    lixo: svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
    cadeado: svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>'),
    pessoa: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    doc: svg('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5M9 13h6M9 17h6"/>'),
    mais: svg('<path d="M12 5v14M5 12h14"/>'),
  };
  const comIcone = (icone, texto, cls = '') => el('span', { class: 'rc-com-icone ' + cls }, el('span', { class: 'rc-ic', html: icone }), el('span', { text: texto }));

  function normalizar(t) {
    return ' ' + String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  }
  function pontua(norm, termos) {
    let p = 0;
    for (const t of termos || []) { const n = normalizar(t); if (n.trim() && norm.includes(n)) p += n.length; }
    return p;
  }
  const ehAlerta = (t) => pontua(normalizar(t), cfg.alertas.termos) > 0;
  function hash01(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0) / 4294967296;
  }
  const preencher = (tpl, d) => String(tpl).replace(/\{(\w+)\}/g, (m, k) => (d[k] != null ? d[k] : m));
  const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const minuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const href = (rota) => raiz + rota;

  /* ---------------------------------------------------------------- datas */
  const agora = () => (GRAVAR && cfg.demo && cfg.demo.agoraGravacao ? new Date(cfg.demo.agoraGravacao) : new Date());
  const diaISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const deISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const minutos = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const horaBonita = (h) => { const [a, b] = h.split(':'); return `${+a}h${b === '00' ? '' : b}`; };
  const SEM_CURTA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const fmtLonga = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
  const dataLonga = (iso) => fmtLonga.format(deISO(iso));
  const dataCurta = (iso) => { const d = deISO(iso); return `${SEM_CURTA[d.getDay()]}, ${d.getDate()}/${pad(d.getMonth() + 1)}`; };
  const dataHora = (iso, h) => { const d = deISO(iso); const m = minutos(h); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d; };
  function lerData(t) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(t || '').trim()) || /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t || '').trim());
    if (!m) return null;
    const [d, mes, a] = m[1].length === 4 ? [+m[3], +m[2], +m[1]] : [+m[1], +m[2], +m[3]];
    const x = new Date(a, mes - 1, d);
    return x.getFullYear() === a && x.getMonth() === mes - 1 && x.getDate() === d ? x : null;
  }
  function idade(nasc, ref) {
    const d = typeof nasc === 'string' ? lerData(nasc) : nasc;
    if (!d) return null;
    let i = ref.getFullYear() - d.getFullYear();
    if (ref.getMonth() < d.getMonth() || (ref.getMonth() === d.getMonth() && ref.getDate() < d.getDate())) i--;
    return i;
  }

  /* ---------------------------------------------------------------- armazenamento (só nesta aba) */
  const loja = {
    chave: (k) => `rc:${cfg.clinica.id}:${k}`,
    ler(k, padrao) { try { const v = sessionStorage.getItem(this.chave(k)); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } },
    gravar(k, v) { try { sessionStorage.setItem(this.chave(k), JSON.stringify(v)); } catch (e) { /* aba privada ou cota: segue sem guardar */ } },
    apagarTudo() {
      try { Object.keys(sessionStorage).filter((k) => k.startsWith(`rc:${cfg.clinica.id}:`)).forEach((k) => sessionStorage.removeItem(k)); } catch (e) { /* nada */ }
    },
  };
  const Dados = {
    lista: () => loja.ler('agendamentos', []),
    acha: (id) => Dados.lista().find((a) => a.id === id) || null,
    ultimo: () => { const l = Dados.lista(); return l[l.length - 1] || null; },
    novo(a) {
      const l = Dados.lista();
      const id = GRAVAR ? 'demo' + (l.length + 1) : 'ag' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
      const ag = { id, servico: a.servico, pagamento: a.pagamento, unidade: a.unidade, data: a.data, hora: a.hora, paciente: a.paciente, origem: a.origem || 'site', criadoEm: agora().toISOString() };
      l.push(ag);
      loja.gravar('agendamentos', l);
      return ag;
    },
    pre: (id) => loja.ler('pre:' + id, null),
    salvaPre: (id, p) => loja.gravar('pre:' + id, p),
  };
  R.dados = Dados;

  /* ---------------------------------------------------------------- agenda (falsa e determinística) */
  const AG = () => cfg.agendamento;
  const servico = (id) => AG().servicos.find((s) => s.id === id) || AG().servicos[0];
  const unidade = (id) => AG().unidades.find((u) => u.id === id) || AG().unidades[0];
  function inicios(s, d) {
    const sem = d.getDay();
    const faixas = AG().expediente[sem] || [];
    if (!faixas.length || (s.dias && !s.dias.includes(sem))) return [];
    if (s.inicios) return s.inicios.slice();
    const out = [];
    for (const f of faixas) {
      const [a, b] = f.split('-').map(minutos);
      for (let m = a; m + (s.duracao || 30) <= b; m += s.passo || 20) out.push(hhmm(m));
    }
    return out;
  }
  function horarios(sid, uid, iso) {
    const s = servico(sid);
    if ((AG().feriados || []).includes(iso)) return [];
    const limite = agora().getTime() + (AG().antecedenciaMin || 0) * 60000;
    const meus = new Set(Dados.lista().filter((a) => a.data === iso && a.unidade === uid).map((a) => a.hora));
    return inicios(s, deISO(iso)).map((h) => {
      if (dataHora(iso, h).getTime() < limite) return null;
      const ocupado = meus.has(h) || hash01(`${AG().semente}|${uid}|${s.id}|${iso}|${h}`) < (AG().ocupacao || 0);
      return { hora: h, livre: !ocupado };
    }).filter(Boolean);
  }
  function diasDaJanela(sid, uid) {
    const b = agora(), out = [];
    for (let i = 0; i <= (AG().diasAFrente || 21); i++) {
      const d = new Date(b.getFullYear(), b.getMonth(), b.getDate() + i);
      const iso = diaISO(d), hs = horarios(sid, uid, iso);
      out.push({ iso, d, total: hs.length, livres: hs.filter((h) => h.livre).length });
    }
    return out;
  }
  R.agenda = { horarios: (...a) => horarios(...a), dias: (...a) => diasDaJanela(...a) };

  /* ---------------------------------------------------------------- mensagens, .ics, prévias */
  function dadosMensagem(a) {
    const s = servico(a.servico), u = unidade(a.unidade);
    return {
      primeiroNome: primeiroNome(a.paciente.nome), clinica: cfg.clinica.nome, servico: minuscula(s.nome),
      dataLonga: dataLonga(a.data), dataCurta: dataCurta(a.data), hora: horaBonita(a.hora), endereco: u.endereco,
      preparoCurto: s.preparoCurto || '', vespera: s.vespera || '',
      linkPreconsulta: `${cfg.clinica.dominio}/${cfg.rotas.preconsulta}?ag=${a.id}`,
    };
  }
  const linkPre = (a) => href(cfg.rotas.preconsulta) + '?ag=' + encodeURIComponent(a.id);
  const linkPainel = (a) => href(cfg.rotas.painel) + (a ? '?ag=' + encodeURIComponent(a.id) : '');
  function ics(a) {
    const s = servico(a.servico), u = unidade(a.unidade);
    const ini = dataHora(a.data, a.hora), fim = new Date(ini.getTime() + (s.duracao || 30) * 60000);
    const loc = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const utc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const t = (x) => String(x).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const dobra = (l) => { const out = []; while (l.length > 73) { out.push(l.slice(0, 73)); l = ' ' + l.slice(73); } out.push(l); return out.join('\r\n'); };
    const desc = 'Preparo: ' + (s.preparo || []).join(' ') + (cfg.demo.ativo ? '\n' + cfg.demo.aviso : '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WZS Studio//Recepcao//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      `UID:${a.id}@${cfg.clinica.dominio}`, `DTSTAMP:${utc(agora())}`, `DTSTART:${loc(ini)}`, `DTEND:${loc(fim)}`,
      `SUMMARY:${t(s.nome + ' · ' + cfg.clinica.nome)}`, `LOCATION:${t(u.endereco)}`, `DESCRIPTION:${t(desc)}`,
      'BEGIN:VALARM', 'TRIGGER:-PT12H', 'ACTION:DISPLAY', `DESCRIPTION:${t(s.nome)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']
      .map(dobra).join('\r\n') + '\r\n';
  }
  function linkIcs(a, cls = 'rc-botao') {
    const url = URL.createObjectURL(new Blob([ics(a)], { type: 'text/calendar;charset=utf-8' }));
    return el('a', { class: cls, href: url, download: `${cfg.clinica.id}-${a.data}.ics`, 'data-rc-ics': '' }, comIcone(IC.cal, 'Adicionar à agenda'));
  }
  function previaWhats(rotulo, quando, texto, link) {
    const bolha = el('div', { class: 'rc-wpp-bolha' });
    String(texto).split(link ? link.mostra : '\u0000').forEach((parte, i, arr) => {
      bolha.append(parte);
      if (link && i < arr.length - 1) bolha.append(el('a', { href: link.href, text: link.mostra }));
    });
    bolha.append(el('span', { class: 'rc-wpp-hora', text: quando }));
    return el('figure', { class: 'rc-wpp' },
      el('figcaption', { class: 'rc-wpp-cab' }, el('span', { class: 'rc-wpp-avatar', html: cfg.marcaSvg }),
        el('span', { class: 'rc-wpp-id' }, el('strong', { text: cfg.clinica.nome }), el('small', { text: rotulo }))),
      el('div', { class: 'rc-wpp-fundo' }, bolha));
  }
  function previasConfirmacao(a) {
    const m = AG().mensagens, d = dadosMensagem(a);
    const link = { mostra: d.linkPreconsulta, href: linkPre(a) };
    const vesp = new Date(deISO(a.data).getTime() - 86400000);
    return el('div', { class: 'rc-previas' },
      previaWhats('Confirmação · agora', horaBonita(hhmm(agora().getHours() * 60 + agora().getMinutes())), preencher(m.confirmacao, d), link),
      previaWhats(`Lembrete · ${dataCurta(diaISO(vesp))}, ${horaBonita(m.horaLembrete || '18:00')}`, horaBonita(m.horaLembrete || '18:00'), preencher(m.lembrete, d), null));
  }
  const avisoDemo = (cls = '') => (cfg.demo.ativo ? el('p', { class: 'rc-demo ' + cls }, comIcone(IC.info, cfg.demo.aviso)) : null);

  /* ---------------------------------------------------------------- tema, foco preso, avisos */
  function tema(e, superficie) {
    const t = cfg.tema || {};
    const paleta = t[(t.superficies || {})[superficie]] || {};
    for (const [k, v] of Object.entries(Object.assign({}, t.base || {}, paleta))) e.style.setProperty(k, v);
    e.classList.add('rc');
    e.setAttribute('data-rc-superficie', superficie);
  }
  function prendeFoco(painel, fechar) {
    const anterior = doc.activeElement, marcados = [];
    let n = painel;
    while (n && n.parentElement && n !== doc.body) {
      for (const irmao of n.parentElement.children) {
        if (irmao !== n && !irmao.inert && !/^(SCRIPT|STYLE|LINK)$/.test(irmao.tagName)) { irmao.inert = true; marcados.push(irmao); }
      }
      n = n.parentElement;
    }
    const sel = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    const tecla = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); fechar(); return; }
      if (e.key !== 'Tab') return;
      const f = [...painel.querySelectorAll(sel)].filter((x) => x.getClientRects().length && !x.closest('[inert]'));
      if (!f.length) return;
      const a = f[0], b = f[f.length - 1];
      if (e.shiftKey && (doc.activeElement === a || !painel.contains(doc.activeElement))) { e.preventDefault(); b.focus(); }
      else if (!e.shiftKey && (doc.activeElement === b || !painel.contains(doc.activeElement))) { e.preventDefault(); a.focus(); }
    };
    // no documento inteiro: se o foco cair fora (um botão que se desligou), Esc e Tab continuam presos aqui
    doc.addEventListener('keydown', tecla, true);
    return () => {
      doc.removeEventListener('keydown', tecla, true);
      marcados.forEach((x) => { x.inert = false; });
      if (anterior && anterior.focus && doc.contains(anterior)) anterior.focus({ preventScroll: true });
    };
  }
  function anunciador(pai) { const a = el('p', { class: 'rc-vh', 'aria-live': 'polite' }); pai.append(a); return (t) => { a.textContent = ''; setTimeout(() => { a.textContent = t; }, 30); }; }
  function cartaoAlerta(extra) {
    const a = cfg.alertas;
    return el('div', { class: 'rc-alerta', role: 'alert' },
      el('span', { class: 'rc-alerta-ic', html: IC.alerta }),
      el('div', { class: 'rc-alerta-txt' }, el('strong', { text: a.titulo }), el('p', { text: a.texto }),
        el('a', { class: 'rc-botao rc-botao-perigo', href: 'tel:' + cfg.clinica.urgencia }, comIcone(IC.tel, a.botaoLigar)), extra || null));
  }

  /* ---------------------------------------------------------------- formulário do paciente (só o necessário para marcar) */
  const mascaraTel = (v) => {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (!d.length) return '';
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };
  const mascaraData = (v) => { const d = v.replace(/\D/g, '').slice(0, 8); return d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };
  function validaPaciente(v) {
    const e = {};
    const nome = (v.nome || '').trim();
    if (nome.split(/\s+/).length < 2 || nome.length < 5) e.nome = 'Escreva o nome e o sobrenome.';
    const dig = (v.whatsapp || '').replace(/\D/g, '');
    if (dig.length < 10 || dig.length > 11) e.whatsapp = 'Confira o número, com DDD.';
    const d = lerData(v.nascimento);
    if (!d) e.nascimento = 'Use o formato dd/mm/aaaa.';
    else { const i = idade(d, agora()); if (i < 0 || i > 110) e.nascimento = 'Confira a data.'; }
    return e;
  }
  function formPaciente({ botao, aoConfirmar, valores = {}, compacto = false }) {
    const id = 'rcf' + ++seq;
    const campos = [
      { k: 'nome', rotulo: 'Nome completo', tipo: 'text', auto: 'name', modo: 'text', ph: '' },
      { k: 'whatsapp', rotulo: 'WhatsApp', tipo: 'tel', auto: 'tel-national', modo: 'tel', ph: '(00) 00000-0000', mascara: mascaraTel },
      { k: 'nascimento', rotulo: 'Data de nascimento', tipo: 'text', auto: 'bday', modo: 'numeric', ph: 'dd/mm/aaaa', mascara: mascaraData },
    ];
    const f = el('form', { class: 'rc-form' + (compacto ? ' rc-form-compacto' : ''), novalidate: true, 'data-rc-form-paciente': '' });
    const ins = {};
    for (const c of campos) {
      const inp = el('input', { id: `${id}-${c.k}`, name: c.k, type: c.tipo, autocomplete: c.auto, inputmode: c.modo, placeholder: c.ph, 'aria-describedby': `${id}-${c.k}-e`, required: true, value: valores[c.k] || '', maxlength: c.k === 'nome' ? '80' : '15' });
      if (c.mascara) inp.addEventListener('input', () => { inp.value = c.mascara(inp.value); });
      inp.addEventListener('input', () => { if (inp.getAttribute('aria-invalid')) { inp.removeAttribute('aria-invalid'); doc.getElementById(`${id}-${c.k}-e`).textContent = ''; } });
      ins[c.k] = inp;
      f.append(el('div', { class: 'rc-campo' }, el('label', { for: inp.id, text: c.rotulo }), inp, el('p', { class: 'rc-erro', id: `${id}-${c.k}-e` })));
    }
    f.append(el('p', { class: 'rc-nota' }, comIcone(IC.cadeado, AG().avisoDados)));
    if (botao) f.append(el('button', { type: 'submit', class: 'rc-botao rc-botao-forte rc-largo', text: botao }));
    f.valores = () => ({ nome: ins.nome.value.trim().replace(/\s+/g, ' '), whatsapp: ins.whatsapp.value.trim(), nascimento: ins.nascimento.value.trim() });
    f.valida = () => {
      const v = f.valores(), err = validaPaciente(v);
      let primeiro = null;
      for (const k of Object.keys(ins)) {
        const msg = doc.getElementById(`${id}-${k}-e`);
        msg.textContent = err[k] || '';
        if (err[k]) { ins[k].setAttribute('aria-invalid', 'true'); primeiro = primeiro || ins[k]; } else ins[k].removeAttribute('aria-invalid');
      }
      if (primeiro) { primeiro.focus(); return null; }
      return v;
    };
    f.campos = ins;
    f.addEventListener('submit', (e) => { e.preventDefault(); const v = f.valida(); if (v && aoConfirmar) aoConfirmar(v); });
    return f;
  }

  /* ================================================================ assistente (atendimento automático) */
  const A = (R.assistente = { aberto: false });
  let asRaiz = null, asLog = null, asEntrada = null, asSolta = null, asFluxo = null, asFila = Promise.resolve();
  const INTENCOES = () => Object.assign({
    agendar: ['agendar', 'marcar', 'agendamento', 'marcacao', 'horario livre', 'horarios livres', 'horario disponivel', 'horarios disponiveis', 'tem horario', 'tem vaga', 'quero marcar'],
    equipe: ['atendente', 'humano', 'uma pessoa', 'recepcao', 'secretaria', 'falar com alguem', 'falar com a equipe', 'equipe', 'telefone', 'ligar'],
    saudacao: ['oi', 'ola', 'bom dia', 'boa tarde', 'boa noite', 'tudo bem'],
    obrigado: ['obrigado', 'obrigada', 'valeu', 'agradeco'],
  }, cfg.assistente.intencoes || {});

  function montaAssistente() {
    const c = cfg.assistente;
    asRaiz = el('div', { class: 'rc-assistente', id: 'rc-assistente', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rc-as-t', hidden: true });
    tema(asRaiz, 'assistente');
    asLog = el('div', { class: 'rc-as-log', role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions', 'aria-label': 'Conversa com o assistente', tabindex: '0' });
    asEntrada = el('input', { id: 'rc-as-txt', type: 'text', autocomplete: 'off', maxlength: '300', placeholder: 'Escreva a sua dúvida', enterkeyhint: 'send' });
    const form = el('form', { class: 'rc-as-form', onsubmit: (e) => { e.preventDefault(); const t = asEntrada.value.trim(); if (!t) return; asEntrada.value = ''; usuario(t); } },
      el('label', { class: 'rc-vh', for: 'rc-as-txt', text: 'Escreva a sua dúvida' }), asEntrada,
      el('button', { type: 'submit', class: 'rc-as-enviar', 'aria-label': 'Enviar', html: IC.enviar }));
    asRaiz.append(
      el('div', { class: 'rc-as-cab' },
        el('span', { class: 'rc-avatar', html: cfg.marcaSvg }),
        el('div', { class: 'rc-as-id' }, el('h2', { class: 'rc-as-nome', id: 'rc-as-t', text: c.nome }),
          el('p', { class: 'rc-as-sub' }, el('i', { class: 'rc-ponto', 'aria-hidden': 'true' }), c.subtitulo)),
        el('button', { type: 'button', class: 'rc-icone-botao', 'aria-label': 'Recomeçar a conversa', title: 'Recomeçar', html: IC.recomecar, onclick: () => recomecar() }),
        el('button', { type: 'button', class: 'rc-icone-botao', 'aria-label': 'Fechar o assistente', title: 'Fechar', html: IC.fechar, 'data-rc-fechar': '', onclick: () => A.fechar() })),
      avisoDemo('rc-as-demo'), asLog, form);
    doc.body.append(asRaiz);
    asRaiz.addEventListener('click', (e) => { if (e.target === asRaiz) A.fechar(); });
  }
  const rolaFim = () => { asLog.scrollTop = asLog.scrollHeight; };
  function bot(conteudo, { atraso = 650, chips = null, fixos = null } = {}) {
    asFila = asFila.then(() => new Promise((ok) => {
      const dig = el('div', { class: 'rc-msg rc-msg-bot rc-digitando', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'));
      asLog.append(dig); rolaFim();
      setTimeout(() => {
        dig.remove();
        const m = el('div', { class: 'rc-msg rc-msg-bot' });
        (Array.isArray(conteudo) ? conteudo : [conteudo]).forEach((p) => p && m.append(typeof p === 'string' ? el('p', { text: p }) : p));
        asLog.append(m);
        if (fixos && fixos.length) asLog.append(grupoChips(fixos, true));
        if (chips && chips.length) asLog.append(grupoChips(chips.filter(Boolean)));
        rolaFim();
        ok();
      }, menosMov ? 0 : atraso);
    }));
    return asFila;
  }
  function eu(t) {
    asLog.querySelectorAll('.rc-chips:not(.rc-fixo)').forEach((g) => g.remove());
    asLog.append(el('div', { class: 'rc-msg rc-msg-eu' }, el('p', { text: t })));
    rolaFim();
  }
  function grupoChips(chips, fixo) {
    return el('div', { class: 'rc-chips' + (fixo ? ' rc-fixo' : ''), role: 'group', 'aria-label': fixo ? 'Próximos passos' : 'Respostas rápidas' }, chips.map((c) => {
      if (c.href) return el('a', { class: 'rc-chip' + (c.forte ? ' rc-chip-forte' : ''), href: c.href, download: c.download || null, 'data-rc-chip': c.id || '' }, c.icone ? comIcone(c.icone, c.rotulo) : c.rotulo);
      return el('button', { type: 'button', class: 'rc-chip' + (c.forte ? ' rc-chip-forte' : ''), 'data-rc-chip': c.id || '', text: c.rotulo, onclick: () => { if (!c.mudo) eu(c.fala || c.rotulo); c.acao(); } });
    }));
  }
  function chipDe(id) {
    if (id === 'agendar') return { id: 'agendar', rotulo: 'Agendar um horário', acao: () => agendarNaConversa(), forte: true };
    if (id === 'equipe') return { id: 'equipe', rotulo: cfg.assistente.equipe.rotulo, acao: falarEquipe };
    const f = cfg.faq.find((x) => x.id === id);
    return f ? { id: f.id, rotulo: f.rotulo, acao: () => respondeFaq(f) } : null;
  }
  const menu = (semAgendar) => cfg.assistente.atalhos.filter((i) => !(semAgendar && i === 'agendar')).map(chipDe).filter(Boolean);
  const outraDuvida = () => ({ id: 'outra', rotulo: 'Outra dúvida', acao: () => bot('Claro. Sobre o quê?', { atraso: 350, chips: menu() }) });
  function respondeFaq(f) {
    const agenda = (f.acoes || []).includes('agendar');
    bot(f.resposta, { chips: agenda ? [chipDe('agendar'), outraDuvida()] : [outraDuvida(), chipDe('agendar')] });
  }
  function saudar() {
    const c = cfg.assistente;
    bot(c.saudacao.slice(0, 1), { atraso: 350 });
    bot(c.saudacao.slice(1), { atraso: 700, chips: menu() });
  }
  function recomecar() {
    asFluxo = null;
    asLog.textContent = '';
    asFila = Promise.resolve();
    saudar();
    asEntrada.focus();
  }
  function usuario(t) {
    eu(t);
    if (ehAlerta(t)) return alerta();
    const n = normalizar(t), I = INTENCOES();
    const c = [
      { p: pontua(n, cfg.assistente.medico.termos), f: () => bot(cfg.assistente.medico.resposta, { chips: [chipDe('agendar'), outraDuvida()] }) },
      { p: pontua(n, I.agendar), f: () => agendarNaConversa() },
      { p: pontua(n, I.equipe), f: falarEquipe },
      ...cfg.faq.map((f) => ({ p: pontua(n, f.palavras), f: () => respondeFaq(f) })),
      { p: pontua(n, I.obrigado) ? 1 : 0, f: () => bot('Por nada! Se precisar, estou por aqui.', { chips: menu() }) },
      { p: pontua(n, I.saudacao) ? 1 : 0, f: () => bot('Olá! Em que posso ajudar?', { chips: menu() }) },
    ];
    const melhor = c.reduce((a, b) => (b.p > a.p ? b : a), { p: 0 });
    if (melhor.p > 0) melhor.f(); else bot(cfg.assistente.naoEntendi, { chips: menu() });
  }
  function alerta() {
    asFluxo = null;
    asLog.querySelectorAll('[data-rc-form-paciente] input, [data-rc-form-paciente] button').forEach((x) => { x.disabled = true; });
    const a = cfg.alertas;
    bot(cartaoAlerta(), { atraso: 150, chips: [{ id: 'nao-agora', rotulo: a.naoAgora, acao: () => bot(a.naoAgoraResposta, { chips: menu(true) }) }] });
  }
  function falarEquipe() {
    const e = cfg.assistente.equipe;
    const wa = !cfg.demo.ativo && cfg.clinica.whatsapp ? { id: 'whatsapp', rotulo: 'Abrir o WhatsApp', href: `https://wa.me/${cfg.clinica.whatsapp}` } : null;
    bot([preencher(e.resposta, { atendimentoHumano: cfg.clinica.atendimentoHumano }), cfg.demo.ativo ? el('p', { class: 'rc-nota', text: e.demo }) : null], { chips: [wa, chipDe('agendar'), outraDuvida()] });
  }
  // agendamento dentro da conversa
  function agendarNaConversa() {
    asFluxo = { origem: 'assistente' };
    bot('Vamos marcar. Qual atendimento?', { chips: AG().servicos.map((s) => ({ id: 's-' + s.id, rotulo: s.nome, acao: () => { asFluxo.servico = s.id; pagamentoConversa(); } })) });
  }
  function pagamentoConversa() {
    const p = AG().pagamento;
    bot('Vai ser particular ou pelo convênio?', { atraso: 450, chips: [
      { id: 'p-particular', rotulo: p.particular, acao: () => { asFluxo.pagamento = { tipo: 'particular' }; unidadeConversa(); } },
      ...p.convenios.map((cv, i) => ({ id: 'p-conv-' + i, rotulo: cv, acao: () => { asFluxo.pagamento = { tipo: 'convenio', convenio: cv }; unidadeConversa(); } })),
    ] });
  }
  function unidadeConversa() {
    const us = AG().unidades;
    if (us.length < 2) { asFluxo.unidade = us[0].id; return diaConversa(0); }
    bot('Em qual unidade?', { atraso: 450, chips: us.map((u) => ({ id: 'u-' + u.id, rotulo: u.nome, acao: () => { asFluxo.unidade = u.id; diaConversa(0); } })) });
  }
  function diaConversa(desde) {
    if (!asFluxo) return;
    const dias = diasDaJanela(asFluxo.servico, asFluxo.unidade).filter((d) => d.livres > 0);
    const mostra = dias.slice(desde, desde + 5);
    if (!mostra.length) return bot('Não encontrei horário livre nas próximas semanas. Quer falar com a equipe?', { chips: [chipDe('equipe')] });
    bot(desde ? 'Mais alguns dias:' : 'Estes são os próximos dias com horário livre:', { atraso: 450, chips: [
      ...mostra.map((d, i) => ({ id: 'd-' + (desde + i), rotulo: `${dataCurta(d.iso)} · ${d.livres} ${d.livres > 1 ? 'horários' : 'horário'}`, fala: dataLonga(d.iso), acao: () => { asFluxo.data = d.iso; horaConversa(); } })),
      dias.length > desde + 5 ? { id: 'd-mais', rotulo: 'Ver outros dias', acao: () => diaConversa(desde + 5) } : null,
    ] });
  }
  function horaConversa() {
    if (!asFluxo) return;
    const hs = horarios(asFluxo.servico, asFluxo.unidade, asFluxo.data).filter((h) => h.livre);
    bot(`Horários livres na ${dataLonga(asFluxo.data)}:`, { atraso: 400, chips: [
      ...hs.slice(0, 10).map((h, i) => ({ id: 'h-' + i, rotulo: horaBonita(h.hora), acao: () => { asFluxo.hora = h.hora; dadosConversa(); } })),
      { id: 'h-outro', rotulo: 'Outro dia', acao: () => diaConversa(0) },
    ] });
  }
  function dadosConversa() {
    const s = servico(asFluxo.servico);
    const form = formPaciente({ compacto: true, botao: 'Confirmar agendamento', aoConfirmar: (pac) => {
      if (!asFluxo) return;
      const a = Dados.novo(Object.assign({}, asFluxo, { paciente: pac }));
      asFluxo = null;
      form.querySelectorAll('input,button').forEach((x) => { x.disabled = true; });
      if (!GRAVAR) asEntrada.focus({ preventScroll: true });
      eu(`${pac.nome} · ${pac.whatsapp} · ${pac.nascimento}`);
      confirmadoConversa(a);
    } });
    bot([`${s.nome}, ${dataLonga(asFluxo.data)}, às ${horaBonita(asFluxo.hora)}. Para confirmar, preciso de três dados:`, form], { atraso: 450 })
      .then(() => { if (!GRAVAR) form.campos.nome.focus({ preventScroll: true }); });
  }
  function confirmadoConversa(a) {
    const s = servico(a.servico);
    const verMsg = { id: 'ver-msg', rotulo: 'Ver a mensagem de confirmação', mudo: true, acao: () => bot(previasConfirmacao(a), { atraso: 250 }) };
    bot([`Pronto, ${primeiroNome(a.paciente.nome)}! ${s.nome}, ${dataLonga(a.data)}, às ${horaBonita(a.hora)}.`,
      'A confirmação e o lembrete da véspera chegam pelo WhatsApp. Antes da consulta, você pode adiantar a pré-consulta: uns 5 minutos de perguntas para o médico ler antes de te receber.'],
    { fixos: [
      { id: 'pre', rotulo: 'Preencher a pré-consulta', href: linkPre(a), forte: true },
      { id: 'ics', rotulo: 'Adicionar à agenda', href: URL.createObjectURL(new Blob([ics(a)], { type: 'text/calendar;charset=utf-8' })), download: `${cfg.clinica.id}-${a.data}.ics`, icone: IC.cal },
      { id: 'painel', rotulo: 'Ver no painel da clínica', href: linkPainel(a) },
    ], chips: [verMsg, outraDuvida()] });
  }
  A.abrir = function (assunto) {
    if (!asRaiz) montaAssistente();
    if (A.aberto) return;
    A.aberto = true;
    asRaiz.hidden = false;
    doc.documentElement.classList.add('rc-trava');
    requestAnimationFrame(() => asRaiz.classList.add('rc-aberto'));
    asSolta = prendeFoco(asRaiz, A.fechar);
    if (lancador) lancador.setAttribute('aria-expanded', 'true');
    if (!asLog.childElementCount) saudar();
    if (assunto) { const ch = chipDe(assunto); if (ch) { asFila.then(() => { eu(ch.rotulo); ch.acao(); }); } }
    setTimeout(() => { if (!GRAVAR) asEntrada.focus({ preventScroll: true }); }, 60);
  };
  A.fechar = function () {
    if (!A.aberto) return;
    A.aberto = false;
    asRaiz.classList.remove('rc-aberto');
    doc.documentElement.classList.remove('rc-trava');
    if (lancador) lancador.setAttribute('aria-expanded', 'false');
    if (asSolta) { asSolta(); asSolta = null; }
    if (lancador && doc.contains(lancador)) lancador.focus({ preventScroll: true });
    setTimeout(() => { if (!A.aberto) asRaiz.hidden = true; }, menosMov ? 0 : 260);
  };
  A.perguntar = (t) => { if (!A.aberto) A.abrir(); asFila.then(() => usuario(t)); };

  /* ================================================================ agendamento (autoagendamento) */
  R.agendar = { montar: montarAgendar };
  function montarAgendar(alvo) {
    tema(alvo, 'agendar');
    alvo.classList.add('rc-agendar');
    alvo.textContent = '';
    const servPre = PARAMS.get('servico');
    const st = { passo: 0, servico: AG().servicos.some((s) => s.id === servPre) ? servPre : null, pagamento: null, unidade: AG().unidades.length === 1 ? AG().unidades[0].id : null, data: null, hora: null, mes: null, paciente: null };
    const PASSOS = [
      { id: 'servico', nome: 'Atendimento' },
      { id: 'pagamento', nome: AG().unidades.length > 1 ? 'Pagamento e unidade' : 'Pagamento' },
      { id: 'horario', nome: 'Dia e horário' },
      { id: 'dados', nome: 'Seus dados' },
      { id: 'revisar', nome: 'Confirmar' },
    ];
    const anuncia = anunciador(alvo);
    const trilha = el('ol', { class: 'rc-trilha', 'aria-label': 'Etapas do agendamento' });
    const corpo = el('div', { class: 'rc-ag-corpo' });
    const resumo = el('aside', { class: 'rc-ag-resumo', 'aria-label': 'Seu agendamento' });
    const principal = el('div', { class: 'rc-ag-principal' }, trilha, corpo);
    alvo.append(principal, resumo);
    let formDados = null;
    if (st.servico) st.passo = 1;

    function pronto(i) {
      const p = PASSOS[i].id;
      if (p === 'servico') return !!st.servico;
      if (p === 'pagamento') return !!st.pagamento && !!st.unidade && (st.pagamento.tipo === 'particular' || !!st.pagamento.convenio);
      if (p === 'horario') return !!st.data && !!st.hora;
      if (p === 'dados') return !!st.paciente;
      return true;
    }
    function desenhaTrilha() {
      trilha.textContent = '';
      PASSOS.forEach((p, i) => trilha.append(el('li', { class: i === st.passo ? 'rc-atual' : i < st.passo ? 'rc-feito' : '', 'aria-current': i === st.passo ? 'step' : null },
        el('span', { class: 'rc-trilha-n', html: i < st.passo ? IC.check : String(i + 1) }), el('span', { class: 'rc-trilha-t', text: p.nome }))));
    }
    function desenhaResumo() {
      const s = st.servico && servico(st.servico);
      const linhas = [
        ['Atendimento', s ? s.nome : '—'],
        ['Pagamento', st.pagamento ? (st.pagamento.tipo === 'particular' ? AG().pagamento.particular : st.pagamento.convenio || 'Convênio') : '—'],
        AG().unidades.length > 1 ? ['Unidade', st.unidade ? unidade(st.unidade).nome : '—'] : null,
        ['Dia', st.data ? dataLonga(st.data) : '—'],
        ['Horário', st.hora ? horaBonita(st.hora) : '—'],
      ].filter(Boolean);
      resumo.textContent = '';
      resumo.append(el('h2', { class: 'rc-ag-resumo-t', text: 'Seu agendamento' }),
        el('dl', { class: 'rc-dl' }, linhas.map(([k, v]) => [el('dt', { text: k }), el('dd', { text: v, class: v === '—' ? 'rc-vazio' : '' })])),
        st.unidade ? el('p', { class: 'rc-nota' }, unidade(st.unidade).endereco) : null,
        avisoDemo());
    }
    function navegacao(i, rotuloAvancar = 'Continuar', aoAvancar) {
      const avancar = el('button', { type: 'button', class: 'rc-botao rc-botao-forte', 'data-rc-continuar': '', 'data-livre': aoAvancar ? '1' : null, text: rotuloAvancar, disabled: !pronto(i) && !aoAvancar,
        onclick: () => { if (aoAvancar) return aoAvancar(); if (pronto(i)) vai(i + 1); } });
      return el('div', { class: 'rc-nav' }, i > 0 ? el('button', { type: 'button', class: 'rc-botao rc-botao-linha', onclick: () => vai(i - 1) }, comIcone(IC.voltar, 'Voltar')) : el('span'), avancar);
    }
    const atualizaNav = () => { const b = corpo.querySelector('[data-rc-continuar]'); if (b && !b.dataset.livre) b.disabled = !pronto(st.passo); desenhaResumo(); };
    function opcaoRadio(nome, valor, titulo, detalhe, marcado, aoMudar) {
      const inp = el('input', { type: 'radio', name: nome, value: valor, checked: marcado ? true : null, onchange: () => aoMudar(valor) });
      return el('label', { class: 'rc-opcao' }, inp, el('span', { class: 'rc-opcao-corpo' }, el('strong', { text: titulo }), detalhe ? el('small', { text: detalhe }) : null));
    }
    function etapaServico() {
      return [el('fieldset', { class: 'rc-grupo' }, el('legend', { class: 'rc-legenda', text: 'O que você quer agendar?' }),
        el('div', { class: 'rc-opcoes' }, AG().servicos.map((s) => opcaoRadio('rc-servico', s.id, s.nome, s.detalhe, st.servico === s.id, (v) => { st.servico = v; st.data = st.hora = null; atualizaNav(); })))),
      navegacao(0)];
    }
    function etapaPagamento() {
      const p = AG().pagamento;
      const conv = el('fieldset', { class: 'rc-grupo rc-sub', hidden: !(st.pagamento && st.pagamento.tipo === 'convenio') },
        el('legend', { class: 'rc-legenda rc-legenda-p', text: 'Qual convênio?' }),
        el('div', { class: 'rc-opcoes rc-opcoes-chips' }, p.convenios.map((c) => opcaoRadio('rc-convenio', c, c, null, st.pagamento && st.pagamento.convenio === c, (v) => { st.pagamento = { tipo: 'convenio', convenio: v }; atualizaNav(); }))),
        el('p', { class: 'rc-nota', text: p.notaConvenio }));
      const notaPart = el('p', { class: 'rc-nota', text: p.notaParticular, hidden: !(st.pagamento && st.pagamento.tipo === 'particular') });
      const blocos = [el('fieldset', { class: 'rc-grupo' }, el('legend', { class: 'rc-legenda', text: 'Como vai ser?' }),
        el('div', { class: 'rc-opcoes rc-opcoes-2' },
          opcaoRadio('rc-pag', 'particular', p.particular, null, st.pagamento && st.pagamento.tipo === 'particular', () => { st.pagamento = { tipo: 'particular' }; conv.hidden = true; notaPart.hidden = false; atualizaNav(); }),
          opcaoRadio('rc-pag', 'convenio', 'Convênio', `${p.convenios.length} convênios`, st.pagamento && st.pagamento.tipo === 'convenio', () => { st.pagamento = { tipo: 'convenio', convenio: null }; conv.hidden = false; notaPart.hidden = true; corpo.querySelectorAll('[name=rc-convenio]').forEach((x) => { x.checked = false; }); atualizaNav(); })),
        notaPart), conv];
      if (AG().unidades.length > 1) {
        blocos.push(el('fieldset', { class: 'rc-grupo' }, el('legend', { class: 'rc-legenda', text: 'Em qual unidade?' }),
          el('div', { class: 'rc-opcoes' }, AG().unidades.map((u) => opcaoRadio('rc-unidade', u.id, u.nome, u.endereco, st.unidade === u.id, (v) => { st.unidade = v; st.data = st.hora = null; atualizaNav(); })))));
      }
      return [...blocos, navegacao(1)];
    }
    function etapaHorario() {
      const dias = diasDaJanela(st.servico, st.unidade);
      const porIso = Object.fromEntries(dias.map((d) => [d.iso, d]));
      if (!st.data || !porIso[st.data] || !porIso[st.data].livres) { const prim = dias.find((d) => d.livres > 0); st.data = prim ? prim.iso : null; st.hora = null; }
      const primeiro = dias[0].d, ultimo = dias[dias.length - 1].d;
      if (!st.mes) st.mes = st.data ? st.data.slice(0, 7) : diaISO(primeiro).slice(0, 7);
      const cal = el('div', { class: 'rc-cal' });
      const horas = el('div', { class: 'rc-horas-caixa' });
      function desenhaCal() {
        const [y, m] = st.mes.split('-').map(Number);
        const ini = new Date(y, m - 1, 1), nDias = new Date(y, m, 0).getDate();
        const podeAnt = ini > new Date(primeiro.getFullYear(), primeiro.getMonth(), 1);
        const podeProx = new Date(y, m, 1) <= ultimo;
        cal.textContent = '';
        const grade = el('div', { class: 'rc-cal-grade', role: 'grid', 'aria-label': fmtMes.format(ini) });
        SEM_CURTA.forEach((d) => grade.append(el('span', { class: 'rc-cal-sem', 'aria-hidden': 'true', text: d })));
        for (let i = 0; i < ini.getDay(); i++) grade.append(el('span', { class: 'rc-cal-vazio', 'aria-hidden': 'true' }));
        for (let dia = 1; dia <= nDias; dia++) {
          const iso = `${y}-${pad(m)}-${pad(dia)}`, info = porIso[iso];
          const livres = info ? info.livres : 0;
          const rot = `${dataLonga(iso)}: ${info ? (livres ? `${livres} ${livres > 1 ? 'horários livres' : 'horário livre'}` : 'sem horário livre') : 'fora da agenda'}`;
          grade.append(el('button', { type: 'button', class: 'rc-cal-dia' + (livres ? ' rc-tem' : '') + (iso === diaISO(agora()) ? ' rc-hoje' : ''), disabled: !livres, 'aria-pressed': iso === st.data ? 'true' : 'false', 'aria-label': rot, 'data-rc-dia': iso,
            onclick: () => { st.data = iso; st.hora = null; desenhaCal(); desenhaHoras(); atualizaNav(); } }, el('span', { text: String(dia) }), livres ? el('i', { 'aria-hidden': 'true' }) : null));
        }
        cal.append(el('div', { class: 'rc-cal-cab' },
          el('button', { type: 'button', class: 'rc-icone-botao', 'aria-label': 'Mês anterior', html: IC.ant, disabled: !podeAnt, onclick: () => { st.mes = diaISO(new Date(y, m - 2, 1)).slice(0, 7); desenhaCal(); } }),
          el('p', { class: 'rc-cal-mes', text: fmtMes.format(ini) }),
          el('button', { type: 'button', class: 'rc-icone-botao', 'aria-label': 'Próximo mês', html: IC.prox, disabled: !podeProx, onclick: () => { st.mes = diaISO(new Date(y, m, 1)).slice(0, 7); desenhaCal(); } })), grade);
      }
      function desenhaHoras() {
        horas.textContent = '';
        if (!st.data) { horas.append(el('p', { class: 'rc-nota', text: 'Sem horários livres no período. Fale com a equipe.' })); return; }
        const hs = horarios(st.servico, st.unidade, st.data);
        const grupos = [['Manhã', hs.filter((h) => minutos(h.hora) < 720)], ['Tarde', hs.filter((h) => minutos(h.hora) >= 720)]].filter(([, l]) => l.length);
        horas.append(el('p', { class: 'rc-legenda', id: 'rc-horas-t', text: `Horários de ${dataLonga(st.data)}` }));
        for (const [nome, lista] of grupos) {
          horas.append(el('p', { class: 'rc-horas-grupo', text: nome }),
            el('div', { class: 'rc-horas', role: 'group', 'aria-label': nome }, lista.map((h) => el('button', { type: 'button', class: 'rc-hora', disabled: !h.livre, 'aria-pressed': st.hora === h.hora ? 'true' : 'false', 'aria-label': `${horaBonita(h.hora)}${h.livre ? '' : ', ocupado'}`, 'data-rc-hora': h.hora,
              onclick: () => { st.hora = h.hora; horas.querySelectorAll('.rc-hora').forEach((b) => b.setAttribute('aria-pressed', b.dataset.rcHora === h.hora ? 'true' : 'false')); atualizaNav(); } }, horaBonita(h.hora)))));
        }
        horas.append(el('p', { class: 'rc-nota rc-nota-legenda' }, el('span', { class: 'rc-hora rc-hora-ex', 'aria-hidden': 'true' }), 'livre', el('span', { class: 'rc-hora rc-hora-ex', 'aria-hidden': 'true', disabled: '' }), 'já ocupado'));
      }
      desenhaCal(); desenhaHoras();
      return [el('div', { class: 'rc-ag-horario' }, el('div', {}, el('p', { class: 'rc-legenda', text: 'Escolha o dia' }), cal), horas), navegacao(2)];
    }
    function etapaDados() {
      formDados = formPaciente({ valores: st.paciente || {}, aoConfirmar: (v) => { st.paciente = v; vai(4); } });
      return [el('p', { class: 'rc-legenda', text: 'Para quem é o horário?' }), formDados,
        navegacao(3, 'Continuar', () => { const v = formDados.valida(); if (v) { st.paciente = v; vai(4); } })];
    }
    function etapaRevisar() {
      const s = servico(st.servico), u = unidade(st.unidade);
      return [el('p', { class: 'rc-legenda', text: 'Confira e confirme' }),
        el('dl', { class: 'rc-dl rc-dl-grande' },
          el('dt', { text: 'Atendimento' }), el('dd', { text: s.nome }),
          el('dt', { text: 'Quando' }), el('dd', { text: `${dataLonga(st.data)}, às ${horaBonita(st.hora)}` }),
          el('dt', { text: 'Onde' }), el('dd', { text: u.endereco }),
          el('dt', { text: 'Pagamento' }), el('dd', { text: st.pagamento.tipo === 'particular' ? AG().pagamento.particular : st.pagamento.convenio }),
          el('dt', { text: 'Paciente' }), el('dd', { text: `${st.paciente.nome} · ${st.paciente.whatsapp} · ${st.paciente.nascimento}` })),
        avisoDemo(),
        navegacao(4, 'Confirmar agendamento', () => {
          const a = Dados.novo({ servico: st.servico, pagamento: st.pagamento, unidade: st.unidade, data: st.data, hora: st.hora, paciente: st.paciente, origem: 'site' });
          confirmacao(a);
        })];
    }
    function vai(i, semFoco) {
      st.passo = Math.max(0, Math.min(PASSOS.length - 1, i));
      corpo.textContent = '';
      const t = el('h2', { class: 'rc-etapa-t', tabindex: '-1', text: `${st.passo + 1}. ${PASSOS[st.passo].nome}` });
      const conteudo = [etapaServico, etapaPagamento, etapaHorario, etapaDados, etapaRevisar][st.passo]();
      corpo.append(el('div', { class: 'rc-etapa', 'data-rc-etapa': PASSOS[st.passo].id }, t, conteudo));
      desenhaTrilha(); desenhaResumo(); atualizaNav();
      if (!semFoco) {
        anuncia(`Etapa ${st.passo + 1} de ${PASSOS.length}: ${PASSOS[st.passo].nome}`);
        t.focus({ preventScroll: true });
        const topo = alvo.getBoundingClientRect().top;
        if (topo < 0 || topo > innerHeight * 0.5) rolaPara(alvo, GRAVAR ? 300 : 0);
      }
    }
    function confirmacao(a) {
      const s = servico(a.servico);
      alvo.textContent = '';
      alvo.classList.add('rc-ag-confirmado');
      const t = el('h2', { class: 'rc-conf-t', tabindex: '-1' }, el('span', { class: 'rc-conf-ic', html: IC.check }), `Agendado, ${primeiroNome(a.paciente.nome)}!`);
      alvo.append(el('div', { class: 'rc-conf', 'data-rc-confirmacao': a.id },
        el('div', { class: 'rc-conf-topo' }, t,
          el('p', { class: 'rc-conf-quando', text: `${s.nome} · ${dataLonga(a.data)}, às ${horaBonita(a.hora)}` }),
          el('p', { class: 'rc-nota', text: unidade(a.unidade).endereco }),
          el('div', { class: 'rc-acoes' },
            el('a', { class: 'rc-botao rc-botao-forte', href: linkPre(a), 'data-rc-ir-pre': '' }, comIcone(IC.doc, 'Preencher a pré-consulta')),
            linkIcs(a, 'rc-botao rc-botao-linha'),
            el('a', { class: 'rc-botao rc-botao-linha', href: linkPainel(a) }, comIcone(IC.pessoa, 'Ver no painel da clínica'))),
          avisoDemo()),
        el('div', { class: 'rc-conf-preparo' }, el('h3', { class: 'rc-legenda', text: 'Preparo' }), el('ul', { class: 'rc-lista-check' }, (s.preparo || []).map((p) => el('li', {}, el('span', { class: 'rc-ic', html: IC.check }), el('span', { text: p }))))),
        el('div', { class: 'rc-conf-msgs' }, el('h3', { class: 'rc-legenda', text: 'O que chega no WhatsApp' }), el('p', { class: 'rc-nota', text: 'Simulação: nesta demonstração, nenhuma mensagem é enviada.' }), previasConfirmacao(a))));
      anuncia(`Agendado: ${s.nome}, ${dataLonga(a.data)}, às ${horaBonita(a.hora)}.`);
      t.focus({ preventScroll: true });
      rolaPara(alvo, GRAVAR ? 300 : 0);
      R.agendar.ultimo = a;
    }
    vai(st.passo, true);
    R.agendar.estado = st;
    R.agendar.vai = vai;
  }

  /* ================================================================ pré-consulta (preparador de anamnese) */
  R.preconsulta = { montar: montarPre };
  function montarPre(alvo) {
    tema(alvo, 'preconsulta');
    alvo.classList.add('rc-pre');
    alvo.textContent = '';
    const P = cfg.preconsulta;
    const anuncia = anunciador(alvo);
    let a = Dados.acha(PARAMS.get('ag') || '') || Dados.ultimo();
    let p = null;
    const casca = el('div', { class: 'rc-pre-casca' });
    alvo.append(casca);
    function salvar() { if (a) { p.atualizadoEm = agora().toISOString(); Dados.salvaPre(a.id, p); } }
    function cabecalho() {
      const s = servico(a.servico);
      return el('div', { class: 'rc-pre-cab' },
        el('p', { class: 'rc-pre-quem' }, el('strong', { text: a.paciente.nome }), ` · ${s.nome} · ${dataCurta(a.data)}, ${horaBonita(a.hora)}`),
        avisoDemo());
    }
    function semAgendamento() {
      casca.textContent = '';
      casca.append(el('div', { class: 'rc-cartao' },
        el('h2', { class: 'rc-etapa-t', tabindex: '-1', text: 'Nenhum agendamento neste navegador' }),
        el('p', { text: 'A pré-consulta aparece depois do agendamento e no link da mensagem de confirmação. Para conhecer, use um paciente de exemplo (fictício).' }),
        el('div', { class: 'rc-acoes' },
          el('button', { type: 'button', class: 'rc-botao rc-botao-forte', 'data-rc-exemplo-agendar': '', text: 'Usar paciente de exemplo', onclick: () => { a = agendaExemplo(); comeca(); } }),
          el('a', { class: 'rc-botao rc-botao-linha', href: href(cfg.rotas.agendar), text: 'Agendar um horário' })),
        avisoDemo()));
    }
    function comeca() {
      p = Dados.pre(a.id) || { etapa: -1, respostas: {}, consentimento: null, concluida: false, pulou: false };
      if (p.concluida) return fim();
      if (p.pulou) return pulou();
      p.etapa < 0 || !p.consentimento ? consentimento() : etapa(p.etapa);
    }
    function consentimento() {
      const c = P.consentimento;
      casca.textContent = '';
      const aceite = el('input', { type: 'checkbox', id: 'rc-aceite', 'data-rc-aceite': '', checked: p.consentimento ? true : null });
      const comecar = el('button', { type: 'button', class: 'rc-botao rc-botao-forte', 'data-rc-comecar': '', text: `Começar (uns ${P.minutos} minutos)`, disabled: !p.consentimento,
        onclick: () => { if (!aceite.checked) return; p.consentimento = { em: agora().toISOString(), texto: c.aceite }; p.etapa = 0; salvar(); etapa(0); } });
      aceite.addEventListener('change', () => { comecar.disabled = !aceite.checked; });
      const t = el('h2', { class: 'rc-etapa-t', tabindex: '-1', text: c.titulo });
      casca.append(cabecalho(), el('div', { class: 'rc-consentimento', 'data-rc-consentimento': '' }, t,
        el('dl', { class: 'rc-consent-lista' },
          el('div', {}, el('dt', { text: 'Para quê' }), el('dd', { text: c.finalidade })),
          el('div', {}, el('dt', { text: 'Quem vê' }), el('dd', { text: c.quemVe })),
          el('div', {}, el('dt', { text: 'Por quanto tempo' }), el('dd', { text: c.prazo }))),
        el('p', { class: 'rc-consent-opcional', text: c.opcional }),
        el('label', { class: 'rc-aceite', for: 'rc-aceite' }, aceite, el('span', { text: c.aceite })),
        el('div', { class: 'rc-nav' }, el('button', { type: 'button', class: 'rc-botao rc-botao-linha', 'data-rc-pular': '', text: 'Pular a pré-consulta', onclick: () => { p.pulou = true; salvar(); pulou(); } }), comecar),
        cfg.rotas.privacidade ? el('p', { class: 'rc-nota' }, el('a', { href: href(cfg.rotas.privacidade), text: 'Como os dados são tratados' })) : null));
      foca(t);
    }
    function progresso(i) {
      const n = P.etapas.length;
      return el('div', { class: 'rc-progresso' },
        el('p', { class: 'rc-progresso-t' }, el('span', { text: i >= n ? 'Concluída' : `Etapa ${i + 1} de ${n}` }), el('span', { class: 'rc-salvo' }, comIcone(IC.check, 'Salvo neste navegador'))),
        el('div', { class: 'rc-barra', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(n), 'aria-valuenow': String(i), 'aria-label': 'Progresso da pré-consulta' }, el('span', { style: `width:${(i / n) * 100}%` })));
    }
    const R_ = () => p.respostas;
    const visivel = (campo) => {
      if (!campo.mostrarSe) return true;
      const [k, v] = campo.mostrarSe, val = R_()[k];
      if (v === 'algum') return Array.isArray(val) && val.length > 0 && !(val.length === 1 && (P.etapas.flatMap((e) => e.campos).find((c) => c.id === k).opcoes || []).some((o) => o[0] === val[0] && o[2] === 'exclusivo'));
      return Array.isArray(val) ? val.includes(v) : val === v;
    };
    function campoUI(campo, aoMudar) {
      const id = 'rcp-' + campo.id;
      const v = R_()[campo.id];
      const chips = (tipo, opcoes, multiplo) => el('div', { class: 'rc-opcoes rc-opcoes-chips' }, opcoes.map(([valor, rot, flag]) => {
        const marcado = multiplo ? Array.isArray(v) && v.includes(valor) : v === valor;
        const inp = el('input', { type: tipo, name: id, value: valor, checked: marcado ? true : null, 'data-rc-op': `${campo.id}:${valor}` });
        inp.addEventListener('change', () => {
          if (multiplo) {
            let l = Array.isArray(R_()[campo.id]) ? R_()[campo.id].slice() : [];
            if (inp.checked) { l.push(valor); if (flag === 'exclusivo') l = [valor]; else l = l.filter((x) => (opcoes.find((o) => o[0] === x) || [])[2] !== 'exclusivo'); }
            else l = l.filter((x) => x !== valor);
            R_()[campo.id] = l;
            inp.closest('.rc-opcoes').querySelectorAll('input').forEach((x) => { x.checked = l.includes(x.value); });
          } else R_()[campo.id] = valor;
          aoMudar();
        });
        return el('label', { class: 'rc-chip-op' + (flag === 'alerta' ? ' rc-op-alerta' : '') }, inp, el('span', { text: rot }));
      }));
      let corpo;
      if (campo.tipo === 'multipla') corpo = chips('checkbox', campo.opcoes, true);
      else if (campo.tipo === 'escolha') corpo = chips('radio', campo.opcoes, false);
      else if (campo.tipo === 'sim-nao') corpo = chips('radio', [['sim', 'Sim'], ['nao', 'Não']], false);
      else if (campo.tipo === 'texto' || campo.tipo === 'texto-longo') {
        const inp = el(campo.tipo === 'texto' ? 'input' : 'textarea', { id, type: campo.tipo === 'texto' ? 'text' : null, rows: campo.tipo === 'texto' ? null : '3', maxlength: '600', placeholder: campo.dica || '', value: v || '', 'data-rc-campo': campo.id });
        const aviso = el('div', { class: 'rc-alerta-inline', hidden: true });
        inp.addEventListener('input', () => {
          R_()[campo.id] = inp.value; salvar();
          if (campo.alerta) {
            const tem = ehAlerta(inp.value) && R_()[campo.id + 'AgoraNao'] !== true;
            aviso.hidden = !tem;
            if (tem && !aviso.childElementCount) aviso.append(el('p', { text: 'Isso está acontecendo agora?' }),
              el('div', { class: 'rc-acoes' }, el('button', { type: 'button', class: 'rc-botao rc-botao-perigo', text: 'Está acontecendo agora', onclick: parada }),
                el('button', { type: 'button', class: 'rc-botao rc-botao-linha', text: 'Não é agora', onclick: () => { R_()[campo.id + 'AgoraNao'] = true; salvar(); aviso.hidden = true; } })));
          }
        });
        corpo = el('div', {}, inp, aviso);
        return el('div', { class: 'rc-campo', 'data-rc-campo-caixa': campo.id }, el('label', { for: id, class: 'rc-campo-rot', text: campo.rotulo }), corpo);
      } else if (campo.tipo === 'lista') {
        const lista = el('div', { class: 'rc-lista-campos' });
        const itens = () => [...lista.querySelectorAll('input')].map((x) => x.value.trim()).filter(Boolean);
        const linha = (val) => {
          const inp = el('input', { type: 'text', value: val || '', maxlength: '160', placeholder: campo.dica || '', 'aria-label': campo.rotulo, 'data-rc-lista': campo.id, oninput: () => { R_()[campo.id] = itens(); salvar(); } });
          const rem = el('button', { type: 'button', class: 'rc-icone-botao', 'aria-label': 'Remover', html: IC.fechar, onclick: () => { linhaEl.remove(); R_()[campo.id] = itens(); salvar(); if (!lista.childElementCount) lista.append(linha('')); } });
          const linhaEl = el('div', { class: 'rc-lista-linha' }, inp, rem);
          return linhaEl;
        };
        const atuais = Array.isArray(v) && v.length ? v : [''];
        atuais.forEach((x) => lista.append(linha(x)));
        const add = el('button', { type: 'button', class: 'rc-botao rc-botao-linha rc-botao-p', onclick: () => { const l = linha(''); lista.append(l); l.querySelector('input').focus(); } }, comIcone(IC.mais, campo.adicionar || 'Adicionar'));
        const sug = campo.sugestoes ? el('div', { class: 'rc-sugestoes' }, el('p', { class: 'rc-nota', text: 'Sugestões:' }), campo.sugestoes.map((s) => el('button', { type: 'button', class: 'rc-chip', 'data-rc-sugestao': '', text: s, onclick: (e) => {
          const vazio = [...lista.querySelectorAll('input')].find((x) => !x.value.trim());
          if (vazio) vazio.value = s; else lista.append(linha(s));
          R_()[campo.id] = itens(); salvar(); e.currentTarget.disabled = true;
        } }))) : null;
        corpo = el('div', {}, lista, add, sug);
      } else if (campo.tipo === 'arquivo') {
        const inp = el('input', { type: 'file', id, multiple: true, accept: 'application/pdf,image/*', class: 'rc-vh' });
        const nomes = el('ul', { class: 'rc-arquivos' });
        const mostra = () => { nomes.textContent = ''; (R_()[campo.id] || []).forEach((n) => nomes.append(el('li', {}, comIcone(IC.clipe, n), el('small', { text: 'não enviado (demonstração)' })))); };
        inp.addEventListener('change', () => { R_()[campo.id] = [...inp.files].map((f) => f.name).slice(0, 6); inp.value = ''; salvar(); mostra(); });
        mostra();
        return el('div', { class: 'rc-campo' }, el('p', { class: 'rc-campo-rot', text: campo.rotulo }),
          el('label', { class: 'rc-arquivo', for: id }, comIcone(IC.clipe, 'Escolher arquivos')), inp, nomes, campo.dica ? el('p', { class: 'rc-nota', text: campo.dica }) : null);
      }
      return el('fieldset', { class: 'rc-grupo rc-campo', 'data-rc-campo-caixa': campo.id }, el('legend', { class: 'rc-campo-rot', text: campo.rotulo }), corpo);
    }
    function etapa(i) {
      const e = P.etapas[i];
      p.etapa = i; salvar();
      casca.textContent = '';
      const t = el('h2', { class: 'rc-etapa-t', tabindex: '-1', text: e.titulo });
      const caixa = el('div', { class: 'rc-pre-campos' });
      const barreira = el('div', { class: 'rc-barreira', hidden: true, 'data-rc-barreira': '' });
      const redesenha = () => {
        caixa.querySelectorAll('[data-rc-campo-caixa]').forEach((c) => { const campo = e.campos.find((x) => x.id === c.dataset.rcCampoCaixa); if (campo) c.hidden = !visivel(campo); });
        if (!barreira.hidden && !temAlertaMarcado(e)) barreira.hidden = true;
      };
      e.campos.forEach((c) => caixa.append(campoUI(c, () => { salvar(); redesenha(); })));
      redesenha();
      const ultima = i === P.etapas.length - 1;
      const avancar = el('button', { type: 'button', class: 'rc-botao rc-botao-forte', 'data-rc-continuar': '', text: ultima ? 'Concluir' : 'Continuar', onclick: () => {
        if (e.barreira && temAlertaMarcado(e) && R_()[e.id + 'Agora'] !== 'nao') return mostraBarreira();
        if (ultima) { p.concluida = true; p.concluidaEm = agora().toISOString(); salvar(); fim(); } else etapa(i + 1);
      } });
      function mostraBarreira() {
        const b = e.barreira;
        barreira.textContent = '';
        barreira.append(el('p', { class: 'rc-barreira-t' }, comIcone(IC.alerta, b.pergunta)),
          el('div', { class: 'rc-acoes' },
            el('button', { type: 'button', class: 'rc-botao rc-botao-perigo', 'data-rc-agora': 'sim', text: b.sim, onclick: parada }),
            el('button', { type: 'button', class: 'rc-botao rc-botao-linha', 'data-rc-agora': 'nao', text: b.nao, onclick: () => {
              R_()[e.id + 'Agora'] = 'nao'; salvar();
              barreira.textContent = ''; barreira.append(el('p', { class: 'rc-nota' }, comIcone(IC.check, b.anotado)));
              setTimeout(() => avancar.click(), GRAVAR ? 700 : 900);
            } })));
        barreira.hidden = false;
        barreira.querySelector('button').focus();
      }
      casca.append(cabecalho(), progresso(i), el('div', { class: 'rc-etapa', 'data-rc-etapa': e.id }, t, e.ajuda ? el('p', { class: 'rc-ajuda', text: e.ajuda }) : null, caixa, barreira,
        el('div', { class: 'rc-nav' },
          el('button', { type: 'button', class: 'rc-botao rc-botao-linha', onclick: () => (i > 0 ? etapa(i - 1) : consentimento()) }, comIcone(IC.voltar, 'Voltar')), avancar)),
        el('p', { class: 'rc-pre-rodape' }, el('button', { type: 'button', class: 'rc-link', 'data-rc-preencher-exemplo': '', text: 'Preencher com paciente de exemplo', onclick: preencherExemplo })));
      anuncia(`Etapa ${i + 1} de ${P.etapas.length}: ${e.titulo}`);
      foca(t);
    }
    const temAlertaMarcado = (e) => e.campos.some((c) => c.tipo === 'multipla' && (c.opcoes || []).some(([v, , f]) => f === 'alerta' && Array.isArray(R_()[c.id]) && R_()[c.id].includes(v)));
    function parada() {
      casca.textContent = '';
      const t = el('h2', { class: 'rc-etapa-t', tabindex: '-1', text: cfg.alertas.titulo });
      casca.append(el('div', { class: 'rc-parada', 'data-rc-parada': '' }, t,
        cartaoAlerta(el('p', { class: 'rc-nota', text: 'As suas respostas ficam salvas neste navegador. Volte à pré-consulta quando estiver bem.' }))));
      foca(t);
    }
    function preencherExemplo() {
      p.respostas = JSON.parse(JSON.stringify(cfg.exemplo.preconsulta));
      p.respostas.sintomasAgora = 'nao';
      p.consentimento = p.consentimento || { em: agora().toISOString(), texto: P.consentimento.aceite };
      salvar();
      etapa(P.etapas.length - 1);
    }
    function pulou() {
      casca.textContent = '';
      const t = el('h2', { class: 'rc-etapa-t', tabindex: '-1', text: 'Tudo bem, a consulta continua marcada.' });
      casca.append(cabecalho(), el('div', { class: 'rc-cartao' }, t, el('p', { text: 'Se mudar de ideia, a pré-consulta continua disponível no link da confirmação.' }),
        el('div', { class: 'rc-acoes' }, el('button', { type: 'button', class: 'rc-botao rc-botao-forte', text: 'Responder agora', onclick: () => { p.pulou = false; salvar(); consentimento(); } }),
          el('a', { class: 'rc-botao rc-botao-linha', href: raiz || './', text: 'Voltar ao site' }))));
      foca(t);
    }
    function fim() {
      casca.textContent = '';
      const t = el('h2', { class: 'rc-etapa-t', tabindex: '-1' }, el('span', { class: 'rc-conf-ic', html: IC.check }), P.fim.titulo);
      casca.append(cabecalho(), progresso(P.etapas.length), el('div', { class: 'rc-cartao rc-fim', 'data-rc-fim': '' }, t, el('p', { text: P.fim.texto }),
        el('div', { class: 'rc-acoes' },
          el('a', { class: 'rc-botao rc-botao-forte', href: linkPainel(a), 'data-rc-ir-painel': '' }, comIcone(IC.pessoa, 'Ver como o médico recebe')),
          el('button', { type: 'button', class: 'rc-botao rc-botao-linha', text: 'Revisar respostas', onclick: () => { p.concluida = false; salvar(); etapa(0); } }),
          el('button', { type: 'button', class: 'rc-botao rc-botao-linha', onclick: () => { loja.apagarTudo(); location.href = raiz || './'; } }, comIcone(IC.lixo, 'Apagar meus dados')))));
      foca(t);
    }
    function foca(t) {
      t.focus({ preventScroll: true });
      const topo = alvo.getBoundingClientRect().top;
      if (topo < 0 || topo > innerHeight * 0.45) rolaPara(alvo, GRAVAR ? 300 : 0);
    }
    if (a) comeca(); else semAgendamento();
    R.preconsulta.ir = (i) => etapa(i);
    R.preconsulta.mescla = (obj) => { if (!p) return; for (const k of Object.keys(obj)) if (p.respostas[k] == null) p.respostas[k] = obj[k]; salvar(); };
  }
  function agendaExemplo() {
    const ex = cfg.exemplo, s = servico(ex.servico), u = AG().unidades[0];
    const dia = diasDaJanela(s.id, u.id).find((d) => d.livres > 0);
    const hora = horarios(s.id, u.id, dia.iso).find((h) => h.livre).hora;
    return Dados.novo({ servico: s.id, pagamento: ex.pagamento, unidade: u.id, data: dia.iso, hora, paciente: ex.paciente, origem: 'exemplo' });
  }

  /* ================================================================ painel da clínica (demonstração) */
  R.painel = { montar: montarPainel };
  function resumoPre(pre) {
    const P = cfg.preconsulta, destaques = [], secoes = [];
    if (!pre) return { destaques, secoes };
    for (const e of P.etapas) {
      const itens = [];
      for (const c of e.campos) {
        const v = pre[c.id];
        if (v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
        let txt;
        if (c.tipo === 'multipla' || c.tipo === 'escolha') {
          const l = (Array.isArray(v) ? v : [v]).map((x) => { const o = (c.opcoes || []).find((op) => op[0] === x); return o ? o[1] : x; });
          txt = l.join(' · ');
          if (c.tipo === 'multipla') (c.opcoes || []).forEach(([val, rot, flag]) => { if (flag === 'alerta' && v.includes(val)) destaques.push(`Marcou: ${rot}${pre[e.id + 'Agora'] === 'nao' ? ' (não está acontecendo agora, segundo o paciente)' : ''}`); });
        } else if (c.tipo === 'sim-nao') {
          txt = v === 'sim' ? 'Sim' : 'Não';
          if (c.destaque && c.destaque.sim && v === 'sim') destaques.push(c.destaque.sim);
        } else if (c.tipo === 'lista' || c.tipo === 'arquivo') {
          txt = (Array.isArray(v) ? v : [v]).filter(Boolean);
          if (c.tipo === 'arquivo') txt = txt.map((n) => `${n} (anexo simulado)`);
        } else {
          txt = `“${v}”`;
          if (c.destaque && c.destaque.valor) destaques.push(preencher(c.destaque.valor, { valor: v }));
        }
        if (txt && (!Array.isArray(txt) || txt.length)) itens.push({ rotulo: c.resumo || c.rotulo, valor: txt });
      }
      if (itens.length) secoes.push({ titulo: e.titulo, itens });
    }
    return { destaques, secoes };
  }
  R.resumoPre = resumoPre;
  function montarPainel(alvo) {
    tema(alvo, 'painel');
    alvo.classList.add('rc-painel');
    const PN = cfg.painel;
    const anuncia = anunciador(alvo);
    const meus = Dados.lista();
    const pedido = Dados.acha(PARAMS.get('ag') || '');
    const estreito = () => matchMedia('(max-width: 899px)').matches;
    let dia = PARAMS.get('dia') || (pedido ? pedido.data : meus.length ? meus[meus.length - 1].data : diaISO(agora()));
    let selecionado = pedido && !estreito() ? pedido.id : null, soltaFoco = null;
    const lista = el('div', { class: 'rc-pn-lista' });
    const detalhe = el('section', { class: 'rc-pn-detalhe', 'aria-label': 'Resumo para o médico', tabindex: '-1' });
    const titulo = el('p', { class: 'rc-pn-dia' });
    alvo.textContent = '';
    alvo.append(
      el('header', { class: 'rc-pn-barra' },
        el('span', { class: 'rc-avatar', html: cfg.marcaSvg }),
        el('div', { class: 'rc-pn-id' }, el(doc.querySelector('h1') ? 'p' : 'h1', { class: 'rc-pn-titulo', text: `${PN.titulo} · ${cfg.clinica.nome}` }), el('p', { class: 'rc-pn-prof', text: PN.profissional })),
        el('span', { class: 'rc-selo', text: 'Demonstração' })),
      el('div', { class: 'rc-pn-avisos' }, avisoDemo(),
        el('button', { type: 'button', class: 'rc-link', onclick: () => { loja.apagarTudo(); location.href = linkPainel(); } }, comIcone(IC.lixo, 'Apagar os dados desta demonstração'))),
      el('div', { class: 'rc-pn-corpo' },
        el('div', { class: 'rc-pn-agenda' },
          el('div', { class: 'rc-pn-dia-nav' },
            el('button', { type: 'button', class: 'rc-icone-botao', 'aria-label': 'Dia anterior', html: IC.ant, onclick: () => muda(-1) }), titulo,
            el('button', { type: 'button', class: 'rc-icone-botao', 'aria-label': 'Próximo dia', html: IC.prox, onclick: () => muda(1) })),
          lista),
        detalhe));
    function muda(n) { const d = deISO(dia); d.setDate(d.getDate() + n); dia = diaISO(d); selecionado = null; desenha(); }
    function doDia() {
      const meusDia = Dados.lista().filter((x) => x.data === dia).map((x) => ({ ...x, novo: true, pre: Dados.pre(x.id) }));
      const horasMeus = new Set(meusDia.map((x) => x.hora));
      const ex = deISO(dia).getDay() === 0 || (AG().feriados || []).includes(dia) ? [] : PN.exemplos.filter((x) => !horasMeus.has(x.hora)).map((x, i) => ({
        id: `ex${i}-${dia}`, servico: x.servico, data: dia, hora: x.hora, unidade: AG().unidades[0].id, origem: 'exemplo-painel',
        pagamento: x.pagamento === AG().pagamento.particular ? { tipo: 'particular' } : { tipo: 'convenio', convenio: x.pagamento },
        paciente: { nome: x.nome, whatsapp: x.whatsapp, nascimento: x.nascimento }, pre: x.pre ? { respostas: x.pre, concluida: true, consentimento: { em: dia + 'T06:30:00' } } : null,
      }));
      return [...meusDia, ...ex].sort((x, y) => minutos(x.hora) - minutos(y.hora));
    }
    const statusPre = (x) => (x.pre && x.pre.concluida ? ['ok', 'Pré-consulta preenchida'] : x.pre && x.pre.consentimento ? ['meio', 'Pré-consulta em andamento'] : x.pre && x.pre.pulou ? ['nao', 'Pré-consulta: preferiu pular'] : ['nao', 'Pré-consulta pendente']);
    const pagTxt = (x) => (x.pagamento.tipo === 'particular' ? AG().pagamento.particular : x.pagamento.convenio);
    function desenha() {
      const itens = doDia();
      titulo.textContent = `Agenda de ${dataLonga(dia)}`;
      lista.textContent = '';
      if (!itens.length) lista.append(el('p', { class: 'rc-nota', text: 'Sem atendimentos neste dia.' }));
      const ul = el('ul', { class: 'rc-pn-itens' });
      for (const x of itens) {
        const [cls, rot] = statusPre(x);
        const idd = idade(x.paciente.nascimento, deISO(dia));
        ul.append(el('li', {}, el('button', { type: 'button', class: 'rc-pn-item' + (x.novo ? ' rc-novo' : ''), 'aria-pressed': selecionado === x.id ? 'true' : 'false', 'data-rc-paciente': x.id, onclick: () => abre(x.id, true) },
          el('span', { class: 'rc-pn-hora', text: horaBonita(x.hora) }),
          el('span', { class: 'rc-pn-quem' }, el('strong', { text: x.paciente.nome }), el('small', { text: `${idd != null ? idd + ' anos · ' : ''}${servico(x.servico).nome} · ${pagTxt(x)}` })),
          el('span', { class: 'rc-pn-selos' },
            x.novo ? el('span', { class: 'rc-selo rc-selo-novo', text: x.origem === 'assistente' ? 'Novo · pelo assistente' : 'Novo · pelo site' }) : null,
            el('span', { class: 'rc-selo rc-selo-ok', text: 'Confirmado' }),
            el('span', { class: 'rc-selo rc-selo-' + cls, text: rot })))));
      }
      lista.append(ul);
      lista.dataset.itens = JSON.stringify(itens.map((x) => x.id));
      lista._itens = itens;
      if (selecionado && itens.some((x) => x.id === selecionado)) abre(selecionado, false); else { detalhe.textContent = ''; detalhe.append(el('p', { class: 'rc-pn-vazio', text: 'Escolha um paciente da agenda para ver o resumo da pré-consulta.' })); }
    }
    function abre(id, doUsuario) {
      const x = (lista._itens || []).find((i) => i.id === id);
      if (!x) return;
      selecionado = id;
      lista.querySelectorAll('.rc-pn-item').forEach((b) => b.setAttribute('aria-pressed', b.dataset.rcPaciente === id ? 'true' : 'false'));
      const pre = x.pre && x.pre.respostas ? x.pre : null;
      const r = resumoPre(pre && (pre.concluida || pre.consentimento) ? pre.respostas : null);
      const idd = idade(x.paciente.nascimento, deISO(dia));
      detalhe.textContent = '';
      const t = el('h2', { class: 'rc-pn-nome', id: 'rc-pn-nome', tabindex: '-1', text: x.paciente.nome });
      detalhe.append(
        el('div', { class: 'rc-pn-det-cab' },
          el('div', {}, el('p', { class: 'rc-legenda', text: 'Resumo para o médico' }), t,
            el('p', { class: 'rc-pn-meta', text: `${idd != null ? idd + ' anos · ' : ''}nasc. ${x.paciente.nascimento.includes('-') ? x.paciente.nascimento.split('-').reverse().join('/') : x.paciente.nascimento} · ${x.paciente.whatsapp}` }),
            el('p', { class: 'rc-pn-meta', text: `${servico(x.servico).nome} · ${horaBonita(x.hora)} · ${pagTxt(x)}` })),
          el('button', { type: 'button', class: 'rc-icone-botao rc-pn-fecha', 'aria-label': 'Fechar o resumo', html: IC.fechar, onclick: fecha })));
      if (!pre || !(pre.concluida || pre.consentimento)) {
        detalhe.append(el('div', { class: 'rc-pn-pendente' }, el('p', { text: x.pre && x.pre.pulou ? 'O paciente preferiu não responder a pré-consulta. A anamnese acontece na consulta.' : 'A pré-consulta ainda não foi preenchida.' }),
          el('button', { type: 'button', class: 'rc-botao rc-botao-linha rc-botao-p', text: 'Reenviar o link (demonstração)', onclick: (e) => { e.currentTarget.replaceWith(el('p', { class: 'rc-nota', text: 'Na clínica real, o link iria de novo pelo WhatsApp. Aqui, nada é enviado.' })); } })));
      } else {
        if (r.destaques.length) detalhe.append(el('div', { class: 'rc-pn-atencao', 'data-rc-destaques': '' }, el('p', { class: 'rc-pn-atencao-t' }, comIcone(IC.alerta, 'Pontos de atenção informados pelo paciente')), el('ul', {}, r.destaques.map((d) => el('li', { text: d })))));
        const grade = el('div', { class: 'rc-pn-secoes' });
        for (const s of r.secoes) {
          grade.append(el('section', { class: 'rc-pn-secao' }, el('h3', { text: s.titulo }),
            el('dl', {}, s.itens.map((i) => [el('dt', { text: i.rotulo }), Array.isArray(i.valor) ? el('dd', {}, el('ul', {}, i.valor.map((v) => el('li', { text: v })))) : el('dd', { text: i.valor })]))));
        }
        detalhe.append(grade);
        const quando = pre.consentimento && pre.consentimento.em ? new Date(pre.consentimento.em) : null;
        detalhe.append(el('p', { class: 'rc-pn-rodape' }, quando ? `Consentimento registrado em ${pad(quando.getDate())}/${pad(quando.getMonth() + 1)}, às ${horaBonita(hhmm(quando.getHours() * 60 + quando.getMinutes()))}. ` : '', PN.nota));
      }
      detalhe.classList.add('rc-aberto');
      detalhe.scrollTop = 0;
      if (estreito() && doUsuario) {
        detalhe.setAttribute('role', 'dialog'); detalhe.setAttribute('aria-modal', 'true'); detalhe.setAttribute('aria-labelledby', 'rc-pn-nome');
        doc.documentElement.classList.add('rc-trava');
        if (soltaFoco) soltaFoco();
        soltaFoco = prendeFoco(detalhe, fecha);
      }
      if (doUsuario) { t.focus({ preventScroll: true }); anuncia(`Resumo de ${x.paciente.nome}`); }
    }
    function fecha() {
      detalhe.classList.remove('rc-aberto');
      detalhe.removeAttribute('role'); detalhe.removeAttribute('aria-modal');
      doc.documentElement.classList.remove('rc-trava');
      if (soltaFoco) { soltaFoco(); soltaFoco = null; }
      if (!estreito()) return;
      selecionado = null;
      lista.querySelectorAll('.rc-pn-item').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    }
    desenha();
    R.painel.abre = abre;
  }

  /* ================================================================ rolagem suave (pelo relógio) */
  function rolaPara(e, ms) {
    const alvoY = Math.max(0, e.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(e).scrollMarginTop) || 80));
    if (!ms || menosMov) { scrollTo(0, alvoY); return Promise.resolve(); }
    const y0 = scrollY, t0 = performance.now();
    return new Promise((ok) => { (function passo() { const k = Math.min(1, (performance.now() - t0) / ms), s = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; scrollTo(0, y0 + (alvoY - y0) * s); if (k < 1) requestAnimationFrame(passo); else ok(); })(); });
  }

  /* ================================================================ modo de gravação (roteiros fixos) */
  const G = (R.gravacao = { pronto: false, fim: false, marcos: [], duracao: 0 });
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  let ponteiro = null, px = 0, py = 0;
  function marco(texto) { G.marcos.push({ t: Math.round(performance.now() - G.t0), texto }); }
  function anima(ms, f) { const t0 = performance.now(); return new Promise((ok) => { (function passo() { const k = Math.min(1, (performance.now() - t0) / ms); f(k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2); if (k < 1) requestAnimationFrame(passo); else ok(); })(); }); }
  async function aparece(e) {
    const r = e.getBoundingClientRect();
    const sc = e.closest('.rc-as-log, .rc-pn-detalhe');
    if (sc) {
      const rs = sc.getBoundingClientRect();
      if (r.top < rs.top + 8 || r.bottom > rs.bottom - 8) { const y0 = sc.scrollTop, alvo = y0 + r.top - rs.top - rs.height * 0.35; await anima(240, (k) => { sc.scrollTop = y0 + (alvo - y0) * k; }); }
    }
    // elemento fixo na tela (o botão do assistente, a conversa): a página atrás não rola
    for (let n = e; n && n !== doc.body; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return;
    const r2 = e.getBoundingClientRect();
    if (r2.top < 70 || r2.bottom > innerHeight - 20) { const y0 = scrollY, alvo = Math.max(0, y0 + r2.top - innerHeight * 0.4); await anima(240, (k) => scrollTo(0, y0 + (alvo - y0) * k)); }
  }
  async function vaiAte(e, ms = 460) {
    await aparece(e);
    const r = e.getBoundingClientRect();
    const x = r.left + Math.min(r.width / 2, 60), y = r.top + r.height / 2;
    const x0 = px, y0 = py;
    await anima(ms, (k) => { px = x0 + (x - x0) * k; py = y0 + (y - y0) * k; ponteiro.style.transform = `translate(${px}px, ${py}px)`; });
  }
  async function toca(alvo, depois = 260, ms = 460) {
    const e = typeof alvo === 'string' ? await achaEspera(alvo) : alvo;
    await vaiAte(e, ms);
    ponteiro.classList.add('rc-toque');
    await espera(130);
    e.click();
    await espera(110);
    ponteiro.classList.remove('rc-toque');
    await espera(depois);
  }
  async function digita(alvo, texto, msTecla = 55) {
    const e = typeof alvo === 'string' ? await achaEspera(alvo) : alvo;
    await vaiAte(e, 380);
    e.focus({ preventScroll: true });
    for (const ch of texto) { e.value += ch; e.dispatchEvent(new Event('input', { bubbles: true })); await espera(msTecla); }
    await espera(160);
  }
  async function achaEspera(sel, ms = 4000) {
    const t0 = performance.now();
    for (;;) { const e = doc.querySelector(sel); if (e && e.getClientRects().length && !e.disabled) return e; if (performance.now() - t0 > ms) throw new Error('gravação: não achei ' + sel); await espera(50); }
  }
  const ROTEIROS = {
    async assistente() {
      await espera(500);
      marco('O botão do assistente fica em todas as páginas');
      await toca('.rc-lancador', 250, 420);
      marco('Abre dizendo que é um assistente automático');
      await achaEspera('[data-rc-chip="convenios"]');
      await espera(700);
      marco('Resposta rápida pelo botão: convênios e valores');
      await toca('[data-rc-chip="convenios"]', 1250, 380);
      marco('Pergunta em texto livre, respondida pela FAQ da clínica');
      await digita('#rc-as-txt', cfg.gravacao.perguntaDigitada, 55);
      await toca('.rc-as-enviar', 1300, 320);
      marco('Agenda dentro da própria conversa');
      await toca('[data-rc-chip="agendar"]', 650, 360);
      await toca(`[data-rc-chip="s-${cfg.exemplo.servico}"]`, 600, 360);
      await toca('[data-rc-chip="p-conv-0"]', 650, 360);
      marco('Só aparecem os dias com horário livre');
      await achaEspera('[data-rc-chip="d-0"]');
      await espera(1300);
    },
    async agendamento() {
      await espera(350);
      marco('Escolhe o tipo de atendimento');
      await toca(`input[name="rc-servico"][value="${cfg.exemplo.servico}"]`, 120, 400);
      await toca('[data-rc-continuar]', 250, 380);
      marco('Particular ou convênio');
      await toca('input[name="rc-pag"][value="convenio"]', 120, 360);
      await toca('input[name="rc-convenio"]', 120, 340);
      await toca('[data-rc-continuar]', 300, 360);
      marco('Calendário com os horários livres (alguns já ocupados)');
      await toca('.rc-cal-dia.rc-tem:not([aria-pressed="true"])', 300, 400);
      await toca('.rc-hora:not([disabled])', 200, 360);
      await toca('[data-rc-continuar]', 250, 360);
      marco('Nome, WhatsApp e data de nascimento');
      const ex = cfg.exemplo.paciente;
      await digita('input[name="nome"]', ex.nome, 24);
      await digita('input[name="whatsapp"]', ex.whatsapp.replace(/\D/g, ''), 24);
      await digita('input[name="nascimento"]', ex.nascimento.replace(/\D/g, ''), 24);
      await toca('[data-rc-continuar]', 350, 360);
      await toca('[data-rc-continuar]', 350, 360);
      marco('Confirmação com o preparo e a mensagem do WhatsApp (simulada)');
      await espera(400);
      const msgs = doc.querySelector('.rc-conf-msgs');
      if (msgs) await aparece(msgs.querySelector('.rc-wpp-bolha') || msgs);
      await espera(1300);
    },
    async preconsulta() {
      await espera(400);
      marco('Consentimento em destaque (pode pular sem perder a consulta)');
      await espera(500);
      await toca('[data-rc-aceite]', 160, 400);
      await toca('[data-rc-comecar]', 280, 340);
      const ex = cfg.exemplo.preconsulta;
      const tchip = (sel) => toca(sel, 40, 240);
      const segue = () => toca('[data-rc-continuar]', 160, 260);
      marco('Motivo da consulta');
      await tchip(`[data-rc-op="motivos:${ex.motivos[0]}"]`);
      R.preconsulta.mescla({ motivos: ex.motivos, motivoTexto: ex.motivoTexto, sintomasDesde: ex.sintomasDesde });
      await segue();
      marco('Sintomas, com a mesma barreira de sinais de alerta');
      await tchip(`[data-rc-op="sintomas:${ex.sintomas[0]}"]`);
      await segue();
      marco('Antecedentes e fatores de risco');
      await tchip(`[data-rc-op="fatores:${ex.fatores[0]}"]`);
      R.preconsulta.mescla({ fatores: ex.fatores, familia: ex.familia });
      await segue();
      marco('Remédios em uso');
      R.preconsulta.mescla({ anticoagulante: ex.anticoagulante });
      await digita('[data-rc-lista="remedios"]', ex.remedios[0].split(' ').slice(0, 2).join(' '), 26);
      await segue();
      marco('Alergias');
      await tchip('[data-rc-op="temAlergia:sim"]');
      await digita('[data-rc-campo="alergias"]', ex.alergias, 40);
      // as etapas seguintes passam com as respostas do paciente de exemplo, para caber no vídeo
      R.preconsulta.mescla(Object.fromEntries(['familia', 'examesTipos', 'atividade', 'fumo', 'alcool', 'sono', 'perguntas', 'motivoTexto'].map((k) => [k, ex[k]])));
      await segue();
      marco('Exames, hábitos e perguntas para o médico');
      await segue();
      await segue();
      await toca('[data-rc-continuar]', 1200, 320);
    },
    async painel() {
      await espera(600);
      marco('Agenda do dia: o paciente recém-agendado aparece com o status da pré-consulta');
      await espera(1300);
      const novo = await achaEspera('.rc-pn-item.rc-novo');
      await toca(novo, 400);
      marco('Resumo para o médico: só o que o paciente escreveu, reorganizado');
      await espera(1700);
      const det = doc.querySelector('.rc-pn-detalhe');
      const ultimo = det.querySelector('.rc-pn-secao:last-child') || det;
      const y0 = det.scrollTop, alvoS = Math.max(0, det.scrollHeight - det.clientHeight);
      if (alvoS > y0 + 10) await anima(2600, (k) => { det.scrollTop = y0 + (alvoS - y0) * k; });
      else if (ultimo !== det) await aparece(ultimo);
      await espera(1400);
    },
  };
  function preparaGravacao() {
    loja.apagarTudo();
    doc.documentElement.classList.add('rc-gravando');
    if (GRAVAR === 'preconsulta' || GRAVAR === 'painel') {
      const a = agendaExemplo();
      if (GRAVAR === 'painel') Dados.salvaPre(a.id, { etapa: cfg.preconsulta.etapas.length - 1, respostas: Object.assign({ sintomasAgora: 'nao' }, cfg.exemplo.preconsulta), consentimento: { em: agora().toISOString(), texto: cfg.preconsulta.consentimento.aceite }, concluida: true });
    }
  }
  async function rodaGravacao() {
    ponteiro = el('div', { class: 'rc-ponteiro', 'aria-hidden': 'true' });
    tema(ponteiro, 'assistente');
    doc.body.append(ponteiro);
    px = innerWidth * 0.62; py = innerHeight * 0.72;
    ponteiro.style.transform = `translate(${px}px, ${py}px)`;
    G.t0 = performance.now();
    try { await ROTEIROS[GRAVAR](); } catch (e) { G.erro = e.message; if (window.console) console.warn(e.message); }
    G.duracao = Math.round(performance.now() - G.t0);
    G.fim = true;
  }

  /* ================================================================ início */
  R.iniciar = function (config, opcoes) {
    if (cfg) return;
    cfg = config;
    raiz = (opcoes && opcoes.raiz) || '';
    lancador = (opcoes && opcoes.lancador) || null;
    if (GRAVAR && ROTEIROS[GRAVAR]) preparaGravacao();
    doc.querySelectorAll('[data-recepcao]').forEach((alvo) => {
      const tipo = alvo.getAttribute('data-recepcao');
      try {
        if (tipo === 'agendar') montarAgendar(alvo);
        else if (tipo === 'preconsulta') montarPre(alvo);
        else if (tipo === 'painel') montarPainel(alvo);
      } catch (e) { if (window.console) console.warn('recepção (' + tipo + '): ' + e.message); }
    });
    if (GRAVAR && ROTEIROS[GRAVAR]) {
      G.comecar = () => { if (!G.comecou) { G.comecou = true; rodaGravacao(); } };
      G.pronto = true;
      if (!navigator.webdriver) setTimeout(G.comecar, 900);
    }
    R.cfg = cfg;
  };
})();
