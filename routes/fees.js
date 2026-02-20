const express = require('express');
const { getDb } = require('../db');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/fees - List fee rules
router.get('/', (req, res) => {
  const db = getDb();
  const { lot_id } = req.query;

  let where = '1=1';
  const params = [];
  if (lot_id) {
    where += ' AND f.lot_id = ?';
    params.push(Number(lot_id));
  }

  const rules = db.prepare(`
    SELECT f.*, l.name as lot_name
    FROM fee_rules f
    LEFT JOIN parking_lots l ON f.lot_id = l.id
    WHERE ${where}
    ORDER BY f.lot_id, f.vehicle_type
  `).all(...params);

  res.json(rules);
});

// POST /api/fees
router.post('/', requireRole('admin', 'manager'), (req, res) => {
  const { lot_id, vehicle_type, base_fee, base_minutes, hourly_rate, daily_max, free_minutes } = req.body;
  if (!lot_id || !vehicle_type) {
    return res.status(400).json({ error: '停车场和车辆类型为必填项' });
  }

  const db = getDb();

  // Check if rule already exists for this lot + vehicle type
  const existing = db.prepare('SELECT id FROM fee_rules WHERE lot_id = ? AND vehicle_type = ?').get(lot_id, vehicle_type);
  if (existing) {
    return res.status(400).json({ error: '该停车场的此车辆类型已存在收费规则，请编辑现有规则' });
  }

  const result = db.prepare(`
    INSERT INTO fee_rules (lot_id, vehicle_type, base_fee, base_minutes, hourly_rate, daily_max, free_minutes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(lot_id, vehicle_type, base_fee || 0, base_minutes || 60, hourly_rate || 5, daily_max || 0, free_minutes || 15);

  res.json({ id: result.lastInsertRowid, message: '收费规则创建成功' });
});

// PUT /api/fees/:id
router.put('/:id', requireRole('admin', 'manager'), (req, res) => {
  const { base_fee, base_minutes, hourly_rate, daily_max, free_minutes, status } = req.body;
  const db = getDb();
  db.prepare(`
    UPDATE fee_rules SET base_fee = ?, base_minutes = ?, hourly_rate = ?, daily_max = ?, free_minutes = ?, status = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(base_fee, base_minutes, hourly_rate, daily_max, free_minutes, status !== undefined ? status : 1, req.params.id);

  res.json({ message: '收费规则更新成功' });
});

// DELETE /api/fees/:id
router.delete('/:id', requireRole('admin'), (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM fee_rules WHERE id = ?').run(req.params.id);
  res.json({ message: '收费规则删除成功' });
});

module.exports = router;
