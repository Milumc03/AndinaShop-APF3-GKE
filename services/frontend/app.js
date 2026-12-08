'use strict';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const money = (n) => 'S/ ' + Number(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cliente = localStorage.getItem('andina-cliente') || (() => { const id = 'cli-' + crypto.randomUUID().slice(0, 8); localStorage.setItem('andina-cliente', id); return id; })();
const S = { productos: [], cat: '', q: '', sort: '', carrito: [] };
const api = async (url, opt) => { const r = await fetch(url, opt); return { s: r.status, d: await r.json().catch(() => ({})) }; };

function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2200); }

async function cargarCatalogo() {
  $('#grid').innerHTML = '<div class="skeleton"></div>'.repeat(8);
  const r = await api('/api/catalogo/productos');
  if (r.s !== 200) { $('#grid').innerHTML = ''; $('#empty').hidden = false; $('#empty').textContent = 'El catálogo no está disponible por ahora. Intenta de nuevo en unos minutos.'; return; }
  S.productos = r.d; render();
}
function filtrados() {
  let l = S.productos.filter((p) => (!S.cat || (S.cat === 'oferta' ? p.antes : p.categoria === S.cat)) && (!S.q || (p.nombre + ' ' + (p.descripcion || '')).toLowerCase().includes(S.q)));
  if (S.sort === 'asc') l.sort((a, b) => a.precio - b.precio); if (S.sort === 'desc') l.sort((a, b) => b.precio - a.precio); if (S.sort === 'az') l.sort((a, b) => a.nombre.localeCompare(b.nombre));
  return l;
}
function render() {
  const l = filtrados();
  $('#grid').innerHTML = l.map((p) => {
    const dscto = p.antes ? Math.round((1 - p.precio / p.antes) * 100) : 0;
    const badge = dscto ? `<span class="badge">-${dscto}%</span>` : p.etiqueta === 'Nuevo' ? '<span class="badge new">Nuevo</span>' : p.etiqueta ? `<span class="badge top">${esc(p.etiqueta)}</span>` : '';
    return `<article class="card"><div class="thumb">${badge}<img loading="lazy" src="${esc(p.imagen)}" alt="${esc(p.nombre)}" width="400" height="400"></div>
    <div class="info"><span class="cat">${esc(p.categoria)}</span><div class="name">${esc(p.nombre)}</div><p class="desc">${esc(p.descripcion)}</p>
    <div class="price"><b>${money(p.precio)}</b>${p.antes ? `<s>${money(p.antes)}</s>` : ''}</div><button class="add" data-sku="${esc(p.sku)}">Agregar al carrito</button></div></article>`;
  }).join('');
  $('#empty').hidden = l.length > 0; $('#empty').textContent = 'No encontramos productos con ese criterio.';
  $('#resCount').textContent = `${l.length} producto${l.length === 1 ? '' : 's'}`;
  $('#listTitle').textContent = { '': 'Todos los productos', moda: 'Moda', hogar: 'Hogar', tecnologia: 'Tecnología', oferta: 'Ofertas' }[S.cat] || 'Productos';
  $$('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.cat === S.cat));
}

async function refrescarCarrito() {
  const r = await api(`/api/carrito/${cliente}`);
  S.carrito = r.s === 200 ? r.d.items : [];
  const n = S.carrito.reduce((a, i) => a + i.cantidad, 0); $('#cartCount').textContent = n;
  const body = $('#cartBody');
  if (!S.carrito.length) body.innerHTML = '<div class="cart-empty">Tu carrito está vacío.<br>Agrega productos para comenzar.</div>';
  else body.innerHTML = S.carrito.map((i) => { const p = S.productos.find((x) => x.sku === i.sku) || {}; return `<div class="line"><img src="${esc(p.imagen)}" alt=""><div><div class="t">${esc(p.nombre || i.sku)}</div><div class="p">${money(i.precio)} c/u</div><div class="qty"><button data-d="-1" data-sku="${esc(i.sku)}" aria-label="Quitar uno">−</button><span>${i.cantidad}</span><button data-d="1" data-sku="${esc(i.sku)}" aria-label="Agregar uno">+</button></div></div><b>${money(i.precio * i.cantidad)}</b></div>`; }).join('');
  const sub = S.carrito.reduce((a, i) => a + i.precio * i.cantidad, 0);
  $('#subtotal').textContent = money(sub); $('#envio').textContent = sub >= 199 || !sub ? (sub ? 'Gratis' : 'Gratis desde S/ 199') : 'Se calcula al pagar';
  $('#checkout').disabled = !S.carrito.length;
}
async function cambiar(sku, delta) {
  const p = S.productos.find((x) => x.sku === sku); if (!p) return;
  if (delta > 0) { await api(`/api/carrito/${cliente}/items`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sku, cantidad: 1, precio: Number(p.precio) }) }); }
  else { // el servicio solo suma; para restar se reconstruye el carrito
    const items = S.carrito.map((i) => ({ ...i, cantidad: i.sku === sku ? i.cantidad - 1 : i.cantidad })).filter((i) => i.cantidad > 0);
    await api(`/api/carrito/${cliente}`, { method: 'DELETE' });
    for (const i of items) await api(`/api/carrito/${cliente}/items`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(i) });
  }
  await refrescarCarrito();
}
function abrir(v) { $('#drawer').classList.toggle('open', v); $('#drawer').setAttribute('aria-hidden', String(!v)); $('#overlay').hidden = !v; document.body.style.overflow = v ? 'hidden' : ''; }
function modal(ok, titulo, texto) { $('.modal-box').classList.toggle('bad', !ok); $('.ok').textContent = ok ? '✓' : '!'; $('#mTitle').textContent = titulo; $('#mText').textContent = texto; $('#modal').hidden = false; }

