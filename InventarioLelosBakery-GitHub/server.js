// InventarioLelosBakery - servidor (Node.js + Express)
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

// Modo abierto (local): sin clave, cualquiera que abra el link puede ver y editar
const OPEN = process.argv.includes('--open');

const PORT = process.env.PORT || 3000;
const LEGACY_DATA_DIR = path.join(__dirname, 'data');
const DATA_DIR = process.env.INVENTORY_DATA_DIR || (process.platform === 'win32'
  ? path.join(process.env.LOCALAPPDATA || os.homedir(), 'InventarioLelosBakery', 'data')
  : LEGACY_DATA_DIR);
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SECRET_FILE = path.join(DATA_DIR, 'secret.key');

// Migrate existing local data (including the previous app folder name) into
// the persistent Windows user-data directory the first time this version runs.
if (path.resolve(DATA_DIR) !== path.resolve(LEGACY_DATA_DIR) && !fs.existsSync(DB_FILE)) {
  const legacyDirs = [
    LEGACY_DATA_DIR,
    path.join(__dirname, '..', 'InventarioLelosBakery', 'data'),
    path.join(__dirname, '..', 'InventoryLelosBeakery', 'data'),
    path.join(__dirname, '..', 'InventoryLelosBeakery-actualizado', 'data')
  ];
  const oldDir = legacyDirs.find(dir => fs.existsSync(path.join(dir, 'db.json')));
  if (oldDir) {
    fs.copyFileSync(path.join(oldDir, 'db.json'), DB_FILE);
    if (fs.existsSync(path.join(oldDir, 'secret.key'))) fs.copyFileSync(path.join(oldDir, 'secret.key'), SECRET_FILE);
    console.log('Datos anteriores migrados desde: ' + oldDir);
  }
}

// Clave para firmar las sesiones: se crea sola la primera vez
let SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  if (fs.existsSync(SECRET_FILE)) SECRET = fs.readFileSync(SECRET_FILE, 'utf8');
  else {
    SECRET = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(SECRET_FILE, SECRET, { mode: 0o600 });
  }
}

// "Base de datos" en un archivo JSON (suficiente para una pastelería)
const BACKUP_FILE = DB_FILE + '.bak';
let db = { users: [], products: [] };
if (fs.existsSync(DB_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch (e) {
    if (!fs.existsSync(BACKUP_FILE)) throw e;
    db = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf8'));
    console.error('Se recuperó la base de datos desde la copia de respaldo.');
  }
}
function save() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, BACKUP_FILE);
  fs.renameSync(tmp, DB_FILE);
}

const app = express();
app.set('trust proxy', 1); // necesario detrás de Render/Railway
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_HASH = bcrypt.hashSync('no-existe', 10);
// La clave se configura en el entorno del servidor y se valida mediante bcrypt.
if (!process.env.APP_PASSWORD) throw new Error('Configura la variable APP_PASSWORD antes de iniciar.');
const APP_PASSWORD_HASH = bcrypt.hashSync(process.env.APP_PASSWORD, 10);
const clean = (t, n) => String(t == null ? '' : t).trim().slice(0, n);
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, date: u.date });

// Límite simple de intentos de ingreso (10 cada 15 minutos por IP y correo)
const attempts = new Map();
function tooMany(key) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter(t => now - t < 15 * 60 * 1000);
  attempts.set(key, list);
  return list.length >= 10;
}

function setSession(res, user) {
  const token = jwt.sign({ id: user.id, name: user.name, role: user.role, visitor: !!user.visitor }, SECRET, { expiresIn: '8h' });
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 3600 * 1000
  });
}

function auth(req, res, next) {
  if (OPEN) {
    req.user = { id: 'local', name: 'Equipo Lelos', email: '', role: 'Administrador' };
    return next();
  }
  try {
    const claims = jwt.verify(req.cookies.token, SECRET);
    const { id } = claims;
    const user = db.users.find(u => u.id === id);
    if (user) req.user = user;
    else if (claims.visitor && claims.name) req.user = { id, name: claims.name, email: '', role: claims.role || 'Administrador' };
    else throw new Error('x');
    next();
  } catch (e) {
    res.status(401).json({ error: 'Sesión no válida' });
  }
}
function adminOnly(req, res, next) {
  if (req.user.role !== 'Administrador') return res.status(403).json({ error: 'Solo el administrador puede hacer esto' });
  next();
}

// ---------- Sesión ----------
app.post('/api/login', async (req, res) => {
  const name = clean(req.body.name, 60), password = String(req.body.password || '');
  const key = req.ip;
  if (tooMany(key)) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
  const ok = await bcrypt.compare(password, APP_PASSWORD_HASH);
  if (!name || !ok) {
    attempts.get(key).push(Date.now());
    return res.status(401).json({ error: 'Nombre o clave incorrectos' });
  }
  // Todos los nombres que ingresan con la clave compartida tienen permisos completos.
  const user = { id: crypto.randomUUID(), name, role: 'Administrador', visitor: true };
  setSession(res, user);
  res.json(publicUser(user));
});

