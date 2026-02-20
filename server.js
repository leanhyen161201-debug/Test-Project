const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const { initDatabase } = require('./db');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const lotRoutes = require('./routes/lots');
const vehicleRoutes = require('./routes/vehicles');
const recordRoutes = require('./routes/records');
const feeRoutes = require('./routes/fees');
const paymentRoutes = require('./routes/payments');
const statsRoutes = require('./routes/stats');
const { authMiddleware } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize database
initDatabase();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', authMiddleware, userRoutes);
app.use('/api/lots', authMiddleware, lotRoutes);
app.use('/api/vehicles', authMiddleware, vehicleRoutes);
app.use('/api/records', authMiddleware, recordRoutes);
app.use('/api/fees', authMiddleware, feeRoutes);
app.use('/api/payments', authMiddleware, paymentRoutes);
app.use('/api/stats', authMiddleware, statsRoutes);

// Serve login page
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Serve main app (protected pages redirect to login if no token)
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Catch-all: serve index.html for SPA routing
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n==========================================`);
  console.log(`  停车场收费管理系统 已启动`);
  console.log(`  Parking Fee Management System Started`);
  console.log(`==========================================`);
  console.log(`  访问地址: http://localhost:${PORT}`);
  console.log(`  登录页面: http://localhost:${PORT}/login`);
  console.log(`  ------------------------------------------`);
  console.log(`  默认管理员账号: admin`);
  console.log(`  默认管理员密码: admin123`);
  console.log(`==========================================\n`);
});
