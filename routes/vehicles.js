const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

// GET /api/vehicles
router.get('/', (req, res) => {
  const db = getDb();
  const { keyword, page = 1, pageSize = 20 } = req.query;
  const offset = (page - 1) * pageSize;

  let where = '1=1';
  const params = [];
  if (keyword) {
    where += ' AND (plate_number LIKE ? OR owner_name LIKE ? OR phone LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }

  const total = db.prepare(`SELECT COUNT(*) as count FROM vehicles WHERE ${where}`).get(...params).count;
  const vehicles = db.prepare(`SELECT * FROM vehicles WHERE ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...params, Number(pageSize), offset);

  res.json({ total, page: Number(page), pageSize: Number(pageSize), data: vehicles });
});

// POST /api/vehicles
router.post('/', (req, res) => {
  const { plate_number, vehicle_type, owner_name, phone } = req.body;
  if (!plate_number) {
    return res.status(400).json({ error: '车牌号为必填项' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM vehicles WHERE plate_number = ?').get(plate_number);
  if (existing) {
    return res.status(400).json({ error: '车牌号已存在' });
  }

  const result = db.prepare('INSERT INTO vehicles (plate_number, vehicle_type, owner_name, phone) VALUES (?, ?, ?, ?)')
    .run(plate_number, vehicle_type || 'sedan', owner_name || null, phone || null);

  res.json({ id: result.lastInsertRowid, message: '车辆登记成功' });
});

// PUT /api/vehicles/:id
router.put('/:id', (req, res) => {
  const { plate_number, vehicle_type, owner_name, phone } = req.body;
  const db = getDb();
  db.prepare('UPDATE vehicles SET plate_number = ?, vehicle_type = ?, owner_name = ?, phone = ? WHERE id = ?')
    .run(plate_number, vehicle_type, owner_name || null, phone || null, req.params.id);
  res.json({ message: '车辆信息更新成功' });
});

// DELETE /api/vehicles/:id
router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM vehicles WHERE id = ?').run(req.params.id);
  res.json({ message: '车辆删除成功' });
});

module.exports = router;
