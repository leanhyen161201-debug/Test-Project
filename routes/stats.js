const express = require('express');
const { getDb } = require('../db');

const router = express.Router();

// GET /api/stats/overview - Dashboard overview
router.get('/overview', (req, res) => {
  const db = getDb();

  const totalLots = db.prepare('SELECT COUNT(*) as count FROM parking_lots WHERE status = 1').get().count;
  const totalSpaces = db.prepare('SELECT COALESCE(SUM(total_spaces), 0) as total FROM parking_lots WHERE status = 1').get().total;
  const availableSpaces = db.prepare('SELECT COALESCE(SUM(available_spaces), 0) as available FROM parking_lots WHERE status = 1').get().available;
  const parkedNow = db.prepare("SELECT COUNT(*) as count FROM parking_records WHERE status = 'parked'").get().count;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayStr = todayStart.toISOString().replace('T', ' ').substring(0, 19);

  const todayEntries = db.prepare("SELECT COUNT(*) as count FROM parking_records WHERE entry_time >= ?").get(todayStr).count;
  const todayExits = db.prepare("SELECT COUNT(*) as count FROM parking_records WHERE exit_time >= ? AND status = 'exited'").get(todayStr).count;
  const todayRevenue = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE payment_time >= ?").get(todayStr).total;
  const totalRevenue = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments").get().total;

  res.json({
    totalLots,
    totalSpaces,
    availableSpaces,
    occupiedSpaces: totalSpaces - availableSpaces,
    parkedNow,
    occupancyRate: totalSpaces > 0 ? Math.round(((totalSpaces - availableSpaces) / totalSpaces) * 100) : 0,
    todayEntries,
    todayExits,
    todayRevenue: Math.round(todayRevenue * 100) / 100,
    totalRevenue: Math.round(totalRevenue * 100) / 100
  });
});

// GET /api/stats/revenue - Revenue statistics
router.get('/revenue', (req, res) => {
  const db = getDb();
  const { days = 7 } = req.query;

  const results = [];
  for (let i = Number(days) - 1; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().substring(0, 10);

    const revenue = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM payments
      WHERE DATE(payment_time) = ?
    `).get(dateStr);

    const count = db.prepare(`
      SELECT COUNT(*) as count
      FROM parking_records
      WHERE DATE(exit_time) = ? AND status = 'exited'
    `).get(dateStr);

    results.push({
      date: dateStr,
      revenue: Math.round(revenue.total * 100) / 100,
      count: count.count
    });
  }

  res.json(results);
});

// GET /api/stats/lots - Per-lot statistics
router.get('/lots', (req, res) => {
  const db = getDb();
  const lots = db.prepare('SELECT * FROM parking_lots WHERE status = 1').all();

  const result = lots.map(lot => {
    const parked = db.prepare("SELECT COUNT(*) as count FROM parking_records WHERE lot_id = ? AND status = 'parked'").get(lot.id).count;
    const todayRevenue = db.prepare(`
      SELECT COALESCE(SUM(p.amount), 0) as total
      FROM payments p
      JOIN parking_records r ON p.record_id = r.id
      WHERE r.lot_id = ? AND DATE(p.payment_time) = DATE('now')
    `).get(lot.id).total;

    return {
      ...lot,
      parked,
      occupancyRate: lot.total_spaces > 0 ? Math.round((parked / lot.total_spaces) * 100) : 0,
      todayRevenue: Math.round(todayRevenue * 100) / 100
    };
  });

  res.json(result);
});

// GET /api/stats/payment-methods - Payment method breakdown
router.get('/payment-methods', (req, res) => {
  const db = getDb();
  const stats = db.prepare(`
    SELECT payment_method, COUNT(*) as count, COALESCE(SUM(amount), 0) as total
    FROM payments
    GROUP BY payment_method
  `).all();

  res.json(stats);
});

// GET /api/stats/logs - Operation logs
router.get('/logs', (req, res) => {
  const db = getDb();
  const { page = 1, pageSize = 20 } = req.query;
  const offset = (page - 1) * pageSize;

  const total = db.prepare('SELECT COUNT(*) as count FROM operation_logs').get().count;
  const logs = db.prepare(`
    SELECT ol.*, u.name as user_name
    FROM operation_logs ol
    LEFT JOIN users u ON ol.user_id = u.id
    ORDER BY ol.id DESC
    LIMIT ? OFFSET ?
  `).all(Number(pageSize), offset);

  res.json({ total, page: Number(page), pageSize: Number(pageSize), data: logs });
});

module.exports = router;
