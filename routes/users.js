const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../db');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/users - List all users
router.get('/', requireRole('admin'), (req, res) => {
  const db = getDb();
  const { page = 1, pageSize = 20, keyword, role, status } = req.query;
  const offset = (page - 1) * pageSize;

  let where = '1=1';
  const params = [];

  if (keyword) {
    where += ' AND (username LIKE ? OR name LIKE ? OR phone LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  if (role) {
    where += ' AND role = ?';
    params.push(role);
  }
  if (status !== undefined && status !== '') {
    where += ' AND status = ?';
    params.push(Number(status));
  }

  const total = db.prepare(`SELECT COUNT(*) as count FROM users WHERE ${where}`).get(...params).count;
  const users = db.prepare(`SELECT id, username, name, role, phone, email, status, created_at, updated_at FROM users WHERE ${where} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...params, Number(pageSize), offset);

  res.json({ total, page: Number(page), pageSize: Number(pageSize), data: users });
});

// POST /api/users - Create user
router.post('/', requireRole('admin'), (req, res) => {
  const { username, password, role, name, phone, email } = req.body;
  if (!username || !password || !role || !name) {
    return res.status(400).json({ error: '用户名、密码、角色和姓名为必填项' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(400).json({ error: '用户名已存在' });
  }

  const hashed = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (username, password, role, name, phone, email) VALUES (?, ?, ?, ?, ?, ?)')
    .run(username, hashed, role, name, phone || null, email || null);

  res.json({ id: result.lastInsertRowid, message: '用户创建成功' });
});

// PUT /api/users/:id - Update user
router.put('/:id', requireRole('admin'), (req, res) => {
  const { role, name, phone, email, status } = req.body;
  const db = getDb();

  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!user) {
    return res.status(404).json({ error: '用户不存在' });
  }

  db.prepare('UPDATE users SET role = ?, name = ?, phone = ?, email = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(role, name, phone || null, email || null, status !== undefined ? status : 1, req.params.id);

  res.json({ message: '用户更新成功' });
});

// PUT /api/users/:id/reset-password - Reset user password
router.put('/:id/reset-password', requireRole('admin'), (req, res) => {
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ error: '请输入新密码' });
  }

  const db = getDb();
  const hashed = bcrypt.hashSync(password, 10);
  db.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(hashed, req.params.id);

  res.json({ message: '密码重置成功' });
});

// DELETE /api/users/:id - Delete user
router.delete('/:id', requireRole('admin'), (req, res) => {
  const db = getDb();
  if (Number(req.params.id) === req.user.id) {
    return res.status(400).json({ error: '不能删除自己的账号' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ message: '用户删除成功' });
});

module.exports = router;
