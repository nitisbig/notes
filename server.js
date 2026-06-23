const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3456;
const NOTES_DIR = __dirname;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Security: resolve and validate a filename stays inside NOTES_DIR ---
function safePath(filename) {
  const resolved = path.resolve(NOTES_DIR, filename);
  if (!resolved.startsWith(NOTES_DIR)) {
    throw new Error('Path traversal detected');
  }
  return resolved;
}

// --- List all .md files ---
app.get('/api/files', (_req, res) => {
  try {
    const files = fs.readdirSync(NOTES_DIR)
      .filter(f => f.endsWith('.md'))
      .map(f => {
        const stat = fs.statSync(path.join(NOTES_DIR, f));
        return {
          name: f,
          size: stat.size,
          modified: stat.mtime.toISOString()
        };
      })
      .sort((a, b) => b.modified.localeCompare(a.modified));
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Read a single file ---
app.get('/api/file', (req, res) => {
  try {
    const filepath = safePath(req.query.name);
    if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'File not found' });
    const content = fs.readFileSync(filepath, 'utf-8');
    const stat = fs.statSync(filepath);
    res.json({
      name: req.query.name,
      content,
      size: stat.size,
      modified: stat.mtime.toISOString()
    });
  } catch (err) {
    if (err.message === 'Path traversal detected') return res.status(403).json({ error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// --- Create or update a file ---
app.post('/api/file', (req, res) => {
  try {
    const { name, content } = req.body;
    if (!name || !name.endsWith('.md')) {
      return res.status(400).json({ error: 'Filename must end with .md' });
    }
    const filepath = safePath(name);
    fs.writeFileSync(filepath, content, 'utf-8');
    const stat = fs.statSync(filepath);
    res.json({ name, size: stat.size, modified: stat.mtime.toISOString(), saved: true });
  } catch (err) {
    if (err.message === 'Path traversal detected') return res.status(403).json({ error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// --- Delete a file ---
app.delete('/api/file', (req, res) => {
  try {
    const filepath = safePath(req.body.name);
    if (!fs.existsSync(filepath)) return res.status(404).json({ error: 'File not found' });
    fs.unlinkSync(filepath);
    res.json({ deleted: true, name: req.body.name });
  } catch (err) {
    if (err.message === 'Path traversal detected') return res.status(403).json({ error: err.message });
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`📝 Notes MD Editor running at http://localhost:${PORT}`);
  console.log(`📂 Serving notes from: ${NOTES_DIR}`);
});
