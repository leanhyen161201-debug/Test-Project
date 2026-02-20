const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'parking.db');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initDatabase() {
  const db = getDb();

  db.exec(`
    -- 用户表
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'manager', 'cashier')),
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      status INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 停车场表
    CREATE TABLE IF NOT EXISTS parking_lots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      address TEXT,
      total_spaces INTEGER NOT NULL DEFAULT 0,
      available_spaces INTEGER NOT NULL DEFAULT 0,
      status INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 车辆表
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plate_number TEXT UNIQUE NOT NULL,
      vehicle_type TEXT NOT NULL DEFAULT 'sedan' CHECK(vehicle_type IN ('sedan', 'suv', 'truck', 'motorcycle', 'other')),
      owner_name TEXT,
      phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- 停车记录表
    CREATE TABLE IF NOT EXISTS parking_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER,
      lot_id INTEGER NOT NULL,
      plate_number TEXT NOT NULL,
      vehicle_type TEXT NOT NULL DEFAULT 'sedan',
      entry_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      exit_time DATETIME,
      duration_minutes INTEGER,
      fee REAL DEFAULT 0,
      status TEXT DEFAULT 'parked' CHECK(status IN ('parked', 'exited', 'cancelled')),
      operator_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
      FOREIGN KEY (lot_id) REFERENCES parking_lots(id),
      FOREIGN KEY (operator_id) REFERENCES users(id)
    );

    -- 收费规则表
    CREATE TABLE IF NOT EXISTS fee_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lot_id INTEGER NOT NULL,
      vehicle_type TEXT NOT NULL DEFAULT 'sedan',
      base_fee REAL NOT NULL DEFAULT 0,
      base_minutes INTEGER NOT NULL DEFAULT 60,
      hourly_rate REAL NOT NULL DEFAULT 5,
      daily_max REAL DEFAULT 0,
      free_minutes INTEGER DEFAULT 15,
      status INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (lot_id) REFERENCES parking_lots(id)
    );

    -- 支付记录表
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cash' CHECK(payment_method IN ('cash', 'wechat', 'alipay', 'card')),
      payment_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      operator_id INTEGER,
      remark TEXT,
      FOREIGN KEY (record_id) REFERENCES parking_records(id),
      FOREIGN KEY (operator_id) REFERENCES users(id)
    );

    -- 操作日志表
    CREATE TABLE IF NOT EXISTS operation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      target TEXT,
      detail TEXT,
      ip TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // Seed default admin user if not exists
  const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!adminExists) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.prepare(`
      INSERT INTO users (username, password, role, name, phone, email)
      VALUES (?, ?, 'admin', '系统管理员', '13800000000', 'admin@parking.com')
    `).run('admin', hashedPassword);
  }

  // Seed default parking lot if not exists
  const lotExists = db.prepare('SELECT id FROM parking_lots LIMIT 1').get();
  if (!lotExists) {
    db.prepare(`
      INSERT INTO parking_lots (name, address, total_spaces, available_spaces)
      VALUES ('主停车场', '市中心广场地下一层', 200, 200)
    `).run();

    db.prepare(`
      INSERT INTO parking_lots (name, address, total_spaces, available_spaces)
      VALUES ('东区停车场', '东区商业街B栋', 150, 150)
    `).run();

    // Seed fee rules for the parking lots
    db.prepare(`
      INSERT INTO fee_rules (lot_id, vehicle_type, base_fee, base_minutes, hourly_rate, daily_max, free_minutes)
      VALUES (1, 'sedan', 5, 60, 5, 50, 15)
    `).run();
    db.prepare(`
      INSERT INTO fee_rules (lot_id, vehicle_type, base_fee, base_minutes, hourly_rate, daily_max, free_minutes)
      VALUES (1, 'suv', 5, 60, 6, 60, 15)
    `).run();
    db.prepare(`
      INSERT INTO fee_rules (lot_id, vehicle_type, base_fee, base_minutes, hourly_rate, daily_max, free_minutes)
      VALUES (1, 'truck', 8, 60, 8, 80, 15)
    `).run();
    db.prepare(`
      INSERT INTO fee_rules (lot_id, vehicle_type, base_fee, base_minutes, hourly_rate, daily_max, free_minutes)
      VALUES (1, 'motorcycle', 2, 60, 2, 20, 30)
    `).run();
    db.prepare(`
      INSERT INTO fee_rules (lot_id, vehicle_type, base_fee, base_minutes, hourly_rate, daily_max, free_minutes)
      VALUES (2, 'sedan', 4, 60, 4, 40, 15)
    `).run();
    db.prepare(`
      INSERT INTO fee_rules (lot_id, vehicle_type, base_fee, base_minutes, hourly_rate, daily_max, free_minutes)
      VALUES (2, 'suv', 4, 60, 5, 50, 15)
    `).run();
  }

  // Seed some test parking records
  const recordExists = db.prepare('SELECT id FROM parking_records LIMIT 1').get();
  if (!recordExists) {
    // Add some test vehicles
    const vehicles = [
      ['京A12345', 'sedan', '张三', '13900001111'],
      ['京B67890', 'suv', '李四', '13900002222'],
      ['京C11111', 'truck', '王五', '13900003333'],
      ['京D22222', 'sedan', '赵六', '13900004444'],
      ['京E33333', 'motorcycle', '钱七', '13900005555'],
    ];
    const insertVehicle = db.prepare('INSERT INTO vehicles (plate_number, vehicle_type, owner_name, phone) VALUES (?, ?, ?, ?)');
    for (const v of vehicles) {
      insertVehicle.run(...v);
    }

    // Add some historical parking records (already exited)
    const now = new Date();
    for (let i = 0; i < 20; i++) {
      const entryDate = new Date(now.getTime() - (i + 1) * 3600000 * (Math.random() * 24 + 1));
      const duration = Math.floor(Math.random() * 480 + 30);
      const exitDate = new Date(entryDate.getTime() + duration * 60000);
      const vehicleIdx = Math.floor(Math.random() * vehicles.length);
      const lotId = Math.random() > 0.5 ? 1 : 2;
      const fee = Math.round((duration / 60) * 5 * 100) / 100;

      db.prepare(`
        INSERT INTO parking_records (vehicle_id, lot_id, plate_number, vehicle_type, entry_time, exit_time, duration_minutes, fee, status, operator_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'exited', 1)
      `).run(
        vehicleIdx + 1,
        lotId,
        vehicles[vehicleIdx][0],
        vehicles[vehicleIdx][1],
        entryDate.toISOString().replace('T', ' ').substring(0, 19),
        exitDate.toISOString().replace('T', ' ').substring(0, 19),
        duration,
        fee
      );

      // Add payment for this record
      db.prepare(`
        INSERT INTO payments (record_id, amount, payment_method, operator_id)
        VALUES (?, ?, ?, 1)
      `).run(
        i + 1,
        fee,
        ['cash', 'wechat', 'alipay', 'card'][Math.floor(Math.random() * 4)]
      );
    }

    // Add some currently parked vehicles
    for (let i = 0; i < 5; i++) {
      const entryDate = new Date(now.getTime() - Math.random() * 3600000 * 4);
      const vehicleIdx = i % vehicles.length;
      const lotId = i < 3 ? 1 : 2;

      db.prepare(`
        INSERT INTO parking_records (vehicle_id, lot_id, plate_number, vehicle_type, entry_time, status, operator_id)
        VALUES (?, ?, ?, ?, ?, 'parked', 1)
      `).run(
        vehicleIdx + 1,
        lotId,
        vehicles[vehicleIdx][0],
        vehicles[vehicleIdx][1],
        entryDate.toISOString().replace('T', ' ').substring(0, 19)
      );
    }

    // Update available spaces
    db.prepare('UPDATE parking_lots SET available_spaces = total_spaces - 3 WHERE id = 1').run();
    db.prepare('UPDATE parking_lots SET available_spaces = total_spaces - 2 WHERE id = 2').run();
  }

  return db;
}

module.exports = { getDb, initDatabase };