async function comprar() {
  const btn = $('#checkout'), msg = $('#checkMsg'); btn.disabled = true; btn.textContent = 'Procesando pago...'; msg.textContent = ''; msg.className = 'note';
  const email = $('#email').value.trim();
  const r = await api('/api/ordenes', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ clienteId: cliente, email: email || undefined }) });
  btn.textContent = 'Finalizar compra';
  if (r.s === 201) { await api(`/api/carrito/${cliente}`, { method: 'DELETE' }); await refrescarCarrito(); abrir(false); modal(true, '¡Compra confirmada!', `Orden ${r.d.id}. Total ${money(r.d.total)}.${email ? ' Te enviamos la confirmación a ' + email + '.' : ''}`); }
  else if (r.s === 402) { btn.disabled = false; modal(false, 'Pago rechazado', 'Tu pago no fue aprobado. Revisa tu medio de pago e inténtalo nuevamente.'); }
  else { btn.disabled = false; msg.className = 'note err'; msg.textContent = 'No pudimos completar la compra por un problema temporal. Tu carrito se conserva; intenta de nuevo.'; }
}

document.addEventListener('click', async (e) => {
  const add = e.target.closest('.add'); if (add) { add.disabled = true; await cambiar(add.dataset.sku, 1); add.disabled = false; toast('Producto agregado al carrito'); return; }
  const q = e.target.closest('.qty button'); if (q) { await cambiar(q.dataset.sku, Number(q.dataset.d)); return; }
  const c = e.target.closest('[data-cat]'); if (c) { S.cat = c.dataset.cat; render(); if (c.closest('.cat-grid')) $('#catalogo').scrollIntoView({ behavior: 'smooth' }); }
});
$('#openCart').onclick = () => { abrir(true); refrescarCarrito(); }; $('#closeCart').onclick = () => abrir(false); $('#overlay').onclick = () => abrir(false);
$('#checkout').onclick = comprar; $('#mClose').onclick = () => { $('#modal').hidden = true; };
$('#sort').onchange = (e) => { S.sort = e.target.value; render(); };
$('#searchForm').onsubmit = (e) => { e.preventDefault(); S.q = $('#q').value.trim().toLowerCase(); render(); $('#catalogo').scrollIntoView({ behavior: 'smooth' }); };
$('#nl').onsubmit = (e) => { e.preventDefault(); e.target.reset(); toast('¡Gracias por suscribirte!'); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { abrir(false); $('#modal').hidden = true; } });
cargarCatalogo().then(refrescarCarrito);
