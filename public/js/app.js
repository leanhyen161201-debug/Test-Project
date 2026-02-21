// ========== Global State ==========
const state = {
  user: null,
  token: null,
  currentPage: 'dashboard',
};

// ========== Auth Helpers ==========
function getToken() {
  return localStorage.getItem('token');
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch { return null; }
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login';
}

function checkAuth() {
  const token = getToken();
  const user = getUser();
  if (!token || !user) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
    return false;
  }
  state.token = token;
  state.user = user;
  return true;
}

// ========== API Helper ==========
async function api(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`,
        ...options.headers,
      },
    });
  } catch (err) {
    throw new Error('网络请求失败，请检查网络连接');
  }
  let data;
  try {
    data = await res.json();
  } catch (err) {
    if (res.status === 401) {
      logout();
      return;
    }
    throw new Error('服务器响应异常');
  }
  if (res.status === 401) {
    logout();
    return;
  }
  if (!res.ok) {
    throw new Error(data.error || '请求失败');
  }
  return data;
}

// ========== Toast ==========
function showToast(message, type = 'success') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = { success: '\u2705', error: '\u274C', warning: '\u26A0\uFE0F' };
  toast.innerHTML = `<span>${icons[type] || ''}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ========== Modal ==========
function openModal(title, bodyHtml, onSave) {
  closeModal();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay active';
  overlay.id = 'globalModal';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h4>${title}</h4>
        <button class="modal-close" onclick="closeModal()">&times;</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      <div class="modal-footer">
        <button class="btn btn-outline" onclick="closeModal()">取消</button>
        <button class="btn btn-primary" id="modalSaveBtn">确定</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.querySelector('#modalSaveBtn').addEventListener('click', onSave);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
}

function closeModal() {
  const m = document.getElementById('globalModal');
  if (m) m.remove();
}

// ========== Navigation ==========
const roleLabels = { admin: '系统管理员', manager: '停车场管理员', cashier: '收费员' };
const vehicleTypeLabels = { sedan: '轿车', suv: 'SUV', truck: '货车', motorcycle: '摩托车', other: '其他' };
const paymentMethodLabels = { cash: '现金', wechat: '微信', alipay: '支付宝', card: '银行卡' };
const statusLabels = { parked: '停放中', exited: '已出场', cancelled: '已取消' };

const pages = {
  dashboard: { title: '首页概览', icon: '\uD83D\uDCCA', section: '主菜单', render: renderDashboard },
  parking: { title: '车辆进出', icon: '\uD83D\uDE97', section: '主菜单', render: renderParking },
  records: { title: '停车记录', icon: '\uD83D\uDCCB', section: '主菜单', render: renderRecords },
  lots: { title: '停车场管理', icon: '\uD83C\uDFE2', section: '管理', render: renderLots, roles: ['admin', 'manager'] },
  fees: { title: '收费规则', icon: '\uD83D\uDCB0', section: '管理', render: renderFees, roles: ['admin', 'manager'] },
  vehicles: { title: '车辆管理', icon: '\uD83D\uDE98', section: '管理', render: renderVehicles },
  payments: { title: '支付记录', icon: '\uD83D\uDCB3', section: '财务', render: renderPayments },
  stats: { title: '统计报表', icon: '\uD83D\uDCC8', section: '财务', render: renderStats },
  users: { title: '用户管理', icon: '\uD83D\uDC65', section: '系统', render: renderUsers, roles: ['admin'] },
  logs: { title: '操作日志', icon: '\uD83D\uDCDD', section: '系统', render: renderLogs, roles: ['admin'] },
};

function navigate(page) {
  state.currentPage = page;
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
  document.getElementById('pageTitle').textContent = pages[page].title;
  const pageConfig = pages[page];
  if (pageConfig && pageConfig.render) {
    pageConfig.render();
  }
}

function renderSidebar() {
  const nav = document.getElementById('sidebarNav');
  if (!state.user || !state.user.role) {
    logout();
    return;
  }
  const sections = {};
  Object.entries(pages).forEach(([key, p]) => {
    if (p.roles && !p.roles.includes(state.user.role)) return;
    if (!sections[p.section]) sections[p.section] = [];
    sections[p.section].push({ key, ...p });
  });

  let html = '';
  Object.entries(sections).forEach(([section, items]) => {
    html += `<div class="nav-section">${section}</div>`;
    items.forEach(item => {
      html += `<div class="nav-item" data-page="${item.key}" onclick="navigate('${item.key}')">
        <span class="nav-icon">${item.icon}</span>
        <span>${item.title}</span>
      </div>`;
    });
  });
  nav.innerHTML = html;
}

function initApp() {
  try {
    if (!checkAuth()) return;
    renderSidebar();

    // User info
    document.getElementById('userName').textContent = state.user.name;
    document.getElementById('userRole').textContent = roleLabels[state.user.role] || state.user.role;
    document.getElementById('userAvatar').textContent = state.user.name.charAt(0);

    navigate('dashboard');
  } catch (err) {
    console.error('initApp error:', err);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
  }
}

// ========== Dashboard ==========
async function renderDashboard() {
  const content = document.getElementById('pageContent');
  content.innerHTML = '<div class="loading"><div class="spinner"></div><p>加载中...</p></div>';

  try {
    const [overview, revenue, lotStats] = await Promise.all([
      api('/api/stats/overview'),
      api('/api/stats/revenue?days=7'),
      api('/api/stats/lots'),
    ]);

    content.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon blue">\uD83C\uDFE2</div>
          <div class="stat-info"><h3>${overview.totalLots}</h3><p>停车场数量</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green">\uD83D\uDE97</div>
          <div class="stat-info"><h3>${overview.parkedNow}</h3><p>当前在场车辆</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon orange">\uD83D\uDCCA</div>
          <div class="stat-info"><h3>${overview.occupancyRate}%</h3><p>车位占用率</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon purple">\u2B06\uFE0F</div>
          <div class="stat-info"><h3>${overview.todayEntries}</h3><p>今日入场</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon red">\u2B07\uFE0F</div>
          <div class="stat-info"><h3>${overview.todayExits}</h3><p>今日出场</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green">\uD83D\uDCB0</div>
          <div class="stat-info"><h3>\u00A5${overview.todayRevenue.toFixed(2)}</h3><p>今日收入</p></div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px">
        <div class="card">
          <div class="card-header"><h4>\uD83D\uDCC8 近7天收入趋势</h4></div>
          <div class="chart-container" id="revenueChart"></div>
        </div>
        <div class="card">
          <div class="card-header"><h4>\uD83C\uDFE2 各停车场状态</h4></div>
          <div id="lotStatusList"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h4>\uD83D\uDE97 车位总览</h4>
          <span style="font-size:13px;color:var(--text-light)">总车位: ${overview.totalSpaces} | 可用: ${overview.availableSpaces} | 已占: ${overview.occupiedSpaces}</span>
        </div>
        <div class="lot-grid" id="lotCardsGrid"></div>
      </div>
    `;

    // Revenue chart
    renderBarChart('revenueChart', revenue, 'revenue', 'date');

    // Lot status
    const lotList = document.getElementById('lotStatusList');
    lotList.innerHTML = lotStats.map(lot => {
      const pct = lot.total_spaces > 0 ? Math.round(((lot.total_spaces - lot.available_spaces) / lot.total_spaces) * 100) : 0;
      const color = pct > 80 ? 'var(--danger)' : pct > 50 ? 'var(--warning)' : 'var(--success)';
      return `
        <div style="padding:12px 0; border-bottom:1px solid var(--border)">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px">
            <strong>${lot.name}</strong>
            <span class="badge ${pct > 80 ? 'badge-danger' : pct > 50 ? 'badge-warning' : 'badge-success'}">${pct}%</span>
          </div>
          <div class="lot-progress">
            <div class="lot-progress-bar" style="width:${pct}%;background:${color}"></div>
          </div>
          <div class="lot-meta">
            <span>已占 ${lot.total_spaces - lot.available_spaces} / ${lot.total_spaces}</span>
            <span>今日收入 \u00A5${lot.todayRevenue.toFixed(2)}</span>
          </div>
        </div>`;
    }).join('');

    // Lot cards
    document.getElementById('lotCardsGrid').innerHTML = lotStats.map(lot => {
      const pct = lot.total_spaces > 0 ? Math.round(((lot.total_spaces - lot.available_spaces) / lot.total_spaces) * 100) : 0;
      const color = pct > 80 ? 'var(--danger)' : pct > 50 ? 'var(--warning)' : 'var(--success)';
      return `
        <div class="lot-card">
          <div class="lot-card-header">
            <div><h4>${lot.name}</h4><small style="color:var(--text-light)">${lot.address || '无地址'}</small></div>
            <span class="badge ${lot.status === 1 ? 'badge-success' : 'badge-danger'}">${lot.status === 1 ? '营业中' : '已关闭'}</span>
          </div>
          <div class="lot-progress">
            <div class="lot-progress-bar" style="width:${pct}%;background:${color}"></div>
          </div>
          <div class="lot-meta">
            <span>空位 ${lot.available_spaces}</span>
            <span>总计 ${lot.total_spaces}</span>
            <span>占用 ${pct}%</span>
          </div>
        </div>`;
    }).join('');

  } catch (err) {
    content.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

function renderBarChart(containerId, data, valueKey, labelKey) {
  const container = document.getElementById(containerId);
  if (!container || !data.length) return;
  const maxVal = Math.max(...data.map(d => d[valueKey]), 1);
  container.innerHTML = data.map(d => {
    const h = Math.max(4, (d[valueKey] / maxVal) * 240);
    const label = d[labelKey].substring(5);
    return `
      <div class="chart-bar-wrap">
        <div class="chart-bar-value">\u00A5${d[valueKey].toFixed(0)}</div>
        <div class="chart-bar" style="height:${h}px"></div>
        <div class="chart-bar-label">${label}</div>
      </div>`;
  }).join('');
}

// ========== Parking (Entry/Exit) ==========
async function renderParking() {
  const content = document.getElementById('pageContent');
  const lots = await api('/api/lots');
  const activeLots = lots.filter(l => l.status === 1);

  content.innerHTML = `
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px">
      <div class="card">
        <div class="card-header"><h4>\u2B06\uFE0F 车辆入场</h4></div>
        <form id="entryForm">
          <div class="form-group">
            <label>车牌号码 *</label>
            <input type="text" id="entryPlate" placeholder="例: 京A12345" required>
          </div>
          <div class="form-group">
            <label>车辆类型</label>
            <select id="entryVehicleType">
              <option value="sedan">轿车</option>
              <option value="suv">SUV</option>
              <option value="truck">货车</option>
              <option value="motorcycle">摩托车</option>
              <option value="other">其他</option>
            </select>
          </div>
          <div class="form-group">
            <label>停车场 *</label>
            <select id="entryLot" required>
              ${activeLots.map(l => `<option value="${l.id}">${l.name} (空位: ${l.available_spaces}/${l.total_spaces})</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="btn btn-success btn-block">确认入场</button>
        </form>
      </div>

      <div class="card">
        <div class="card-header"><h4>\u2B07\uFE0F 车辆出场</h4></div>
        <div id="parkedList">
          <div class="loading"><div class="spinner"></div></div>
        </div>
      </div>
    </div>
  `;

  // Entry form
  document.getElementById('entryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const data = await api('/api/records/entry', {
        method: 'POST',
        body: JSON.stringify({
          plate_number: document.getElementById('entryPlate').value.trim().toUpperCase(),
          vehicle_type: document.getElementById('entryVehicleType').value,
          lot_id: Number(document.getElementById('entryLot').value),
        }),
      });
      showToast(data.message);
      document.getElementById('entryPlate').value = '';
      renderParking();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Load parked vehicles
  loadParkedVehicles();
}

async function loadParkedVehicles() {
  const listEl = document.getElementById('parkedList');
  try {
    const data = await api('/api/records?status=parked&pageSize=100');
    if (data.data.length === 0) {
      listEl.innerHTML = '<div class="empty-state"><p>当前无在场车辆</p></div>';
      return;
    }
    listEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>车牌号</th><th>车型</th><th>停车场</th><th>入场时间</th><th>时长</th><th>操作</th></tr></thead>
          <tbody>
            ${data.data.map(r => {
              const mins = Math.floor((Date.now() - new Date(r.entry_time).getTime()) / 60000);
              const duration = mins >= 60 ? `${Math.floor(mins/60)}小时${mins%60}分` : `${mins}分钟`;
              return `<tr>
                <td><strong>${r.plate_number}</strong></td>
                <td>${vehicleTypeLabels[r.vehicle_type] || r.vehicle_type}</td>
                <td>${r.lot_name || '-'}</td>
                <td>${r.entry_time}</td>
                <td>${duration}</td>
                <td><button class="btn btn-warning btn-sm" onclick="handleExit(${r.id}, '${r.plate_number}')">出场结算</button></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

async function handleExit(recordId, plateNumber) {
  if (!confirm(`确认车辆 ${plateNumber} 出场？`)) return;
  try {
    const data = await api(`/api/records/${recordId}/exit`, { method: 'POST' });
    const duration = data.duration_minutes >= 60
      ? `${Math.floor(data.duration_minutes/60)}小时${data.duration_minutes%60}分`
      : `${data.duration_minutes}分钟`;

    openModal('出场结算', `
      <div style="text-align:center;padding:20px">
        <h3 style="margin-bottom:20px">\uD83D\uDE97 ${data.plate_number}</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;text-align:left">
          <div><strong>入场时间:</strong><br>${data.entry_time}</div>
          <div><strong>出场时间:</strong><br>${data.exit_time}</div>
          <div><strong>停放时长:</strong><br>${duration}</div>
          <div><strong>应收费用:</strong><br><span style="color:var(--danger);font-size:24px;font-weight:700">\u00A5${data.fee.toFixed(2)}</span></div>
        </div>
        <div class="form-group" style="margin-top:20px">
          <label>支付方式</label>
          <select id="payMethod">
            <option value="cash">现金</option>
            <option value="wechat">微信支付</option>
            <option value="alipay">支付宝</option>
            <option value="card">银行卡</option>
          </select>
        </div>
      </div>
    `, async () => {
      try {
        await api('/api/payments', {
          method: 'POST',
          body: JSON.stringify({
            record_id: recordId,
            amount: data.fee,
            payment_method: document.getElementById('payMethod').value,
          }),
        });
        showToast('支付成功');
        closeModal();
        renderParking();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ========== Records ==========
async function renderRecords() {
  const content = document.getElementById('pageContent');
  const lots = await api('/api/lots');

  content.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <input type="text" id="recordKeyword" placeholder="搜索车牌号...">
        <select id="recordStatus">
          <option value="">全部状态</option>
          <option value="parked">停放中</option>
          <option value="exited">已出场</option>
        </select>
        <select id="recordLot">
          <option value="">全部停车场</option>
          ${lots.map(l => `<option value="${l.id}">${l.name}</option>`).join('')}
        </select>
        <input type="date" id="recordStartDate">
        <input type="date" id="recordEndDate">
        <button class="btn btn-primary btn-sm" onclick="loadRecords()">搜索</button>
      </div>
      <div id="recordsTable"><div class="loading"><div class="spinner"></div></div></div>
      <div id="recordsPagination"></div>
    </div>
  `;
  loadRecords();
}

let recordsPage = 1;
async function loadRecords(page = 1) {
  recordsPage = page;
  const tableEl = document.getElementById('recordsTable');
  const params = new URLSearchParams({
    page,
    pageSize: 15,
    keyword: document.getElementById('recordKeyword')?.value || '',
    status: document.getElementById('recordStatus')?.value || '',
    lot_id: document.getElementById('recordLot')?.value || '',
    start_date: document.getElementById('recordStartDate')?.value || '',
    end_date: document.getElementById('recordEndDate')?.value || '',
  });

  try {
    const data = await api(`/api/records?${params}`);
    if (data.data.length === 0) {
      tableEl.innerHTML = '<div class="empty-state"><p>暂无停车记录</p></div>';
      document.getElementById('recordsPagination').innerHTML = '';
      return;
    }
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>车牌号</th><th>车型</th><th>停车场</th><th>入场时间</th><th>出场时间</th><th>时长</th><th>费用</th><th>状态</th></tr></thead>
          <tbody>
            ${data.data.map(r => {
              const durationText = r.duration_minutes
                ? (r.duration_minutes >= 60 ? `${Math.floor(r.duration_minutes/60)}h${r.duration_minutes%60}m` : `${r.duration_minutes}m`)
                : '-';
              const statusClass = r.status === 'parked' ? 'badge-warning' : r.status === 'exited' ? 'badge-success' : 'badge-default';
              return `<tr>
                <td>${r.id}</td>
                <td><strong>${r.plate_number}</strong></td>
                <td>${vehicleTypeLabels[r.vehicle_type] || r.vehicle_type}</td>
                <td>${r.lot_name || '-'}</td>
                <td>${r.entry_time || '-'}</td>
                <td>${r.exit_time || '-'}</td>
                <td>${durationText}</td>
                <td>${r.fee ? '\u00A5' + r.fee.toFixed(2) : '-'}</td>
                <td><span class="badge ${statusClass}">${statusLabels[r.status] || r.status}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;

    renderPagination('recordsPagination', data.total, data.page, data.pageSize, loadRecords);
  } catch (err) {
    tableEl.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

// ========== Lots Management ==========
async function renderLots() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h4>停车场列表</h4>
        <button class="btn btn-primary btn-sm" onclick="showLotForm()">+ 新增停车场</button>
      </div>
      <div id="lotsTable"><div class="loading"><div class="spinner"></div></div></div>
    </div>
  `;
  loadLots();
}

async function loadLots() {
  const tableEl = document.getElementById('lotsTable');
  try {
    const lots = await api('/api/lots');
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>名称</th><th>地址</th><th>总车位</th><th>可用车位</th><th>占用率</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            ${lots.map(l => {
              const pct = l.total_spaces > 0 ? Math.round(((l.total_spaces - l.available_spaces) / l.total_spaces) * 100) : 0;
              return `<tr>
                <td>${l.id}</td>
                <td><strong>${l.name}</strong></td>
                <td>${l.address || '-'}</td>
                <td>${l.total_spaces}</td>
                <td>${l.available_spaces}</td>
                <td><span class="badge ${pct > 80 ? 'badge-danger' : pct > 50 ? 'badge-warning' : 'badge-success'}">${pct}%</span></td>
                <td><span class="badge ${l.status === 1 ? 'badge-success' : 'badge-danger'}">${l.status === 1 ? '启用' : '停用'}</span></td>
                <td>
                  <button class="btn btn-info btn-sm" onclick='showLotForm(${JSON.stringify(l)})'>编辑</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteLot(${l.id})">删除</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    tableEl.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

function showLotForm(lot = null) {
  openModal(lot ? '编辑停车场' : '新增停车场', `
    <div class="form-group">
      <label>停车场名称 *</label>
      <input type="text" id="lotName" value="${lot ? lot.name : ''}" required>
    </div>
    <div class="form-group">
      <label>地址</label>
      <input type="text" id="lotAddress" value="${lot ? (lot.address || '') : ''}">
    </div>
    <div class="form-group">
      <label>总车位数 *</label>
      <input type="number" id="lotSpaces" value="${lot ? lot.total_spaces : ''}" min="1" required>
    </div>
    ${lot ? `<div class="form-group">
      <label>状态</label>
      <select id="lotStatus">
        <option value="1" ${lot.status === 1 ? 'selected' : ''}>启用</option>
        <option value="0" ${lot.status === 0 ? 'selected' : ''}>停用</option>
      </select>
    </div>` : ''}
  `, async () => {
    try {
      const body = {
        name: document.getElementById('lotName').value,
        address: document.getElementById('lotAddress').value,
        total_spaces: Number(document.getElementById('lotSpaces').value),
      };
      if (lot) {
        body.status = Number(document.getElementById('lotStatus').value);
        await api(`/api/lots/${lot.id}`, { method: 'PUT', body: JSON.stringify(body) });
      } else {
        await api('/api/lots', { method: 'POST', body: JSON.stringify(body) });
      }
      showToast(lot ? '更新成功' : '创建成功');
      closeModal();
      loadLots();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function deleteLot(id) {
  if (!confirm('确认删除该停车场？')) return;
  try {
    await api(`/api/lots/${id}`, { method: 'DELETE' });
    showToast('删除成功');
    loadLots();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ========== Fee Rules ==========
async function renderFees() {
  const content = document.getElementById('pageContent');
  const lots = await api('/api/lots');

  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h4>收费规则管理</h4>
        <button class="btn btn-primary btn-sm" onclick="showFeeForm(null, ${JSON.stringify(lots).replace(/"/g, '&quot;')})">+ 新增规则</button>
      </div>
      <div class="toolbar">
        <select id="feeFilterLot" onchange="loadFees()">
          <option value="">全部停车场</option>
          ${lots.map(l => `<option value="${l.id}">${l.name}</option>`).join('')}
        </select>
      </div>
      <div id="feesTable"><div class="loading"><div class="spinner"></div></div></div>
    </div>
  `;
  window._lotsCache = lots;
  loadFees();
}

async function loadFees() {
  const tableEl = document.getElementById('feesTable');
  const lotId = document.getElementById('feeFilterLot')?.value || '';
  try {
    const fees = await api(`/api/fees?lot_id=${lotId}`);
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>停车场</th><th>车辆类型</th><th>基础费(元)</th><th>基础时长(分)</th><th>每小时(元)</th><th>每日上限(元)</th><th>免费时长(分)</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            ${fees.map(f => `<tr>
              <td>${f.id}</td>
              <td>${f.lot_name || '-'}</td>
              <td>${vehicleTypeLabels[f.vehicle_type] || f.vehicle_type}</td>
              <td>${f.base_fee}</td>
              <td>${f.base_minutes}</td>
              <td>${f.hourly_rate}</td>
              <td>${f.daily_max || '无'}</td>
              <td>${f.free_minutes}</td>
              <td><span class="badge ${f.status === 1 ? 'badge-success' : 'badge-danger'}">${f.status === 1 ? '启用' : '停用'}</span></td>
              <td>
                <button class="btn btn-info btn-sm" onclick='showFeeForm(${JSON.stringify(f)}, window._lotsCache)'>编辑</button>
                <button class="btn btn-danger btn-sm" onclick="deleteFee(${f.id})">删除</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    tableEl.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

function showFeeForm(fee, lots) {
  openModal(fee ? '编辑收费规则' : '新增收费规则', `
    ${!fee ? `
    <div class="form-group">
      <label>停车场 *</label>
      <select id="feeLot">${(lots || []).map(l => `<option value="${l.id}">${l.name}</option>`).join('')}</select>
    </div>
    <div class="form-group">
      <label>车辆类型 *</label>
      <select id="feeVehicleType">
        <option value="sedan">轿车</option>
        <option value="suv">SUV</option>
        <option value="truck">货车</option>
        <option value="motorcycle">摩托车</option>
        <option value="other">其他</option>
      </select>
    </div>` : `<p style="margin-bottom:12px"><strong>停车场:</strong> ${fee.lot_name} | <strong>车型:</strong> ${vehicleTypeLabels[fee.vehicle_type]}</p>`}
    <div class="form-row">
      <div class="form-group">
        <label>基础费用(元)</label>
        <input type="number" id="feeBase" value="${fee ? fee.base_fee : 5}" step="0.5" min="0">
      </div>
      <div class="form-group">
        <label>基础时长(分钟)</label>
        <input type="number" id="feeBaseMinutes" value="${fee ? fee.base_minutes : 60}" min="1">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>每小时费率(元)</label>
        <input type="number" id="feeHourly" value="${fee ? fee.hourly_rate : 5}" step="0.5" min="0">
      </div>
      <div class="form-group">
        <label>每日上限(元, 0=无上限)</label>
        <input type="number" id="feeDailyMax" value="${fee ? fee.daily_max : 0}" min="0">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>免费时长(分钟)</label>
        <input type="number" id="feeFreeMinutes" value="${fee ? fee.free_minutes : 15}" min="0">
      </div>
      ${fee ? `<div class="form-group">
        <label>状态</label>
        <select id="feeStatus">
          <option value="1" ${fee.status === 1 ? 'selected' : ''}>启用</option>
          <option value="0" ${fee.status === 0 ? 'selected' : ''}>停用</option>
        </select>
      </div>` : '<div class="form-group"></div>'}
    </div>
  `, async () => {
    try {
      const body = {
        base_fee: Number(document.getElementById('feeBase').value),
        base_minutes: Number(document.getElementById('feeBaseMinutes').value),
        hourly_rate: Number(document.getElementById('feeHourly').value),
        daily_max: Number(document.getElementById('feeDailyMax').value),
        free_minutes: Number(document.getElementById('feeFreeMinutes').value),
      };
      if (fee) {
        body.status = Number(document.getElementById('feeStatus').value);
        await api(`/api/fees/${fee.id}`, { method: 'PUT', body: JSON.stringify(body) });
      } else {
        body.lot_id = Number(document.getElementById('feeLot').value);
        body.vehicle_type = document.getElementById('feeVehicleType').value;
        await api('/api/fees', { method: 'POST', body: JSON.stringify(body) });
      }
      showToast(fee ? '规则更新成功' : '规则创建成功');
      closeModal();
      loadFees();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

async function deleteFee(id) {
  if (!confirm('确认删除该收费规则？')) return;
  try {
    await api(`/api/fees/${id}`, { method: 'DELETE' });
    showToast('删除成功');
    loadFees();
  } catch (err) { showToast(err.message, 'error'); }
}

// ========== Vehicles ==========
async function renderVehicles() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h4>车辆管理</h4>
        <button class="btn btn-primary btn-sm" onclick="showVehicleForm()">+ 登记车辆</button>
      </div>
      <div class="toolbar">
        <input type="text" id="vehicleKeyword" placeholder="搜索车牌号/车主/电话...">
        <button class="btn btn-primary btn-sm" onclick="loadVehicles()">搜索</button>
      </div>
      <div id="vehiclesTable"><div class="loading"><div class="spinner"></div></div></div>
      <div id="vehiclesPagination"></div>
    </div>
  `;
  loadVehicles();
}

async function loadVehicles(page = 1) {
  const tableEl = document.getElementById('vehiclesTable');
  const keyword = document.getElementById('vehicleKeyword')?.value || '';
  try {
    const data = await api(`/api/vehicles?page=${page}&pageSize=15&keyword=${keyword}`);
    if (data.data.length === 0) {
      tableEl.innerHTML = '<div class="empty-state"><p>暂无车辆记录</p></div>';
      return;
    }
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>车牌号</th><th>车型</th><th>车主</th><th>电话</th><th>登记时间</th><th>操作</th></tr></thead>
          <tbody>
            ${data.data.map(v => `<tr>
              <td>${v.id}</td>
              <td><strong>${v.plate_number}</strong></td>
              <td>${vehicleTypeLabels[v.vehicle_type] || v.vehicle_type}</td>
              <td>${v.owner_name || '-'}</td>
              <td>${v.phone || '-'}</td>
              <td>${v.created_at}</td>
              <td>
                <button class="btn btn-info btn-sm" onclick='showVehicleForm(${JSON.stringify(v)})'>编辑</button>
                <button class="btn btn-danger btn-sm" onclick="deleteVehicle(${v.id})">删除</button>
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
    renderPagination('vehiclesPagination', data.total, data.page, data.pageSize, loadVehicles);
  } catch (err) {
    tableEl.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

function showVehicleForm(v = null) {
  openModal(v ? '编辑车辆' : '登记车辆', `
    <div class="form-group">
      <label>车牌号码 *</label>
      <input type="text" id="vPlate" value="${v ? v.plate_number : ''}" ${v ? 'readonly' : ''} required>
    </div>
    <div class="form-group">
      <label>车辆类型</label>
      <select id="vType">
        ${['sedan', 'suv', 'truck', 'motorcycle', 'other'].map(t =>
          `<option value="${t}" ${v && v.vehicle_type === t ? 'selected' : ''}>${vehicleTypeLabels[t]}</option>`
        ).join('')}
      </select>
    </div>
    <div class="form-group">
      <label>车主姓名</label>
      <input type="text" id="vOwner" value="${v ? (v.owner_name || '') : ''}">
    </div>
    <div class="form-group">
      <label>联系电话</label>
      <input type="text" id="vPhone" value="${v ? (v.phone || '') : ''}">
    </div>
  `, async () => {
    try {
      const body = {
        plate_number: document.getElementById('vPlate').value.trim().toUpperCase(),
        vehicle_type: document.getElementById('vType').value,
        owner_name: document.getElementById('vOwner').value,
        phone: document.getElementById('vPhone').value,
      };
      if (v) {
        await api(`/api/vehicles/${v.id}`, { method: 'PUT', body: JSON.stringify(body) });
      } else {
        await api('/api/vehicles', { method: 'POST', body: JSON.stringify(body) });
      }
      showToast(v ? '更新成功' : '登记成功');
      closeModal();
      loadVehicles();
    } catch (err) { showToast(err.message, 'error'); }
  });
}

async function deleteVehicle(id) {
  if (!confirm('确认删除该车辆？')) return;
  try {
    await api(`/api/vehicles/${id}`, { method: 'DELETE' });
    showToast('删除成功');
    loadVehicles();
  } catch (err) { showToast(err.message, 'error'); }
}

// ========== Payments ==========
async function renderPayments() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="card">
      <div class="card-header"><h4>支付记录</h4></div>
      <div class="toolbar">
        <input type="date" id="payStartDate">
        <input type="date" id="payEndDate">
        <select id="payMethod">
          <option value="">全部方式</option>
          <option value="cash">现金</option>
          <option value="wechat">微信</option>
          <option value="alipay">支付宝</option>
          <option value="card">银行卡</option>
        </select>
        <button class="btn btn-primary btn-sm" onclick="loadPayments()">搜索</button>
      </div>
      <div id="paymentsTable"><div class="loading"><div class="spinner"></div></div></div>
      <div id="paymentsPagination"></div>
    </div>
  `;
  loadPayments();
}

async function loadPayments(page = 1) {
  const tableEl = document.getElementById('paymentsTable');
  const params = new URLSearchParams({
    page,
    pageSize: 15,
    start_date: document.getElementById('payStartDate')?.value || '',
    end_date: document.getElementById('payEndDate')?.value || '',
    payment_method: document.getElementById('payMethod')?.value || '',
  });
  try {
    const data = await api(`/api/payments?${params}`);
    if (data.data.length === 0) {
      tableEl.innerHTML = '<div class="empty-state"><p>暂无支付记录</p></div>';
      document.getElementById('paymentsPagination').innerHTML = '';
      return;
    }
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>车牌号</th><th>停车场</th><th>金额</th><th>支付方式</th><th>支付时间</th></tr></thead>
          <tbody>
            ${data.data.map(p => `<tr>
              <td>${p.id}</td>
              <td><strong>${p.plate_number || '-'}</strong></td>
              <td>${p.lot_name || '-'}</td>
              <td style="color:var(--danger);font-weight:600">\u00A5${p.amount.toFixed(2)}</td>
              <td><span class="badge badge-info">${paymentMethodLabels[p.payment_method] || p.payment_method}</span></td>
              <td>${p.payment_time}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
    renderPagination('paymentsPagination', data.total, data.page, data.pageSize, loadPayments);
  } catch (err) {
    tableEl.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

// ========== Statistics ==========
async function renderStats() {
  const content = document.getElementById('pageContent');
  content.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const [revenue, payMethods, lotStats] = await Promise.all([
      api('/api/stats/revenue?days=30'),
      api('/api/stats/payment-methods'),
      api('/api/stats/lots'),
    ]);

    const totalRev = revenue.reduce((s, d) => s + d.revenue, 0);
    const totalCount = revenue.reduce((s, d) => s + d.count, 0);

    content.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon green">\uD83D\uDCB0</div>
          <div class="stat-info"><h3>\u00A5${totalRev.toFixed(2)}</h3><p>近30天总收入</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon blue">\uD83D\uDE97</div>
          <div class="stat-info"><h3>${totalCount}</h3><p>近30天出场车次</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon orange">\uD83D\uDCCA</div>
          <div class="stat-info"><h3>\u00A5${totalCount > 0 ? (totalRev / totalCount).toFixed(2) : '0.00'}</h3><p>平均每次收费</p></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h4>\uD83D\uDCC8 近30天收入趋势</h4></div>
        <div class="chart-container" id="statsRevenueChart" style="height:250px"></div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
        <div class="card">
          <div class="card-header"><h4>\uD83D\uDCB3 支付方式分布</h4></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>支付方式</th><th>笔数</th><th>金额</th></tr></thead>
              <tbody>
                ${payMethods.map(p => `<tr>
                  <td><span class="badge badge-info">${paymentMethodLabels[p.payment_method] || p.payment_method}</span></td>
                  <td>${p.count}</td>
                  <td>\u00A5${p.total.toFixed(2)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h4>\uD83C\uDFE2 各停车场收入</h4></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>停车场</th><th>总车位</th><th>占用率</th><th>今日收入</th></tr></thead>
              <tbody>
                ${lotStats.map(l => `<tr>
                  <td><strong>${l.name}</strong></td>
                  <td>${l.total_spaces}</td>
                  <td><span class="badge ${l.occupancyRate > 80 ? 'badge-danger' : l.occupancyRate > 50 ? 'badge-warning' : 'badge-success'}">${l.occupancyRate}%</span></td>
                  <td>\u00A5${l.todayRevenue.toFixed(2)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    renderBarChart('statsRevenueChart', revenue, 'revenue', 'date');
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

// ========== Users ==========
async function renderUsers() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h4>用户管理</h4>
        <button class="btn btn-primary btn-sm" onclick="showUserForm()">+ 新增用户</button>
      </div>
      <div class="toolbar">
        <input type="text" id="userKeyword" placeholder="搜索用户名/姓名/电话...">
        <select id="userRoleFilter">
          <option value="">全部角色</option>
          <option value="admin">系统管理员</option>
          <option value="manager">停车场管理员</option>
          <option value="cashier">收费员</option>
        </select>
        <button class="btn btn-primary btn-sm" onclick="loadUsers()">搜索</button>
      </div>
      <div id="usersTable"><div class="loading"><div class="spinner"></div></div></div>
      <div id="usersPagination"></div>
    </div>
  `;
  loadUsers();
}

async function loadUsers(page = 1) {
  const tableEl = document.getElementById('usersTable');
  const params = new URLSearchParams({
    page,
    pageSize: 15,
    keyword: document.getElementById('userKeyword')?.value || '',
    role: document.getElementById('userRoleFilter')?.value || '',
  });
  try {
    const data = await api(`/api/users?${params}`);
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>用户名</th><th>姓名</th><th>角色</th><th>电话</th><th>邮箱</th><th>状态</th><th>创建时间</th><th>操作</th></tr></thead>
          <tbody>
            ${data.data.map(u => `<tr>
              <td>${u.id}</td>
              <td><strong>${u.username}</strong></td>
              <td>${u.name}</td>
              <td><span class="badge badge-info">${roleLabels[u.role] || u.role}</span></td>
              <td>${u.phone || '-'}</td>
              <td>${u.email || '-'}</td>
              <td><span class="badge ${u.status === 1 ? 'badge-success' : 'badge-danger'}">${u.status === 1 ? '启用' : '禁用'}</span></td>
              <td>${u.created_at}</td>
              <td>
                <button class="btn btn-info btn-sm" onclick='showUserForm(${JSON.stringify(u)})'>编辑</button>
                <button class="btn btn-warning btn-sm" onclick="resetUserPassword(${u.id})">重置密码</button>
                ${u.id !== state.user.id ? `<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})">删除</button>` : ''}
              </td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
    renderPagination('usersPagination', data.total, data.page, data.pageSize, loadUsers);
  } catch (err) {
    tableEl.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

function showUserForm(u = null) {
  openModal(u ? '编辑用户' : '新增用户', `
    <div class="form-group">
      <label>用户名 *</label>
      <input type="text" id="uUsername" value="${u ? u.username : ''}" ${u ? 'readonly' : ''} required>
    </div>
    ${!u ? `<div class="form-group">
      <label>密码 *</label>
      <input type="password" id="uPassword" placeholder="请输入密码" required>
    </div>` : ''}
    <div class="form-group">
      <label>姓名 *</label>
      <input type="text" id="uName" value="${u ? u.name : ''}" required>
    </div>
    <div class="form-group">
      <label>角色 *</label>
      <select id="uRole">
        <option value="admin" ${u && u.role === 'admin' ? 'selected' : ''}>系统管理员</option>
        <option value="manager" ${u && u.role === 'manager' ? 'selected' : ''}>停车场管理员</option>
        <option value="cashier" ${u && u.role === 'cashier' ? 'selected' : ''}>收费员</option>
      </select>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>电话</label>
        <input type="text" id="uPhone" value="${u ? (u.phone || '') : ''}">
      </div>
      <div class="form-group">
        <label>邮箱</label>
        <input type="text" id="uEmail" value="${u ? (u.email || '') : ''}">
      </div>
    </div>
    ${u ? `<div class="form-group">
      <label>状态</label>
      <select id="uStatus">
        <option value="1" ${u.status === 1 ? 'selected' : ''}>启用</option>
        <option value="0" ${u.status === 0 ? 'selected' : ''}>禁用</option>
      </select>
    </div>` : ''}
  `, async () => {
    try {
      if (u) {
        await api(`/api/users/${u.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: document.getElementById('uName').value,
            role: document.getElementById('uRole').value,
            phone: document.getElementById('uPhone').value,
            email: document.getElementById('uEmail').value,
            status: Number(document.getElementById('uStatus').value),
          }),
        });
      } else {
        await api('/api/users', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('uUsername').value,
            password: document.getElementById('uPassword').value,
            name: document.getElementById('uName').value,
            role: document.getElementById('uRole').value,
            phone: document.getElementById('uPhone').value,
            email: document.getElementById('uEmail').value,
          }),
        });
      }
      showToast(u ? '用户更新成功' : '用户创建成功');
      closeModal();
      loadUsers();
    } catch (err) { showToast(err.message, 'error'); }
  });
}

async function resetUserPassword(userId) {
  const newPwd = prompt('请输入新密码:', '123456');
  if (!newPwd) return;
  try {
    await api(`/api/users/${userId}/reset-password`, {
      method: 'PUT',
      body: JSON.stringify({ password: newPwd }),
    });
    showToast('密码重置成功');
  } catch (err) { showToast(err.message, 'error'); }
}

async function deleteUser(id) {
  if (!confirm('确认删除该用户？')) return;
  try {
    await api(`/api/users/${id}`, { method: 'DELETE' });
    showToast('删除成功');
    loadUsers();
  } catch (err) { showToast(err.message, 'error'); }
}

// ========== Logs ==========
async function renderLogs() {
  const content = document.getElementById('pageContent');
  content.innerHTML = `
    <div class="card">
      <div class="card-header"><h4>操作日志</h4></div>
      <div id="logsTable"><div class="loading"><div class="spinner"></div></div></div>
      <div id="logsPagination"></div>
    </div>
  `;
  loadLogs();
}

async function loadLogs(page = 1) {
  const tableEl = document.getElementById('logsTable');
  try {
    const data = await api(`/api/stats/logs?page=${page}&pageSize=20`);
    if (data.data.length === 0) {
      tableEl.innerHTML = '<div class="empty-state"><p>暂无操作日志</p></div>';
      return;
    }
    tableEl.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>操作人</th><th>操作</th><th>目标</th><th>详情</th><th>时间</th></tr></thead>
          <tbody>
            ${data.data.map(l => `<tr>
              <td>${l.id}</td>
              <td>${l.user_name || '-'}</td>
              <td><span class="badge badge-info">${l.action}</span></td>
              <td>${l.target || '-'}</td>
              <td>${l.detail || '-'}</td>
              <td>${l.created_at}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
    renderPagination('logsPagination', data.total, data.page, data.pageSize, loadLogs);
  } catch (err) {
    tableEl.innerHTML = `<div class="empty-state"><p>${err.message}</p></div>`;
  }
}

// ========== Pagination Helper ==========
function renderPagination(containerId, total, currentPage, pageSize, loadFn) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) {
    container.innerHTML = `<div class="pagination"><span>共 ${total} 条</span></div>`;
    return;
  }

  container.innerHTML = `
    <div class="pagination">
      <span>共 ${total} 条，第 ${currentPage} / ${totalPages} 页</span>
      <div class="pagination-btns">
        <button ${currentPage <= 1 ? 'disabled' : ''} onclick="(${loadFn.name || 'loadRecords'})(${currentPage - 1})">上一页</button>
        <button ${currentPage >= totalPages ? 'disabled' : ''} onclick="(${loadFn.name || 'loadRecords'})(${currentPage + 1})">下一页</button>
      </div>
    </div>
  `;
}

// ========== Init ==========
document.addEventListener('DOMContentLoaded', initApp);
