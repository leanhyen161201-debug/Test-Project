const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

// GET /api/payments
router.get('/', (req, res) => {
  const db = getDb();
  const { page = 1, pageSize = 20, start_date, end_date, payment_method } = req.query;
  const offset = (page - 1) * pageSize;

  let where = '1=1';
  const params = [];

  if (start_date) {
    where += ' AND p.payment_time >= ?';
    params.push(start_date);
  }
  if (end_date) {
    where += ' AND p.payment_time <= ?';
    params.push(end_date + ' 23:59:59');
  }
  if (payment_method) {
    where += ' AND p.payment_method = ?';
    params.push(payment_method);
  }

  const total = db.prepare(`SELECT COUNT(*) as count FROM payments p WHERE ${where}`).get(...params).count;
  const payments = db.prepare(`
    SELECT p.*, r.plate_number, r.entry_time, r.exit_time, r.duration_minutes, l.name as lot_name
    FROM payments p
    LEFT JOIN parking_records r ON p.record_id = r.id
    LEFT JOIN parking_lots l ON r.lot_id = l.id
    WHERE ${where}
    ORDER BY p.id DESC
    LIMIT ? OFFSET ?
  `).all(...params, Number(pageSize), offset);

  res.json({ total, page: Number(page), pageSize: Number(pageSize), data: payments });
});

// POST /api/payments
router.post('/', (req, res) => {
  const { record_id, amount, payment_method, remark } = req.body;
  if (!record_id || amount === undefined) {
    return res.status(400).json({ error: '停车记录和金额为必填项' });
  }

  const db = getDb();
  const result = db.prepare(`
    INSERT INTO payments (record_id, amount, payment_method, operator_id, remark)
    VALUES (?, ?, ?, ?, ?)
  `).run(record_id, amount, payment_method || 'cash', req.user.id, remark || null);

  res.json({ id: result.lastInsertRowid, message: '支付成功' });
});

module.exports = router;
