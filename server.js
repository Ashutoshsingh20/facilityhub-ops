import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { nanoid } from 'nanoid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_PATH = path.join(DATA_DIR, 'db.json');

function addDays(days) {
  return new Date(Date.now() + days * 86400000).toISOString();
}

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_PATH)) {
    const seed = {
      assets: [
        { id: nanoid(6), name: 'HVAC - Tower A', type: 'HVAC', location: 'Block A', status: 'operational', nextMaintenance: addDays(30) },
        { id: nanoid(6), name: 'Diesel Generator', type: 'Power', location: 'Basement', status: 'standby', nextMaintenance: addDays(14) }
      ],
      tickets: [
        { id: nanoid(6), title: 'Elevator vibration', severity: 'high', location: 'Tower B', status: 'open', createdAt: new Date().toISOString(), assetId: null, notes: 'Technician scheduled' }
      ],
      energyLogs: [
        { id: nanoid(6), site: 'Tower A', kwh: 1200, recordedAt: new Date().toISOString() }
      ]
    };
    fs.writeFileSync(DATA_PATH, JSON.stringify(seed, null, 2));
  }
}

function loadData() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_PATH, 'utf-8');
  return JSON.parse(raw);
}

function saveData(data) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
}

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'FacilityHub Ops', time: new Date().toISOString() });
});

app.get('/api/assets', (_req, res) => {
  const data = loadData();
  res.json(data.assets);
});

app.post('/api/assets', (req, res) => {
  const { name, type, location, status = 'operational' } = req.body;
  if (!name || !type || !location) return res.status(400).json({ error: 'name, type, location required' });
  const data = loadData();
  const asset = { id: nanoid(8), name, type, location, status, nextMaintenance: addDays(45) };
  data.assets.push(asset);
  saveData(data);
  res.status(201).json(asset);
});

app.get('/api/tickets', (_req, res) => {
  const data = loadData();
  res.json(data.tickets);
});

app.post('/api/tickets', (req, res) => {
  const { title, severity = 'medium', location, assetId, notes = '' } = req.body;
  if (!title || !location) return res.status(400).json({ error: 'title and location required' });
  const data = loadData();
  const ticket = { id: nanoid(8), title, severity, location, status: 'open', createdAt: new Date().toISOString(), assetId: assetId || null, notes };
  data.tickets.push(ticket);
  saveData(data);
  res.status(201).json(ticket);
});

app.post('/api/tickets/:id/close', (req, res) => {
  const { id } = req.params;
  const data = loadData();
  const ticket = data.tickets.find(t => t.id === id);
  if (!ticket) return res.status(404).json({ error: 'not found' });
  ticket.status = 'closed';
  ticket.closedAt = new Date().toISOString();
  saveData(data);
  res.json(ticket);
});

app.get('/api/energy/logs', (_req, res) => {
  const data = loadData();
  res.json(data.energyLogs);
});

app.post('/api/energy/logs', (req, res) => {
  const { site, kwh } = req.body;
  if (!site || typeof kwh !== 'number') return res.status(400).json({ error: 'site and numeric kwh required' });
  const data = loadData();
  const log = { id: nanoid(8), site, kwh, recordedAt: new Date().toISOString() };
  data.energyLogs.push(log);
  saveData(data);
  res.status(201).json(log);
});

app.get('/api/dashboard', (_req, res) => {
  const data = loadData();
  const openTickets = data.tickets.filter(t => t.status !== 'closed').length;
  const dueSoon = data.assets.filter(a => new Date(a.nextMaintenance) < new Date(Date.now() + 7 * 86400000)).length;
  const totalKwh = data.energyLogs.reduce((sum, l) => sum + (l.kwh || 0), 0);
  res.json({
    assets: data.assets.length,
    tickets: data.tickets.length,
    openTickets,
    maintenanceDueNext7Days: dueSoon,
    energyKwhRecorded: totalKwh
  });
});

app.get('/api/summary', (_req, res) => {
  const data = loadData();
  const bySite = data.energyLogs.reduce((acc, log) => {
    acc[log.site] = acc[log.site] || { kwh: 0, count: 0 };
    acc[log.site].kwh += log.kwh;
    acc[log.site].count += 1;
    return acc;
  }, {});
  res.json({ bySite });
});

// Serve SPA shell for non-API GETs
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  return next();
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`FacilityHub Ops listening on http://localhost:${port}`);
});
