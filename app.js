'use strict';
const ROLES = {
  docente: { n: 'Docente', d: 'Pedagogía, evaluación, inclusión y convivencia en el aula' },
  coordinador: { n: 'Coordinador', d: 'Gestión académica, convivencia y seguimiento' },
  rector: { n: 'Rector', d: 'Gestión directiva, académica, administrativa y normas' }
};
const COMP = {
  lectura: { n: 'Lectura crítica', tip: 'Practica con textos de opinión y argumentativos: identifica la tesis, separa hechos de opiniones y revisa qué dice el texto y no lo que tú sabes del tema.' },
  cuantitativo: { n: 'Razonamiento cuantitativo', tip: 'Entrena porcentajes, proporciones, promedios y lectura de tablas sin calculadora. Haz 10 ejercicios cortos al día y revisa el procedimiento, no solo la respuesta.' },
  blandas: { n: 'Competencias blandas', tip: 'En los dilemas elige la opción que cuida a las personas, respeta el conducto regular y la norma, y busca el diálogo antes que el castigo.' },
  normas: { n: 'Normas y conocimientos del empleo', tip: 'Repasa por temas: Ley 115, Decreto Ley 1278, Decreto 1075, SIEE, inclusión y convivencia. Lee el artículo y resuélvelo con un caso.' }
};
const ORDEN = ['lectura', 'cuantitativo', 'blandas', 'normas'];
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LET = ['A', 'B', 'C', 'D'];
const KEY_H = 'diag.historial.v1', KEY_S = 'diag.sesion.v1';
let S = null, timer = null;

