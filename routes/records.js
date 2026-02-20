const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

// GET /api/records - List parking records
router.get('/', (req, res) => {
  const db = getDb();
  const { page = 1, pageSize = 20, status, lot_id, keyword, start_date, end_date } = req.query;
  const offset = (page - 1) * pageSize;

  let where = '1=1';
  const params = [];

  if (status) {
    where += ' AND r.status = ?';
    params.push(status);
  }
  if (lot_id) {
    where += ' AND r.lot_id = ?';
    params.push(Number(lot_id));
  }
  if (keyword) {
    where += ' AND r.plate_number LIKE ?';
    params.push(`%${keyword}%`);
  }
  if (start_date) {
    where += ' AND r.entry_time >= ?';
    params.push(start_date);
  }
  if (end_date) {
    where += ' AND r.entry_time <= ?';
    params.push(end_date + ' 23:59:59');
  }

  const total = db.prepare(`SELECT COUNT(*) as count FROM parking_records r WHERE ${where}`).get(...params).count;
  const records = db.prepare(`
    SELECT r.*, l.name as lot_name
    FROM parking_records r
    LEFT JOIN parking_lots l ON r.lot_id = l.id
    WHERE ${where}
    ORDER BY r.id DESC
    LIMIT ? OFFSET ?
  `).all(...params, Number(pageSize), offset);

  res.json({ total, page: Number(page), pageSize: Number(pageSize), data: records });
});

// POST /api/records/entry - Vehicle entry
router.post('/entry', (req, res) => {
  const { plate_number, vehicle_type, lot_id } = req.body;
  if (!plate_number || !lot_id) {
    return res.status(400).json({ error: '车牌号和停车场为必填项' });
  }

  const db = getDb();

  // Check if lot has available spaces
  const lot = db.prepare('SELECT * FROM parking_lots WHERE id = ?').get(lot_id);
  if (!lot) return res.status(404).json({ error: '停车场不存在' });
  if (lot.available_spaces <= 0) {
    return res.status(400).json({ error: '该停车场已满，无空余车位' });
  }

  // Check if vehicle already parked
  const alreadyParked = db.prepare("SELECT id FROM parking_records WHERE plate_number = ? AND status = 'parked'").get(plate_number);
  if (alreadyParked) {
    return res.status(400).json({ error: '该车辆已在停车场内' });
  }

  // Auto-register vehicle if not exists
  let vehicle = db.prepare('SELECT * FROM vehicles WHERE plate_number = ?').get(plate_number);
  if (!vehicle) {
    db.prepare('INSERT INTO vehicles (plate_number, vehicle_type) VALUES (?, ?)').run(plate_number, vehicle_type || 'sedan');
    vehicle = db.prepare('SELECT * FROM vehicles WHERE plate_number = ?').get(plate_number);
  }

  const vType = vehicle_type || vehicle.vehicle_type || 'sedan';

  const result = db.prepare(`
    INSERT INTO parking_records (vehicle_id, lot_id, plate_number, vehicle_type, entry_time, status, operator_id)
    VALUES (?, ?, ?, ?, datetime('now', 'localtime'), 'parked', ?)
  `).run(vehicle.id, lot_id, plate_number, vType, req.user.id);

  // Update available spaces
  db.prepare('UPDATE parking_lots SET available_spaces = available_spaces - 1 WHERE id = ?').run(lot_id);

  db.prepare('INSERT INTO operation_logs (user_id, action, target, detail) VALUES (?, ?, ?, ?)')
    .run(req.user.id, 'vehicle_entry', 'parking_records', `车辆 ${plate_number} 入场，停车场: ${lot.name}`);

  res.json({ id: result.lastInsertRowid, message: `车辆 ${plate_number} 入场成功` });
});

// POST /api/records/:id/exit - Vehicle exit
router.post('/:id/exit', (req, res) => {
  const db = getDb();
  const record = db.prepare('SELECT * FROM parking_records WHERE id = ?').get(req.params.id);
  if (!record) return res.status(404).json({ error: '停车记录不存在' });
  if (record.status !== 'parked') return res.status(400).json({ error: '该车辆不在停车状态' });

  // Calculate duration and fee
  const entryTime = new Date(record.entry_time);
  const exitTime = new Date();
  const durationMs = exitTime - entryTime;
  const durationMinutes = Math.ceil(durationMs / 60000);

  // Get fee rule
  const feeRule = db.prepare('SELECT * FROM fee_rules WHERE lot_id = ? AND vehicle_type = ? AND status = 1')
    .get(record.lot_id, record.vehicle_type);

  let fee = 0;
  if (feeRule) {
    if (durationMinutes <= feeRule.free_minutes) {
      fee = 0;
    } else {
      fee = feeRule.base_fee;
      const extraMinutes = Math.max(0, durationMinutes - feeRule.base_minutes);
      const extraHours = Math.ceil(extraMinutes / 60);
      fee += extraHours * feeRule.hourly_rate;
      if (feeRule.daily_max > 0) {
        fee = Math.min(fee, feeRule.daily_max * Math.ceil(durationMinutes / 1440));
      }
    }
  } else {
    // Default: 5 yuan/hour
    fee = Math.ceil(durationMinutes / 60) * 5;
  }

  fee = Math.round(fee * 100) / 100;

  const exitTimeStr = exitTime.toISOString().replace('T', ' ').substring(0, 19);

  db.prepare(`
    UPDATE parking_records SET exit_time = ?, duration_minutes = ?, fee = ?, status = 'exited'
    WHERE id = ?
  `).run(exitTimeStr, durationMinutes, fee, req.params.id);

  // Update available spaces
  db.prepare('UPDATE parking_lots SET available_spaces = available_spaces + 1 WHERE id = ?').run(record.lot_id);

  db.prepare('INSERT INTO operation_logs (user_id, action, target, detail) VALUES (?, ?, ?, ?)')
    .run(req.user.id, 'vehicle_exit', 'parking_records', `车辆 ${record.plate_number} 出场，停车 ${durationMinutes} 分钟，费用 ¥${fee}`);

  res.json({
    id: record.id,
    plate_number: record.plate_number,
    entry_time: record.entry_time,
    exit_time: exitTimeStr,
    duration_minutes: durationMinutes,
    fee,
    message: `车辆 ${record.plate_number} 出场成功，费用 ¥${fee}`
  });
});

module.exports = router;