app.post('/api/logout', (req, res) => { res.clearCookie('token'); res.json({ ok: true }); });
app.get('/api/me', auth, (req, res) => res.json(publicUser(req.user)));

// ---------- Productos ----------
app.get('/api/products', auth, (req, res) => res.json(db.products));

app.post('/api/products', auth, (req, res) => {
  const b = req.body;
  const p = {
    id: crypto.randomUUID(),
    code: clean(b.code, 30), name: clean(b.name, 80), cat: clean(b.cat, 40), unit: clean(b.unit, 12) || 'und',
    stock: Math.max(0, Math.floor(+b.stock || 0)), min: Math.max(0, Math.floor(+b.min || 0)),
    img: typeof b.img === 'string' && b.img.startsWith('data:image/') && b.img.length < 200000 ? b.img : '',
    date: Date.now()
  };
  if (!p.code || !p.name || !p.cat) return res.status(400).json({ error: 'Completa código, descripción y categoría' });
  if (db.products.some(x => x.code === p.code)) return res.status(400).json({ error: 'Ese código ya existe' });
  db.products.unshift(p);
  save();
  res.json(p);
});

app.put('/api/products/:id', auth, (req, res) => {
  const p = db.products.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Producto no encontrado' });
  const b = req.body;
  const code = clean(b.code, 30), name = clean(b.name, 80), cat = clean(b.cat, 40);
  if (!code || !name || !cat) return res.status(400).json({ error: 'Completa código, descripción y categoría' });
  if (db.products.some(x => x.id !== p.id && x.code === code)) return res.status(400).json({ error: 'Ese código ya existe' });
  p.code = code; p.name = name; p.cat = cat; p.unit = clean(b.unit, 12) || p.unit || 'und';
  p.min = Math.max(0, Math.floor(+b.min || 0));
  if (b.stock !== undefined) p.stock = Math.max(0, Math.floor(+b.stock || 0));
  if (typeof b.img === 'string' && b.img.startsWith('data:image/') && b.img.length < 200000) p.img = b.img;
  else if (b.clearImg) p.img = '';
  save(); res.json(p);
});

app.post('/api/products/:id/move', auth, (req, res) => {
  const p = db.products.find(x => x.id === req.params.id);
  const d = Math.trunc(+req.body.delta);
  if (!p) return res.status(404).json({ error: 'Producto no encontrado' });
  if (!d || Math.abs(d) > 100000) return res.status(400).json({ error: 'Cantidad no válida' });
  if (p.stock + d < 0) return res.status(400).json({ error: 'No hay suficiente stock' });
  p.stock += d;
  save();
  res.json(p);
});

app.delete('/api/products/:id', auth, (req, res) => {
  db.products = db.products.filter(x => x.id !== req.params.id);
  save();
  res.json({ ok: true });
});

// ---------- Usuarios (solo administrador) ----------
app.get('/api/users', auth, adminOnly, (req, res) => res.json(db.users.map(publicUser)));

app.post('/api/users', auth, adminOnly, async (req, res) => {
  const name = clean(req.body.name, 60), email = clean(req.body.email, 100).toLowerCase(), password = String(req.body.password || '');
  const role = req.body.role === 'Administrador' ? 'Administrador' : 'Empleado';
  if (!name || !EMAIL_RE.test(email)) return res.status(400).json({ error: 'Escribe un nombre y un correo válido' });
  if (password.length < 8) return res.status(400).json({ error: 'La clave debe tener mínimo 8 caracteres' });
  if (db.users.some(u => u.email === email)) return res.status(400).json({ error: 'Ese correo ya está registrado' });
  const user = { id: crypto.randomUUID(), name, email, role, hash: await bcrypt.hash(password, 10), date: Date.now() };
  db.users.push(user);
  save();
  res.json(publicUser(user));
});

app.delete('/api/users/:id', auth, adminOnly, (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ error: 'No puedes eliminar tu propio usuario' });
  db.users = db.users.filter(u => u.id !== req.params.id);
  save();
  res.json({ ok: true });
});

app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Error del servidor' }); });

app.listen(PORT, () => {
  console.log('InventarioLelosBakery listo' + (OPEN ? ' (modo abierto, sin clave)' : ' (con inicio de sesión)'));
  console.log('  En este computador:  http://localhost:' + PORT);
  Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal)
    .forEach(i => console.log('  En el celular/otros PC (mismo WiFi):  http://' + i.address + ':' + PORT));
});
