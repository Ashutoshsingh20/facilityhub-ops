const $ = (sel) => document.querySelector(sel);
const api = (path, options = {}) => fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options }).then(r => r.json());

const dashEl = $('#dashboard');
const healthEl = $('#health');
const assetList = $('#asset-list');
const ticketList = $('#ticket-list');
const energyList = $('#energy-list');

async function loadHealth() {
  const h = await api('/api/health');
  healthEl.textContent = `online · ${new Date(h.time).toLocaleTimeString()}`;
}

function renderMetric(label, value) {
  const div = document.createElement('div');
  div.className = 'metric';
  div.innerHTML = `<div class="label">${label}</div><div class="value">${value}</div>`;
  return div;
}

async function loadDashboard() {
  const data = await api('/api/dashboard');
  dashEl.innerHTML = '';
  dashEl.append(
    renderMetric('Assets', data.assets),
    renderMetric('Tickets', data.tickets),
    renderMetric('Open', data.openTickets),
    renderMetric('Due (7d)', data.maintenanceDueNext7Days),
    renderMetric('Energy kWh', data.energyKwhRecorded)
  );
}

function renderList(listEl, items, formatter) {
  listEl.innerHTML = '';
  if (!items.length) {
    const li = document.createElement('li');
    li.textContent = 'Nothing here yet.';
    listEl.append(li);
    return;
  }
  items.forEach(item => listEl.append(formatter(item)));
}

function assetRow(asset) {
  const li = document.createElement('li');
  li.innerHTML = `<strong>${asset.name}</strong>
    <div class="meta">${asset.type} · ${asset.location} · status: ${asset.status}</div>
    <div class="meta">Next maintenance: ${new Date(asset.nextMaintenance).toLocaleDateString()}</div>`;
  return li;
}

function ticketRow(ticket) {
  const li = document.createElement('li');
  li.innerHTML = `<strong>${ticket.title}</strong>
    <div class="meta">${ticket.severity.toUpperCase()} · ${ticket.location} · status: ${ticket.status}</div>
    <div class="meta">Opened ${new Date(ticket.createdAt).toLocaleString()}</div>`;
  if (ticket.assetId) li.innerHTML += `<div class="meta">Asset: ${ticket.assetId}</div>`;
  if (ticket.status !== 'closed') {
    const btn = document.createElement('button');
    btn.textContent = 'Close';
    btn.className = 'ghost';
    btn.onclick = async () => { await api(`/api/tickets/${ticket.id}/close`, { method: 'POST' }); refreshAll(); };
    li.append(btn);
  }
  return li;
}

function energyRow(log) {
  const li = document.createElement('li');
  li.innerHTML = `<strong>${log.site}</strong>
    <div class="meta">${log.kwh} kWh · ${new Date(log.recordedAt).toLocaleString()}</div>`;
  return li;
}

async function refreshAssets() {
  const assets = await api('/api/assets');
  renderList(assetList, assets, assetRow);
}

async function refreshTickets() {
  const tickets = await api('/api/tickets');
  renderList(ticketList, tickets, ticketRow);
}

async function refreshEnergy() {
  const logs = await api('/api/energy/logs');
  renderList(energyList, logs, energyRow);
}

async function refreshAll() {
  await Promise.all([loadDashboard(), refreshAssets(), refreshTickets(), refreshEnergy(), loadHealth()]);
}

$('#asset-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  data.kwh && (data.kwh = Number(data.kwh));
  await api('/api/assets', { method: 'POST', body: JSON.stringify(data) });
  e.target.reset();
  refreshAll();
});

$('#ticket-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  await api('/api/tickets', { method: 'POST', body: JSON.stringify(data) });
  e.target.reset();
  refreshAll();
});

$('#energy-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  data.kwh = Number(data.kwh);
  await api('/api/energy/logs', { method: 'POST', body: JSON.stringify(data) });
  e.target.reset();
  refreshAll();
});

$('#refresh-assets').onclick = refreshAssets;
$('#refresh-tickets').onclick = refreshTickets;
$('#refresh-energy').onclick = refreshEnergy;

refreshAll();