function barajar(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function leer(k, def) { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch (e) { return def; } }
function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
function fmt(s) { return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function nivel(p) { return p >= 70 ? ['Fuerte', 'n-f'] : p >= 50 ? ['En camino', 'n-m'] : ['Por reforzar', 'n-b']; }

function armar(rol, modo) {
  const items = BANCOS[rol].items, out = [];
  for (const c of ORDEN) {
    const del = items.filter((i) => i.comp === c);
    if (c === 'lectura') {
      const ids = barajar([...new Set(del.map((i) => i.textoId))]);
      const usar = modo === 'rapido' ? ids.slice(0, 1) : ids;
      usar.forEach((t) => { let g = del.filter((i) => i.textoId === t); if (modo === 'rapido') g = g.slice(0, 3); out.push(...g); });
    } else out.push(...barajar(del).slice(0, modo === 'rapido' ? 3 : 99));
  }
  return out.map((i) => i.id);
}


// Convierte el enunciado en párrafos y tablas reales (líneas con ' | ' = tabla; si el título dice barras o circular, agrega barras)
function rico(txt) {
  const L = String(txt).split(/\n/).map((x) => x.trim()).filter((x) => x && !/^%[\d, ]+$/.test(x));
  let h = '', i = 0;
  while (i < L.length) {
    if (L[i].includes('|')) {
      const filas = [];
      while (i < L.length && L[i].includes('|')) { filas.push(L[i].replace(/^\||\|$/g, '').split('|').map((c) => c.trim())); i++; }
      const graf = /barras|circular/i.test(L[i - filas.length - 1] || '');
      const num = (s) => parseFloat(String(s).replace(/\./g, '').replace(',', '.'));
      const col = graf ? 1 : -1, max = graf ? Math.max(...filas.slice(1).map((f) => num(f[1])).filter((n) => !isNaN(n)), 1) : 1;
      h += '<div class="tabla"><table><thead><tr>' + filas[0].map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
        filas.slice(1).map((f) => '<tr>' + f.map((c, k) => { const n = num(c); return '<td>' + esc(c) + (k === col && !isNaN(n) ? '<div class="bar"><i style="width:' + Math.min(100, Math.round(n / max * 100)) + '%"></i></div>' : '') + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>';
    } else { const cap = /^(Tabla|Gráfico|Grafico)\b/i.test(L[i]); h += cap ? '<p class="cap">' + esc(L[i]) + '</p>' : '<p>' + esc(L[i]) + '</p>'; i++; }
  }
  return h;
}

function inicio() {
  clearInterval(timer);
  const h = leer(KEY_H, []), ses = leer(KEY_S, null);
  let html = `<h1>Mide dónde estás hoy</h1>
  <p>Diagnóstico de práctica para el concurso de docentes y directivos docentes. Responde, mira tu resultado por componente y recibe una guía de qué repasar primero.</p>`;
  if (ses && ses.ids && ses.ids.length) html += `<div class="card"><b>Tienes un diagnóstico sin terminar</b> (${ROLES[ses.rol].n}, ${ses.resp.filter((x) => x != null).length} de ${ses.ids.length} respondidas).<div class="fila"><button id="cont">Continuar</button><button class="sec" id="desc">Descartar</button></div></div>`;
  html += `<h2>1. Elige tu empleo</h2><div class="roles">` + Object.keys(ROLES).map((r) => `<button class="rol" data-rol="${r}"><b>${ROLES[r].n}</b><small>${ROLES[r].d}</small></button>`).join('') + `</div>`;
  if (h.length) html += `<div class="fila"><button class="sec" id="hist">Ver mis resultados anteriores (${h.length})</button></div>`;
  html += `<div class="card mini">Las preguntas son originales de práctica, con casos inventados. Los niveles (Fuerte, En camino, Por reforzar) son una referencia de Aula Lista para organizar tu estudio, no puntajes oficiales de la CNSC.</div>`;
  $('#app').innerHTML = html;
  document.querySelectorAll('.rol').forEach((b) => b.onclick = () => modo(b.dataset.rol));
  if ($('#cont')) { $('#cont').onclick = () => { S = ses; pregunta(); }; $('#desc').onclick = () => { localStorage.removeItem(KEY_S); inicio(); }; }
  if ($('#hist')) $('#hist').onclick = historial;
}

function modo(rol) {
  const n = BANCOS[rol].items.length;
  $('#app').innerHTML = `<h1>${ROLES[rol].n}</h1><h2>2. Elige el tamaño</h2>
  <button class="rol" id="m-c"><b>Diagnóstico completo</b><small>${n} preguntas · unos ${Math.round(n * 1.4)} minutos · sin calculadora ni celular de apoyo</small></button><br>
  <button class="rol" id="m-r"><b>Diagnóstico rápido</b><small>12 preguntas · unos 15 minutos · para una primera idea</small></button>
  <div class="fila"><button class="sec" id="atras">Volver</button></div>`;
  $('#m-c').onclick = () => empezar(rol, 'completo'); $('#m-r').onclick = () => empezar(rol, 'rapido'); $('#atras').onclick = inicio;
}

function empezar(rol, m) {
  const ids = armar(rol, m);
  S = { rol, modo: m, ids, resp: ids.map(() => null), pos: 0, t0: Date.now(), seg: 0 };
  guardar(KEY_S, S); pregunta();
}

function pregunta() {
  const bank = BANCOS[S.rol], it = bank.items.find((i) => i.id === S.ids[S.pos]);
  const n = S.ids.length, resp = S.resp[S.pos], hechas = S.resp.filter((x) => x != null).length;
  let html = `<div class="mini">${ROLES[S.rol].n} · ${COMP[it.comp].n} · Pregunta ${S.pos + 1} de ${n} · <span id="reloj">${fmt(S.seg)}</span></div>
  <div class="barra"><i style="width:${Math.round(hechas / n * 100)}%"></i></div>`;
  if (it.textoId && bank.textos[it.textoId]) { const t = bank.textos[it.textoId]; html += `<div class="texto"><b>${esc(t.titulo)}</b>${String(t.texto).split(/\n\n+/).map((p) => `<p>${esc(p)}</p>`).join('')}</div>`; }
  html += `<div class="card enun">${rico(it.enunciado)}` + it.opciones.map((o, k) => `<button class="op ${resp === k ? 'sel' : ''}" data-k="${k}"><b>${LET[k]}.</b> ${esc(o)}</button>`).join('') + `</div>
  <div class="fila"><button class="sec" id="ant" ${S.pos === 0 ? 'disabled' : ''}>Anterior</button>` +
    (S.pos < n - 1 ? `<button id="sig">Siguiente</button>` : `<button id="fin">Terminar y ver resultado</button>`) + `<button class="sec" id="salir">Guardar y salir</button></div>`;
  $('#app').innerHTML = html;
  clearInterval(timer);
  timer = setInterval(() => { S.seg++; const r = $('#reloj'); if (r) r.textContent = fmt(S.seg); if (S.seg % 10 === 0) guardar(KEY_S, S); }, 1000);
  document.querySelectorAll('.op').forEach((b) => b.onclick = () => { S.resp[S.pos] = +b.dataset.k; guardar(KEY_S, S); pregunta(); });
  $('#ant').onclick = () => { S.pos--; guardar(KEY_S, S); pregunta(); };
  if ($('#sig')) $('#sig').onclick = () => { S.pos++; guardar(KEY_S, S); pregunta(); };
  if ($('#fin')) $('#fin').onclick = terminar;
  $('#salir').onclick = () => { guardar(KEY_S, S); inicio(); };
  window.scrollTo(0, 0);
}

function terminar() {
  const sin = S.resp.filter((x) => x == null).length;
  if (sin && !confirm(`Te faltan ${sin} preguntas sin responder. Cuentan como incorrectas. ¿Terminar de todos modos?`)) return;
  clearInterval(timer);
  const bank = BANCOS[S.rol], comps = {}; let ok = 0;
  S.ids.forEach((id, k) => { const it = bank.items.find((i) => i.id === id); comps[it.comp] = comps[it.comp] || { c: 0, n: 0 }; comps[it.comp].n++; if (S.resp[k] === it.correcta) { comps[it.comp].c++; ok++; } });
  const reg = { rol: S.rol, modo: S.modo, fecha: new Date().toISOString(), total: S.ids.length, ok, pct: Math.round(ok / S.ids.length * 100), comps, seg: S.seg, ids: S.ids, resp: S.resp };
  const h = leer(KEY_H, []); h.unshift(reg); guardar(KEY_H, h.slice(0, 20)); localStorage.removeItem(KEY_S);
  resultado(reg, h.length > 1 ? h.slice(1).find((x) => x.rol === reg.rol && x.modo === reg.modo) : null);
}

function resultado(r, prev) {
  const bank = BANCOS[r.rol], [nv, cl] = nivel(r.pct);
  let html = `<h1>Tu resultado · ${ROLES[r.rol].n}</h1>
  <div class="card"><div class="grande">${r.pct}%</div><p>${r.ok} de ${r.total} correctas · tiempo ${fmt(r.seg)} · <span class="nivel ${cl}">${nv}</span></p>` +
    (prev ? `<p class="mini">Tu intento anterior (${new Date(prev.fecha).toLocaleDateString('es-CO')}): ${prev.pct}% — ${r.pct >= prev.pct ? 'subiste o te mantuviste' : 'bajó'} ${Math.abs(r.pct - prev.pct)} puntos.</p>` : '') + `</div><h2>Por componente</h2>`;
  const ranking = [];
  ORDEN.forEach((c) => { const x = r.comps[c]; if (!x) return; const p = Math.round(x.c / x.n * 100), [n2, c2] = nivel(p); ranking.push([p, c]); html += `<div class="card"><b>${COMP[c].n}</b> <span class="nivel ${c2}">${n2}</span> · ${x.c}/${x.n} (${p}%)<div class="barra"><i style="width:${p}%"></i></div></div>`; });
  ranking.sort((a, b) => a[0] - b[0]);
  html += `<h2>Qué repasar primero</h2><div class="card"><ol>` + ranking.slice(0, 2).map(([p, c]) => `<li><b>${COMP[c].n}</b> (${p}%). ${COMP[c].tip}</li>`).join('') + `</ol><p class="mini">Cuando repases, vuelve a presentar el diagnóstico para ver si subes. Las preguntas de cada intento cambian de orden.</p></div>`;
  html += `<h2>Revisa tus respuestas</h2>`;
  r.ids.forEach((id, k) => {
    const it = bank.items.find((i) => i.id === id), v = r.resp[k], bien = v === it.correcta;
    html += `<details><summary>${bien ? '✅' : '❌'} ${k + 1}. ${esc(it.enunciado.slice(0, 90))}${it.enunciado.length > 90 ? '…' : ''}</summary>${rico(it.enunciado)}` +
      it.opciones.map((o, j) => `<div class="op ${j === it.correcta ? 'ok' : j === v ? 'mal' : ''}"><b>${LET[j]}.</b> ${esc(o)}${j === it.correcta ? ' ✔' : ''}${j === v && !bien ? ' (tu respuesta)' : ''}</div>`).join('') +
      `<p class="mini"><b>Por qué:</b> ${esc(it.explicacion)}</p></details>`;
  });
  html += `<div class="fila"><button id="imp">Guardar como PDF / imprimir</button><button class="sec" id="otra">Otro diagnóstico</button></div>
  <div class="card mini noimp">¿Quieres material de práctica con casos y soluciones? Escríbenos en la página de Facebook <b>Aula Lista</b>. No prometemos resultados: este diagnóstico solo te ayuda a organizar tu estudio.</div>`;
  $('#app').innerHTML = html; $('#imp').onclick = () => window.print(); $('#otra').onclick = inicio; window.scrollTo(0, 0);
}

function historial() {
  const h = leer(KEY_H, []);
  $('#app').innerHTML = `<h1>Mis resultados</h1><p class="mini">Se guardan solo en este dispositivo.</p>` + h.map((r, k) => { const [n, c] = nivel(r.pct); return `<div class="card"><b>${ROLES[r.rol].n}</b> · ${r.modo} · ${new Date(r.fecha).toLocaleDateString('es-CO')} — <b>${r.pct}%</b> <span class="nivel ${c}">${n}</span><div class="fila"><button class="sec" data-k="${k}">Ver detalle</button></div></div>`; }).join('') +
    `<div class="fila"><button class="sec" id="atras">Volver</button><button class="sec" id="borrar">Borrar historial</button></div>`;
  document.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => resultado(h[+b.dataset.k], null));
  $('#atras').onclick = inicio; $('#borrar').onclick = () => { if (confirm('¿Borrar todos tus resultados de este dispositivo?')) { localStorage.removeItem(KEY_H); inicio(); } };
}

inicio();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
