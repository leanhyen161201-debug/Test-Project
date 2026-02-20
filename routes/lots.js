const express = require('express');
const { getDb } = require('../db');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/lots - List parking lots
router.get('/', (req, res) => {
  const db = getDb();
  const lots = db.prepare('SELECT * FROM parking_lots ORDER BY id').all();
  res.json(lots);
});

// GET /api/lots/:id
router.get('/:id', (req, res) => {
  const db = getDb();
  const lot = db.prepare('SELECT * FROM parking_lots WHERE id = ?').get(req.params.id);
  if (!lot) return res.status(404).json({ error: '停车场不存在' });
  res.json(lot);
});

// POST /api/lots
router.post('/', requireRole('admin', 'manager'), (req, res) => {
  const { name, address, total_spaces } = req.body;
  if (!name || !total_spaces) {
    return res.status(400).json({ error: '停车场名称和总车位数为必填项' });
  }

  const db = getDb();
  const result = db.prepare('INSERT INTO parking_lots (name, address, total_spaces, available_spaces) VALUES (?, ?, ?, ?)')
    .run(name, address || '', Number(total_spaces), Number(total_spaces));

  res.json({ id: result.lastInsertRowid, message: '停车场创建成功' });
});

// PUT /api/lots/:id
router.put('/:id', requireRole('admin', 'manager'), (req, res) => {
  const { name, address, total_spaces, status } = req.body;
  const db = getDb();

  const lot = db.prepare('SELECT * FROM parking_lots WHERE id = ?').get(req.params.id);
  if (!lot) return res.status(404).json({ error: '停车场不存在' });

  const parkedCount = lot.total_spaces - lot.available_spaces;
  const newTotal = Number(total_spaces) || lot.total_spaces;
  const newAvailable = Math.max(0, newTotal - parkedCount);

  db.prepare('UPDATE parking_lots SET name = ?, address = ?, total_spaces = ?, available_spaces = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(name || lot.name, address !== undefined ? address : lot.address, newTotal, newAvailable, status !== undefined ? status : lot.status, req.params.id);

  res.json({ message: '停车场更新成功' });
});

// DELETE /api/lots/:id
router.delete('/:id', requireRole('admin'), (req, res) => {
  const db = getDb();
  const parked = db.prepare("SELECT COUNT(*) as count FROM parking_records WHERE lot_id = ? AND status = 'parked'").get(req.params.id);
  if (parked.count > 0) {
    return res.status(400).json({ error: '该停车场还有车辆停放，无法删除' });
  }
  db.prepare('DELETE FROM parking_lots WHERE id = ?').run(req.params.id);
  res.json({ message: '停车场删除成功' });
});

module.exports = router;
