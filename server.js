const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'results.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'taiwancaregpt';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize data file
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

function readResults() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeResults(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// ─── API Routes ───────────────────────────────────────────

// Submit a quiz result
app.post('/api/submit', (req, res) => {
  const { name, unit, role, scores, type, answers } = req.body;
  if (!scores || !type) return res.status(400).json({ error: '缺少必要欄位' });

  const results = readResults();
  const entry = {
    id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
    name: name?.trim() || '匿名',
    unit: unit?.trim() || '',
    role: role?.trim() || '',
    scores,
    type,
    answers: answers || {},
    timestamp: new Date().toISOString()
  };
  results.push(entry);
  writeResults(results);
  res.json({ success: true, id: entry.id });
});

// Auth check
function adminAuth(req, res, next) {
  const pw = req.headers['x-admin-password'] || req.query.password;
  if (pw !== ADMIN_PASSWORD) return res.status(401).json({ error: '密碼錯誤' });
  next();
}

// Get all results
app.get('/api/results', adminAuth, (req, res) => {
  const results = readResults();
  res.json(results);
});

// Get single result
app.get('/api/results/:id', adminAuth, (req, res) => {
  const results = readResults();
  const entry = results.find(r => r.id === req.params.id);
  if (!entry) return res.status(404).json({ error: '找不到該筆資料' });
  res.json(entry);
});

// Delete a result
app.delete('/api/results/:id', adminAuth, (req, res) => {
  let results = readResults();
  const before = results.length;
  results = results.filter(r => r.id !== req.params.id);
  if (results.length === before) return res.status(404).json({ error: '找不到該筆資料' });
  writeResults(results);
  res.json({ success: true });
});

// Clear all results
app.delete('/api/results', adminAuth, (req, res) => {
  writeResults([]);
  res.json({ success: true });
});

// Export CSV
app.get('/api/export', adminAuth, (req, res) => {
  const results = readResults();
  const dims = ['vision', 'decisive', 'comm', 'empathy', 'exec', 'inspire'];
  const dimNames = ['願景力', '決斷力', '溝通力', '同理心', '執行力', '激勵力'];

  const header = ['編號', '姓名', '單位', '職稱', '領導類型', ...dimNames, '測驗時間'].join(',');
  const rows = results.map((r, i) =>
    [
      i + 1,
      `"${r.name}"`,
      `"${r.unit}"`,
      `"${r.role}"`,
      `"${r.type?.name || ''}"`,
      ...dims.map(k => r.scores?.[k] ?? ''),
      `"${new Date(r.timestamp).toLocaleString('zh-TW')}"`
    ].join(',')
  );

  const csv = '\uFEFF' + [header, ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="leadership_results.csv"');
  res.send(csv);
});

// Serve admin page
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.listen(PORT, () => {
  console.log(`✅ 伺服器運行中 → http://localhost:${PORT}`);
  console.log(`🔒 管理後台   → http://localhost:${PORT}/admin`);
  console.log(`🔑 管理密碼   → ${ADMIN_PASSWORD}`);
});
