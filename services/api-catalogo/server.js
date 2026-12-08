'use strict';
const { createApp, listen, log } = require('./common');
const SEED = [
 {
  "sku": "SKU-001",
  "nombre": "Polo Pima Clásico",
  "categoria": "moda",
  "precio": 59.9,
  "antes": null,
  "descripcion": "Algodón pima peruano, corte regular y cuello polo.",
  "etiqueta": "Top",
  "imagen": "/img/polo-pima.svg"
 },
 {
  "sku": "SKU-002",
  "nombre": "Casaca Denim Urbana",
  "categoria": "moda",
  "precio": 189.9,
  "antes": 249.9,
  "descripcion": "Casaca de mezclilla con bolsillos frontales.",
  "etiqueta": null,
  "imagen": "/img/casaca-denim.svg"
 },
 {
  "sku": "SKU-003",
  "nombre": "Jean Slim Azul",
  "categoria": "moda",
  "precio": 129.9,
  "antes": null,
  "descripcion": "Denim elástico de tiro medio y ajuste slim.",
  "etiqueta": null,
  "imagen": "/img/jean-slim.svg"
 },
 {
  "sku": "SKU-004",
  "nombre": "Zapatillas Urban Run",
  "categoria": "moda",
  "precio": 249.9,
  "antes": 329.9,
  "descripcion": "Suela ligera con amortiguación para el día a día.",
  "etiqueta": null,
  "imagen": "/img/zapatillas-urban.svg"
 },
 {
  "sku": "SKU-005",
  "nombre": "Mochila Andina 25 L",
  "categoria": "moda",
  "precio": 119.9,
  "antes": null,
  "descripcion": "Resistente al agua, con bolsillo para laptop.",
  "etiqueta": "Nuevo",
  "imagen": "/img/mochila-andina.svg"
 },
 {
  "sku": "SKU-006",
  "nombre": "Vestido Floral Verano",
  "categoria": "moda",
  "precio": 139.9,
  "antes": 179.9,
  "descripcion": "Tela fresca con estampado floral y corte en A.",
  "etiqueta": null,
  "imagen": "/img/vestido-floral.svg"
 },
 {
  "sku": "SKU-007",
  "nombre": "Gorra Trucker",
  "categoria": "moda",
  "precio": 49.9,
  "antes": null,
  "descripcion": "Ajuste regulable y malla posterior transpirable.",
  "etiqueta": null,
  "imagen": "/img/gorra-trucker.svg"
 },
 {
  "sku": "SKU-008",
  "nombre": "Bufanda de Alpaca",
  "categoria": "moda",
  "precio": 99.9,
  "antes": null,
  "descripcion": "Tejido suave de alpaca con flecos artesanales.",
  "etiqueta": "Top",
  "imagen": "/img/bufanda-alpaca.svg"
 },
 {
  "sku": "SKU-009",
  "nombre": "Lámpara de Mesa Nórdica",
  "categoria": "hogar",
  "precio": 149.9,
  "antes": null,
  "descripcion": "Luz cálida regulable con base metálica.",
  "etiqueta": null,
  "imagen": "/img/lampara-nordica.svg"
 },
 {
  "sku": "SKU-010",
  "nombre": "Set de Cojines x2",
  "categoria": "hogar",
  "precio": 69.9,
  "antes": 89.9,
  "descripcion": "Fundas lavables con relleno hipoalergénico.",
  "etiqueta": null,
  "imagen": "/img/cojines-set.svg"
 },
 {
  "sku": "SKU-011",
  "nombre": "Sábanas 2 Plazas",
  "categoria": "hogar",
  "precio": 159.9,
  "antes": null,
  "descripcion": "Juego de 4 piezas en algodón de 200 hilos.",
  "etiqueta": null,
  "imagen": "/img/sabanas-2p.svg"
 },
 {
  "sku": "SKU-012",
  "nombre": "Olla Antiadherente 24 cm",
  "categoria": "hogar",
  "precio": 89.9,
  "antes": 119.9,
  "descripcion": "Apta para cocina a gas, eléctrica e inducción.",
  "etiqueta": null,
  "imagen": "/img/olla-24.svg"
 },
 {
  "sku": "SKU-013",
  "nombre": "Set de Tazas de Cerámica x4",
  "categoria": "hogar",
  "precio": 79.9,
  "antes": null,
  "descripcion": "Cerámica esmaltada, aptas para microondas.",
  "etiqueta": "Nuevo",
  "imagen": "/img/tazas-ceramica.svg"
 },
 {
  "sku": "SKU-014",
  "nombre": "Cafetera Express",
  "categoria": "hogar",
  "precio": 399.9,
  "antes": 499.9,
  "descripcion": "Presión de 15 bares y vaporizador de leche.",
  "etiqueta": "Top",
  "imagen": "/img/cafetera-express.svg"
 },
 {
  "sku": "SKU-015",
  "nombre": "Florero Cerámico",
  "categoria": "hogar",
  "precio": 59.9,
  "antes": null,
  "descripcion": "Pieza artesanal esmaltada en azul cobalto.",
  "etiqueta": null,
  "imagen": "/img/florero-ceramico.svg"
 },
 {
  "sku": "SKU-016",
  "nombre": "Reloj de Pared Minimal",
  "categoria": "hogar",
  "precio": 84.9,
  "antes": null,
  "descripcion": "Mecanismo silencioso y diseño de 30 cm.",
  "etiqueta": null,
  "imagen": "/img/reloj-minimal.svg"
 },
 {
  "sku": "SKU-017",
  "nombre": "Audífonos Bluetooth Pro",
  "categoria": "tecnologia",
  "precio": 299.9,
  "antes": 399.9,
  "descripcion": "Cancelación de ruido y 30 horas de batería.",
  "etiqueta": "Top",
  "imagen": "/img/audifonos-pro.svg"
 },
 {
  "sku": "SKU-018",
  "nombre": "Smartwatch Fit 5",
  "categoria": "tecnologia",
  "precio": 349.9,
  "antes": null,
  "descripcion": "Monitor de ritmo cardíaco, GPS y resistencia al agua.",
  "etiqueta": "Nuevo",
  "imagen": "/img/smartwatch-fit.svg"
 },
 {
  "sku": "SKU-019",
  "nombre": "Laptop Slim 14\"",
  "categoria": "tecnologia",
  "precio": 2899.0,
  "antes": 3299.0,
  "descripcion": "Procesador de 12.ª gen, 16 GB RAM y SSD de 512 GB.",
  "etiqueta": null,
  "imagen": "/img/laptop-slim.svg"
 },
 {
  "sku": "SKU-020",
  "nombre": "Smartphone Nova 6",
  "categoria": "tecnologia",
  "precio": 1299.0,
  "antes": null,
  "descripcion": "Pantalla OLED de 6,5\", 128 GB y cámara de 50 MP.",
  "etiqueta": "Nuevo",
  "imagen": "/img/smartphone-nova.svg"
 },
 {
  "sku": "SKU-021",
  "nombre": "Parlante Portátil",
  "categoria": "tecnologia",
  "precio": 179.9,
  "antes": 229.9,
  "descripcion": "Sonido 360°, resistente a salpicaduras.",
  "etiqueta": null,
  "imagen": "/img/parlante-portatil.svg"
 },
 {
  "sku": "SKU-022",
  "nombre": "Teclado Mecánico",
  "categoria": "tecnologia",
  "precio": 229.9,
  "antes": null,
  "descripcion": "Switches táctiles y retroiluminación LED.",
  "etiqueta": null,
  "imagen": "/img/teclado-mecanico.svg"
 },
 {
  "sku": "SKU-023",
  "nombre": "Mouse Inalámbrico",
  "categoria": "tecnologia",
  "precio": 89.9,
  "antes": null,
  "descripcion": "Sensor de 3 200 DPI y receptor USB compacto.",
  "etiqueta": null,
  "imagen": "/img/mouse-inalambrico.svg"
 },
 {
  "sku": "SKU-024",
  "nombre": "Cámara de Acción 4K",
  "categoria": "tecnologia",
  "precio": 459.9,
  "antes": 579.9,
  "descripcion": "Video 4K a 60 fps con estabilización.",
  "etiqueta": null,
  "imagen": "/img/camara-4k.svg"
 }
];
let pool = null;
async function initDb() {
  if (!process.env.DB_HOST) { log('warn', 'DB_HOST no definido: catálogo en memoria (solo desarrollo)'); return; }
  const { Pool } = require('pg');
  pool = new Pool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 5432), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME || 'catalogo', max: 10, connectionTimeoutMillis: 3000 });
  await pool.query('CREATE TABLE IF NOT EXISTS productos (sku text PRIMARY KEY, nombre text, categoria text, precio numeric(10,2), imagen text)');
  await pool.query('ALTER TABLE productos ADD COLUMN IF NOT EXISTS descripcion text, ADD COLUMN IF NOT EXISTS etiqueta text, ADD COLUMN IF NOT EXISTS antes numeric(10,2)');
  for (const p of SEED) await pool.query('INSERT INTO productos(sku,nombre,categoria,precio,imagen,descripcion,etiqueta,antes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (sku) DO UPDATE SET nombre=EXCLUDED.nombre,categoria=EXCLUDED.categoria,precio=EXCLUDED.precio,imagen=EXCLUDED.imagen,descripcion=EXCLUDED.descripcion,etiqueta=EXCLUDED.etiqueta,antes=EXCLUDED.antes', [p.sku, p.nombre, p.categoria, p.precio, p.imagen, p.descripcion, p.etiqueta, p.antes]);
}
const app = createApp(async () => { if (pool) await pool.query('SELECT 1'); return true; });
app.get('/api/catalogo/productos', async (req, res) => {
  const { categoria, q } = req.query;
  try {
    if (pool) {
      const { rows } = await pool.query('SELECT * FROM productos WHERE ($1::text IS NULL OR categoria=$1) AND ($2::text IS NULL OR nombre ILIKE $3) ORDER BY sku', [categoria || null, q || null, `%${q || ''}%`]);
      return res.json(rows);
    }
    res.json(SEED.filter((p) => (!categoria || p.categoria === categoria) && (!q || p.nombre.toLowerCase().includes(String(q).toLowerCase()))));
  } catch (e) { log('error', 'consulta fallida', { err: e.message }); res.status(503).json({ error: 'catalogo_no_disponible' }); }
});
app.get('/api/catalogo/productos/:sku', async (req, res) => {
  try {
    const p = pool ? (await pool.query('SELECT * FROM productos WHERE sku=$1', [req.params.sku])).rows[0] : SEED.find((x) => x.sku === req.params.sku);
    p ? res.json(p) : res.status(404).json({ error: 'no_encontrado' });
  } catch (e) { res.status(503).json({ error: 'catalogo_no_disponible' }); }
});
initDb().then(() => listen(app, 'api-catalogo')).catch((e) => { log('error', 'inicio fallido', { err: e.message }); process.exit(1); });
