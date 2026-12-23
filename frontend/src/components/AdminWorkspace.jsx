import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Boxes,
  Check,
  ChevronDown,
  Edit,
  ExternalLink,
  Eye,
  Filter,
  LogOut,
  Mail,
  PackagePlus,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import ReceiptModal from './ReceiptModal';

const categories = ['Home', 'Kitchen', 'Wellness', 'Accessories'];
const money = value => `Rs. ${Number(value || 0).toLocaleString('en-PK')}`;
const paymentLabels = {
  cod: 'Cash on delivery',
  easypaisa: 'Easypaisa',
  upaisa: 'Upaisa',
  jazzcash: 'JazzCash (legacy)',
  bank_transfer: 'Bank transfer',
};
const orderStatuses = ['all', 'placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const nextStatuses = {
  placed: ['placed', 'confirmed', 'cancelled'],
  confirmed: ['confirmed', 'processing', 'cancelled'],
  processing: ['processing', 'shipped', 'cancelled'],
  shipped: ['shipped', 'delivered'],
  delivered: ['delivered'],
  cancelled: ['cancelled'],
};

export default function AdminWorkspace({ onClose, onLogout, adminUser, onProductsChanged }) {
  const [activeTab, setActiveTab] = useState('overview'); // overview, products, orders, users, messages
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [replyingInquiry, setReplyingInquiry] = useState(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Products filtering & modal
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('All');
  const [productStatusFilter, setProductStatusFilter] = useState('all'); // all, active, archived
  const [showAddProductModal, setShowAddProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Orders filtering & search
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');

  // Messages filter
  const [inquiryFilter, setInquiryFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');

  async function load() {
    setLoading(true);
    try {
      const responses = await Promise.all([
        fetch('/api/v1/admin/summary', { credentials: 'include' }),
        fetch('/api/v1/admin/orders?limit=100', { credentials: 'include' }),
        fetch('/api/v1/admin/contact-messages?limit=100', { credentials: 'include' }),
        fetch('/api/v1/admin/products', { credentials: 'include' }),
        fetch('/api/v1/admin/users?limit=100', { credentials: 'include' }),
      ]);
      if (responses.some(r => r.status === 403 || r.status === 401)) {
        throw new Error('Your admin session has expired. Please sign in again as admin.');
      }
      const [summaryData, ordersData, inquiriesData, productsData, usersData] = await Promise.all(responses.map(r => r.json()));
      const failed = responses.findIndex(r => !r.ok);
      if (failed >= 0) {
        throw new Error([summaryData, ordersData, inquiriesData, productsData, usersData][failed].message || 'Could not load admin workspace data.');
      }
      setSummary(summaryData.summary);
      setOrders(ordersData.orders || []);
      setInquiries(inquiriesData.messages || []);
      setProducts(productsData.products || []);
      setUsers(usersData.users || []);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  // CRUD: Create Product
  async function createProduct(event) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    const form = event.currentTarget;
    const body = {
      name: form.name.value.trim(),
      description: form.description.value.trim(),
      category: form.category.value,
      price: Number(form.price.value),
      compareAtPrice: Number(form.compareAtPrice.value || 0),
      image: form.image.value.trim(),
      stock: Number(form.stock.value),
      badge: form.badge.value.trim(),
      featuredRank: 0,
      isActive: true,
    };
    try {
      const response = await fetch('/api/v1/admin/products', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Product could not be created.');
      form.reset();
      setShowAddProductModal(false);
      setMessage(`Product "${body.name}" created successfully!`);
      if (onProductsChanged) onProductsChanged();
      await load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  // CRUD: Full Update Product
  async function saveProductFull(event) {
    event.preventDefault();
    if (!editingProduct) return;
    setSaving(true);
    setMessage('');
    const form = event.currentTarget;
    const body = {
      name: form.name.value.trim(),
      description: form.description.value.trim(),
      category: form.category.value,
      price: Number(form.price.value),
      compareAtPrice: Number(form.compareAtPrice.value || 0),
      image: form.image.value.trim(),
      stock: Number(form.stock.value),
      badge: form.badge.value.trim(),
      isActive: form.isActive.checked,
    };
    try {
      const response = await fetch(`/api/v1/admin/products/${editingProduct._id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Product could not be updated.');
      setEditingProduct(null);
      setMessage(`Product "${body.name}" updated successfully!`);
      if (onProductsChanged) onProductsChanged();
      await load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  // CRUD: Quick Inline Update Product (Price & Stock)
  async function quickSaveProduct(event, id) {
    event.preventDefault();
    setSaving(true);
    const form = event.currentTarget;
    const body = {
      name: form.productName.value.trim(),
      price: Number(form.price.value),
      stock: Number(form.stock.value),
    };
    try {
      const response = await fetch(`/api/v1/admin/products/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Product could not be saved.');
      setMessage('Product price and inventory saved.');
      if (onProductsChanged) onProductsChanged();
      await load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  // CRUD: Archive / Restore Product
  async function toggleArchiveProduct(product) {
    if (product.isActive) {
      if (!window.confirm(`Archive "${product.name}"? It will be hidden from public storefront.`)) return;
      try {
        const response = await fetch(`/api/v1/admin/products/${product._id}`, { method: 'DELETE', credentials: 'include' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Could not archive product.');
        setMessage(`Product "${product.name}" archived.`);
        if (onProductsChanged) onProductsChanged();
        await load();
      } catch (err) { setMessage(err.message); }
    } else {
      try {
        const response = await fetch(`/api/v1/admin/products/${product._id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: true }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Could not restore product.');
        setMessage(`Product "${product.name}" restored to storefront.`);
        if (onProductsChanged) onProductsChanged();
        await load();
      } catch (err) { setMessage(err.message); }
    }
  }

  // CRUD: Permanent Delete Product
  async function deleteProductPermanently(product) {
    if (!window.confirm(`Are you sure you want to PERMANENTLY delete "${product.name}"? This cannot be undone.`)) return;
    try {
      const response = await fetch(`/api/v1/admin/products/${product._id}?permanent=true`, { method: 'DELETE', credentials: 'include' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not permanently delete product.');
      setMessage(`Product "${product.name}" permanently deleted.`);
      if (onProductsChanged) onProductsChanged();
      await load();
    } catch (err) { setMessage(err.message); }
  }

  // CRUD: Update Order (Status or Payment)
  async function updateOrder(orderId, path, body) {
    try {
      const response = await fetch(`/api/v1/admin/orders/${orderId}/${path}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Order update failed.');
      setMessage(path === 'payment' ? 'Payment status updated & email notification queued.' : `Order status changed to "${body.status}" & email queued.`);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  // CRUD: Messages (Set status & Delete)
  async function setInquiryStatus(id, status) {
    try {
      const response = await fetch(`/api/v1/admin/contact-messages/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not update status.');
      setMessage(`Inquiry marked as ${status}.`);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function deleteInquiry(id) {
    if (!window.confirm('Delete this customer inquiry?')) return;
    try {
      const response = await fetch(`/api/v1/admin/contact-messages/${id}`, { method: 'DELETE', credentials: 'include' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not delete inquiry.');
      setMessage('Customer message deleted.');
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function deleteOrder(order) {
    if (!window.confirm(`Permanently delete order ${order.orderNumber}?`)) return;
    try {
      const response = await fetch(`/api/v1/admin/orders/${order._id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not delete order.');
      setMessage(`Order ${order.orderNumber} deleted.`);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function toggleUserActive(targetUser) {
    try {
      const response = await fetch(`/api/v1/admin/users/${targetUser._id}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !targetUser.isActive }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not update user status.');
      setMessage(`User "${targetUser.email}" ${data.user.isActive ? 'activated' : 'disabled'}.`);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function deleteUser(targetUser) {
    if (!window.confirm(`Remove user "${targetUser.email}"?`)) return;
    try {
      const response = await fetch(`/api/v1/admin/users/${targetUser._id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not remove user.');
      setMessage(`User "${targetUser.email}" removed.`);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  function openReplyModal(item) {
    setReplyingInquiry(item);
    setReplySubject(`Re: ${item.subject}${item.orderNumber ? ` (Order ${item.orderNumber})` : ''}`);
    setReplyBody(`Hi ${item.name},\n\nThank you for contacting Littlefolk.\n\n\nBest regards,\n${adminUser?.name || 'Musawir Rehman'}\nLittlefolk Store`);
  }

  async function sendEmailReply(event) {
    event.preventDefault();
    if (!replyingInquiry) return;
    setSendingReply(true);
    try {
      const response = await fetch(`/api/v1/admin/contact-messages/${replyingInquiry._id}/reply`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: replySubject, reply: replyBody }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not send email reply.');
      setMessage(data.delivery === 'sent' ? `Email reply sent directly to ${replyingInquiry.email}!` : `Email reply queued for ${replyingInquiry.email} and marked resolved.`);
      setReplyingInquiry(null);
      await load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSendingReply(false);
    }
  }

  // Filtered Products
  const visibleProducts = useMemo(() => {
    return products.filter(p => {
      const matchCat = productCategory === 'All' || p.category === productCategory;
      const matchStatus = productStatusFilter === 'all' || (productStatusFilter === 'active' ? p.isActive : !p.isActive);
      const matchSearch = !productSearch.trim() || `${p.name} ${p.category} ${p.description || ''} ${p.badge || ''}`.toLowerCase().includes(productSearch.toLowerCase());
      return matchCat && matchStatus && matchSearch;
    });
  }, [products, productCategory, productStatusFilter, productSearch]);

  // Filtered Orders
  const visibleOrders = useMemo(() => {
    return orders.filter(o => {
      const matchStatus = orderFilter === 'all' || o.status === orderFilter;
      const matchSearch = !orderSearch.trim() || `${o.orderNumber} ${o.email} ${o.shippingAddress?.name || ''} ${o.shippingAddress?.phone || ''}`.toLowerCase().includes(orderSearch.toLowerCase());
      return matchStatus && matchSearch;
    });
  }, [orders, orderFilter, orderSearch]);

  // Filtered Inquiries
  const visibleInquiries = useMemo(() => {
    return inquiries.filter(item => {
      if (inquiryFilter === 'all') return true;
      return item.status === inquiryFilter;
    });
  }, [inquiries, inquiryFilter]);

  const visibleUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(u => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q));
  }, [users, userSearch]);

  return (
    <div className="admin-screen">
      {/* Top Admin Header */}
      <header className="admin-header">
        <div className="admin-header-left">
          <button className="back-link admin-back-btn" onClick={onClose}>
            <ArrowLeft size={16} /> <span>Back to Store</span>
          </button>
          <div className="admin-logo-badge">
            <b>littlefolk</b> <span>ADMIN PORTAL</span>
          </div>
        </div>

        {/* Admin Navigation Tabs */}
        <nav className="admin-nav-tabs">
          <button className={`admin-nav-tab ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
            <Boxes size={15} /> <span>Overview</span>
          </button>
          <button className={`admin-nav-tab ${activeTab === 'products' ? 'active' : ''}`} onClick={() => setActiveTab('products')}>
            <PackagePlus size={15} /> <span>Products ({products.length})</span>
          </button>
          <button className={`admin-nav-tab ${activeTab === 'orders' ? 'active' : ''}`} onClick={() => setActiveTab('orders')}>
            <ShoppingBag size={15} /> <span>Orders ({orders.length})</span>
          </button>
          <button className={`admin-nav-tab ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
            <Users size={15} /> <span>Users ({users.length})</span>
          </button>
          <button className={`admin-nav-tab ${activeTab === 'messages' ? 'active' : ''}`} onClick={() => setActiveTab('messages')}>
            <Mail size={15} /> <span>Messages ({inquiries.length})</span>
          </button>
        </nav>

        <div className="admin-header-right">
          <span className="admin-live-pill" title={adminUser?.email}><ShieldCheck size={14} /> {adminUser?.name || 'Admin'}</span>
          <button className="icon-button admin-refresh-btn" onClick={() => load()} title="Refresh Data" aria-label="Refresh">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
          {onLogout && (
            <button type="button" className="admin-logout-btn" onClick={onLogout} title="Sign out of Admin">
              <LogOut size={15} /> <span>Logout</span>
            </button>
          )}
        </div>
      </header>

      {/* Global Notice / Feedback Message */}
      {message && (
        <div className="admin-global-message" role="status">
          <span>{message}</span>
          <button onClick={() => setMessage('')} aria-label="Dismiss"><X size={15} /></button>
        </div>
      )}

      <main className="admin-main">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="admin-tab-pane">
            <div className="admin-section-header">
              <div>
                <div className="eyebrow"><span /> STORE PERFORMANCE &amp; METRICS</div>
                <h1>Dashboard Overview</h1>
                <p>Welcome to the management portal. Monitor real-time store metrics, inventory, and order activity.</p>
              </div>
              <div className="admin-quick-actions">
                <button className="admin-btn-primary" onClick={() => { setActiveTab('products'); setShowAddProductModal(true); }}>
                  <Plus size={15} /> Add New Product
                </button>
                <button className="admin-btn-secondary" onClick={() => { setActiveTab('orders'); setOrderFilter('placed'); }}>
                  <ShoppingBag size={15} /> View Pending Orders
                </button>
              </div>
            </div>

            {/* KPI Stat Cards */}
            <div className="admin-stats-grid">
              <div className="admin-kpi-card highlight">
                <div className="kpi-icon"><ShoppingBag size={22} /></div>
                <div className="kpi-info">
                  <span>Gross Order Value</span>
                  <b>{summary ? money(summary.grossOrderValue) : '—'}</b>
                  <small>From all verified &amp; placed orders</small>
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="kpi-icon"><Boxes size={22} /></div>
                <div className="kpi-info">
                  <span>Total Orders</span>
                  <b>{summary?.orders ?? '—'}</b>
                  <small>{orders.filter(o => o.status === 'placed').length} pending · {summary?.cancelledOrders ?? orders.filter(o => o.status === 'cancelled').length} cancelled</small>
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="kpi-icon"><PackagePlus size={22} /></div>
                <div className="kpi-info">
                  <span>Active Products</span>
                  <b>{summary?.activeProducts ?? '—'}</b>
                  <small>{products.length} total pieces in catalog</small>
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="kpi-icon"><TrendingUp size={22} /></div>
                <div className="kpi-info">
                  <span>Products Sold</span>
                  <b>{summary?.unitsSold ?? 0}</b>
                  <small>Total units ordered (non-cancelled)</small>
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="kpi-icon"><Users size={22} /></div>
                <div className="kpi-info">
                  <span>Registered Users</span>
                  <b>{summary?.totalUsers ?? users.length}</b>
                  <small>{summary?.customerCount ?? 0} customers · {summary?.totalLogins ?? 0} total logins</small>
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="kpi-icon"><Boxes size={22} /></div>
                <div className="kpi-info">
                  <span>Units in Stock</span>
                  <b>{summary?.stockUnits ?? '—'}</b>
                  <small>{summary?.lowStock ?? 0} low stock · {summary?.outOfStock ?? 0} out of stock</small>
                </div>
              </div>
            </div>

            {/* Recent Orders & Top Selling Products */}
            <div className="admin-overview-split">
              <div className="admin-panel">
                <div className="admin-panel-title">
                  <div>
                    <h2>Recent Orders</h2>
                    <p>Latest customer purchases and current fulfillment status.</p>
                  </div>
                  <button className="text-link" onClick={() => setActiveTab('orders')}>View all orders →</button>
                </div>
                <div className="admin-orders-list">
                  {orders.slice(0, 6).map(order => (
                    <div className="admin-order-card" key={order._id}>
                      <div className="order-main-info">
                        <b>{order.orderNumber}</b>
                        <span>{order.email}</span>
                        <small>{new Date(order.createdAt).toLocaleDateString()} · {money(order.total)} · {paymentLabels[order.paymentMethod] || order.paymentMethod}</small>
                      </div>
                      <div className="order-badges">
                        <span className={`status-pill status-${order.status}`}>{order.status}</span>
                        <span className={`payment-pill payment-${order.paymentStatus}`}>{order.paymentStatus}</span>
                        <button type="button" className="print-receipt-btn" onClick={() => setReceiptOrder(order)} title="Print Receipt">
                          <Printer size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="admin-panel">
                <div className="admin-panel-title">
                  <div>
                    <h2>Top Selling Products</h2>
                    <p>Best-performing items by units sold.</p>
                  </div>
                  <button className="text-link" onClick={() => setActiveTab('products')}>Manage catalog →</button>
                </div>
                <div className="top-products-list">
                  {summary?.topProducts?.length ? (
                    summary.topProducts.map((item, idx) => (
                      <div className="top-product-row" key={idx}>
                        <div>
                          <b>{item.name}</b>
                          <div><small>{item.unitsSold} units sold</small></div>
                        </div>
                        <b>{money(item.revenue)}</b>
                      </div>
                    ))
                  ) : (
                    <p style={{ fontSize: '13px', color: '#798a7e', margin: 0 }}>No completed sales data yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PRODUCTS (FULL CRUD) */}
        {activeTab === 'products' && (
          <div className="admin-tab-pane">
            <div className="admin-section-header">
              <div>
                <div className="eyebrow"><span /> CATALOG &amp; INVENTORY CRUD</div>
                <h1>Products Management</h1>
                <p>Create, view, update, archive, or permanently remove products from your storefront.</p>
              </div>
              <button className="admin-btn-primary" onClick={() => setShowAddProductModal(true)}>
                <Plus size={16} /> Add New Product
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="admin-filter-bar">
              <div className="admin-search-input">
                <Search size={16} />
                <input
                  placeholder="Search products by title, category, badge..."
                  value={productSearch}
                  onChange={e => setProductSearch(e.target.value)}
                />
                {productSearch && <button onClick={() => setProductSearch('')}><X size={14} /></button>}
              </div>

              <div className="admin-filter-group">
                <label>Category:</label>
                <select value={productCategory} onChange={e => setProductCategory(e.target.value)}>
                  <option value="All">All Categories</option>
                  {categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="admin-filter-group">
                <label>Status:</label>
                <select value={productStatusFilter} onChange={e => setProductStatusFilter(e.target.value)}>
                  <option value="all">All Products</option>
                  <option value="active">Active Only</option>
                  <option value="archived">Archived Only</option>
                </select>
              </div>
            </div>

            {/* Products Table/List */}
            <div className="admin-products-table-wrap">
              {visibleProducts.length ? (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Price (PKR)</th>
                      <th>Stock Status</th>
                      <th>Storefront Status</th>
                      <th style={{ textAlign: 'right' }}>CRUD Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProducts.map(product => (
                      <tr key={product._id} className={!product.isActive ? 'is-archived-row' : ''}>
                        <td className="product-title-cell">
                          <img src={product.image} alt={product.name} onError={e => { e.currentTarget.src = 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=300&q=75'; }} />
                          <div>
                            <b>{product.name}</b>
                            {product.badge && <span className="product-badge-small">{product.badge}</span>}
                            <small className="product-desc-snippet">{product.description?.slice(0, 60)}...</small>
                          </div>
                        </td>
                        <td><span className="category-pill">{product.category}</span></td>
                        <td>
                          <b>{money(product.price)}</b>
                          {product.compareAtPrice > product.price && <del className="compare-price">{money(product.compareAtPrice)}</del>}
                        </td>
                        <td>
                          <span className={`stock-pill ${product.stock === 0 ? 'out' : product.stock <= 5 ? 'low' : ''}`}>
                            {product.stock === 0 ? 'Out of Stock' : product.stock <= 5 ? `Low (${product.stock})` : `${product.stock} units`}
                          </span>
                        </td>
                        <td>
                          <span className={`status-pill ${product.isActive ? 'status-confirmed' : 'status-cancelled'}`}>
                            {product.isActive ? 'Active' : 'Archived'}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions-cell">
                            <button
                              className="action-btn edit-btn"
                              title="Full Edit Product"
                              onClick={() => setEditingProduct(product)}
                            >
                              <Edit size={14} /> <span>Edit</span>
                            </button>
                            <button
                              className="action-btn archive-btn"
                              title={product.isActive ? 'Archive from store' : 'Restore to store'}
                              onClick={() => toggleArchiveProduct(product)}
                            >
                              {product.isActive ? <Archive size={14} /> : <RotateCcw size={14} />}
                              <span>{product.isActive ? 'Archive' : 'Restore'}</span>
                            </button>
                            <button
                              className="action-btn delete-btn"
                              title="Permanently Delete Product"
                              onClick={() => deleteProductPermanently(product)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="admin-empty-state">
                  <PackagePlus size={32} />
                  <h3>No products found</h3>
                  <p>Try modifying your search or filter options, or add a new product.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: ORDERS (FULL CRUD) */}
        {activeTab === 'orders' && (
          <div className="admin-tab-pane">
            <div className="admin-section-header">
              <div>
                <div className="eyebrow"><span /> ORDERS &amp; FULFILLMENT CRUD</div>
                <h1>Orders Management</h1>
                <p>Manage order confirmation, delivery workflows, payment status, and customer details.</p>
              </div>
            </div>

            {/* Order Status Tabs */}
            <div className="admin-orders-tabs">
              {orderStatuses.map(status => (
                <button
                  key={status}
                  className={`admin-orders-tab ${orderFilter === status ? 'active' : ''}`}
                  onClick={() => setOrderFilter(status)}
                >
                  {status === 'all' ? 'All Orders' : status} ({status === 'all' ? orders.length : orders.filter(o => o.status === status).length})
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="admin-search-input" style={{ margin: '14px 0 20px', maxWidth: '420px' }}>
              <Search size={16} />
              <input
                placeholder="Search orders by number, email, or customer name..."
                value={orderSearch}
                onChange={e => setOrderSearch(e.target.value)}
              />
              {orderSearch && <button onClick={() => setOrderSearch('')}><X size={14} /></button>}
            </div>

            {/* Orders Detailed Cards */}
            <div className="admin-orders-grid">
              {visibleOrders.length ? (
                visibleOrders.map(order => (
                  <article className="admin-order-full-card" key={order._id}>
                    <div className="order-full-head">
                      <div>
                        <div className="order-num-row">
                          <b>Order {order.orderNumber}</b>
                          <small>Placed on {new Date(order.createdAt).toLocaleString()}</small>
                        </div>
                        <div className="order-customer-line">
                          <span><b>Customer:</b> {order.shippingAddress?.name || 'Customer'} ({order.email})</span>
                          <span><b>Phone:</b> {order.shippingAddress?.phone || 'Not provided'}</span>
                        </div>
                      </div>
                      <div className="order-head-total">
                        <b>{money(order.total)}</b>
                        <small>{paymentLabels[order.paymentMethod] || order.paymentMethod}</small>
                        {order.paymentReference && <span className="ref-tag">Ref: {order.paymentReference}</span>}
                      </div>
                    </div>

                    <div className="order-full-body">
                      {/* Shipping Address */}
                      <div className="order-shipping-block">
                        <small>DELIVERY ADDRESS</small>
                        <p>{order.shippingAddress?.line1}, {order.shippingAddress?.city} {order.shippingAddress?.postalCode}</p>
                        {order.status === 'cancelled' && (
                          <p style={{ marginTop: '6px', color: '#a32f25', fontWeight: 600 }}>
                            Cancelled {order.cancelledAt ? `on ${new Date(order.cancelledAt).toLocaleString()}` : ''}
                            {order.cancellationSource ? ` (${order.cancellationSource})` : ''}
                            {order.cancelledByEmail ? ` · ${order.cancelledByEmail}` : ''}
                          </p>
                        )}
                      </div>

                      {/* Items */}
                      <div className="order-items-block">
                        <small>ITEMS ORDERED</small>
                        <div className="order-items-chip-list">
                          {order.items?.map((item, idx) => (
                            <div key={idx} className="item-chip">
                              <span>{item.name} × <b>{item.quantity}</b></span>
                              <small>{money(item.unitPrice * item.quantity)}</small>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Order Controls: Update Status, Payment, Cancel */}
                    <div className="order-full-footer">
                      <div className="status-dropdown-group">
                        <label>Order Status:</label>
                        <select
                          value={order.status}
                          disabled={order.status === 'cancelled' || order.status === 'delivered'}
                          onChange={e => updateOrder(order._id, 'status', { status: e.target.value })}
                        >
                          {(nextStatuses[order.status] || [order.status]).map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>

                      <div className="status-dropdown-group">
                        <label>Payment Status:</label>
                        <select
                          value={order.paymentStatus}
                          onChange={e => updateOrder(order._id, 'payment', { paymentStatus: e.target.value })}
                        >
                          <option value="pending">Pending verification</option>
                          <option value="paid">Payment verified (Paid)</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        className="print-receipt-btn"
                        onClick={() => setReceiptOrder(order)}
                      >
                        <Printer size={14} /> Print Receipt
                      </button>

                      {order.status !== 'cancelled' && order.status !== 'delivered' && (
                        <button
                          className="cancel-order-quick-btn"
                          onClick={() => {
                            if (window.confirm(`Cancel order ${order.orderNumber}? Items will be returned to inventory.`)) {
                              updateOrder(order._id, 'status', { status: 'cancelled' });
                            }
                          }}
                        >
                          Cancel Order
                        </button>
                      )}

                      <button
                        type="button"
                        className="action-btn delete-btn"
                        onClick={() => deleteOrder(order)}
                        title="Delete Order"
                      >
                        <Trash2 size={14} /> <span>Delete</span>
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <div className="admin-empty-state">
                  <ShoppingBag size={32} />
                  <h3>No orders match this filter</h3>
                  <p>Try switching status filters or clearing your search query.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: USERS & LOGIN ACTIVITY */}
        {activeTab === 'users' && (
          <div className="admin-tab-pane">
            <div className="admin-section-header">
              <div>
                <div className="eyebrow"><span /> STORE VISITORS &amp; ACCOUNTS</div>
                <h1>Registered Users ({users.length})</h1>
                <p>See how many users have entered the store, their login counts, orders, and account status.</p>
              </div>
            </div>

            <div className="admin-search-input" style={{ marginBottom: '16px', maxWidth: '420px' }}>
              <Search size={16} />
              <input
                placeholder="Search users by name, email, or role..."
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
              />
              {userSearch && <button onClick={() => setUserSearch('')}><X size={14} /></button>}
            </div>

            <div className="admin-products-table-wrap">
              {visibleUsers.length ? (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Logins</th>
                      <th>Orders</th>
                      <th>Total Spent</th>
                      <th>Last Entered</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleUsers.map(u => (
                      <tr key={u._id}>
                        <td>
                          <b>{u.name}</b>
                          <div><small style={{ color: '#657467' }}>{u.email}</small></div>
                        </td>
                        <td><span className="category-pill" style={{ textTransform: 'capitalize' }}>{u.role}</span></td>
                        <td><b>{u.loginCount || 0}</b></td>
                        <td>
                          <b>{u.orderCount || 0}</b>
                          {u.cancelledCount > 0 && <div><small style={{ color: '#a32f25' }}>{u.cancelledCount} cancelled</small></div>}
                        </td>
                        <td><b>{money(u.totalSpent || 0)}</b></td>
                        <td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : '—'}</td>
                        <td>
                          <span className={`status-pill ${u.isActive ? 'status-confirmed' : 'status-cancelled'}`}>
                            {u.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {u.role === 'admin' ? (
                            <span className="category-pill">Owner (Protected)</span>
                          ) : (
                            <div className="table-actions-cell">
                              <button
                                type="button"
                                className="action-btn edit-btn"
                                title={u.isActive ? 'Block this user from signing in' : 'Allow this user to sign in'}
                                onClick={() => toggleUserActive(u)}
                              >
                                {u.isActive ? 'Disable' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                className="action-btn delete-btn"
                                title="Delete user account"
                                onClick={() => deleteUser(u)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="admin-empty-state">
                  <Users size={32} />
                  <h3>No registered users yet</h3>
                  <p>Customer and admin accounts will appear here.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: CUSTOMER MESSAGES & FEEDBACK (CRUD) */}
        {activeTab === 'messages' && (
          <div className="admin-tab-pane">
            <div className="admin-section-header">
              <div>
                <div className="eyebrow"><span /> CUSTOMER INQUIRIES &amp; COMPLAINTS</div>
                <h1>Contact Messages &amp; Feedback</h1>
                <p>Read customer inquiries, order complaints, update their resolution status, and reply directly.</p>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="admin-orders-tabs">
              <button className={`admin-orders-tab ${inquiryFilter === 'all' ? 'active' : ''}`} onClick={() => setInquiryFilter('all')}>
                All Messages ({inquiries.length})
              </button>
              <button className={`admin-orders-tab ${inquiryFilter === 'new' ? 'active' : ''}`} onClick={() => setInquiryFilter('new')}>
                New ({inquiries.filter(i => i.status === 'new').length})
              </button>
              <button className={`admin-orders-tab ${inquiryFilter === 'resolved' ? 'active' : ''}`} onClick={() => setInquiryFilter('resolved')}>
                Resolved ({inquiries.filter(i => i.status === 'resolved').length})
              </button>
            </div>

            <div className="admin-messages-list">
              {visibleInquiries.length ? (
                visibleInquiries.map(item => (
                  <article className={`admin-message-card ${item.status}`} key={item._id}>
                    <div className="message-card-head">
                      <div>
                        <div className="msg-title-row">
                          <b>{item.subject}</b>
                          {item.orderNumber && <span className="msg-order-tag">Order #{item.orderNumber}</span>}
                          <span className={`inquiry-status-pill ${item.status}`}>{item.status}</span>
                        </div>
                        <small>{item.name} &lt;{item.email}&gt; · {new Date(item.createdAt).toLocaleString()}</small>
                      </div>
                      <div className="msg-actions">
                        <button type="button" className="msg-reply-btn" onClick={() => openReplyModal(item)}>
                          <Mail size={13} /> Reply by Email
                        </button>
                        <select
                          className="msg-status-select"
                          value={item.status}
                          onChange={e => setInquiryStatus(item._id, e.target.value)}
                        >
                          <option value="new">Mark as New</option>
                          <option value="resolved">Mark as Resolved</option>
                        </select>
                        <button className="msg-delete-btn" title="Delete Inquiry" onClick={() => deleteInquiry(item._id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="message-card-body">
                      <p>{item.message}</p>
                      {item.adminReply && (
                        <div className="admin-sent-reply-box">
                          <small>
                            REPLIED BY {item.repliedBy || adminUser?.email || 'Admin'}
                            {item.repliedAt ? ` · ${new Date(item.repliedAt).toLocaleString()}` : ''}
                          </small>
                          <p>{item.adminReply}</p>
                        </div>
                      )}
                    </div>
                  </article>
                ))
              ) : (
                <div className="admin-empty-state">
                  <Mail size={32} />
                  <h3>No customer messages</h3>
                  <p>Messages received from the contact form will appear here.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* MODAL: ADD NEW PRODUCT */}
      {showAddProductModal && (
        <div className="overlay modal-overlay admin-modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setShowAddProductModal(false); }}>
          <div className="admin-dialog-card">
            <button className="modal-close icon-button" onClick={() => setShowAddProductModal(false)}><X size={19} /></button>
            <div className="eyebrow"><span /> NEW CATALOG ENTRY</div>
            <h2>Add New Product</h2>
            <form className="admin-dialog-form" onSubmit={createProduct}>
              <label>
                Product Name *
                <input name="name" required minLength="2" maxLength="160" placeholder="e.g. Handmade Ceramic Mug" />
              </label>

              <div className="form-row">
                <label>
                  Category *
                  <select name="category" defaultValue="Home">
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label>
                  Badge (optional)
                  <input name="badge" maxLength="40" placeholder="e.g. Bestseller, New, Limited" />
                </label>
              </div>

              <label>
                Description *
                <textarea name="description" required minLength="10" maxLength="5000" rows="3" placeholder="Thoughtful description of materials, dimensions, and everyday use..." />
              </label>

              <div className="form-row">
                <label>
                  Price (PKR) *
                  <input name="price" type="number" min="0" step="1" required placeholder="2450" />
                </label>
                <label>
                  Compare-at Price (PKR)
                  <input name="compareAtPrice" type="number" min="0" step="1" placeholder="2950" />
                </label>
              </div>

              <div className="form-row">
                <label>
                  Initial Stock Units *
                  <input name="stock" type="number" min="0" step="1" required defaultValue="10" />
                </label>
                <label>
                  Image URL *
                  <input name="image" type="url" required placeholder="https://images.unsplash.com/..." />
                </label>
              </div>

              <div className="admin-dialog-actions">
                <button type="button" className="admin-btn-secondary" onClick={() => setShowAddProductModal(false)}>Cancel</button>
                <button className="admin-btn-primary" disabled={saving}>
                  {saving ? 'Creating Product...' : 'Publish Product'} <Plus size={16} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: FULL EDIT PRODUCT */}
      {editingProduct && (
        <div className="overlay modal-overlay admin-modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setEditingProduct(null); }}>
          <div className="admin-dialog-card">
            <button className="modal-close icon-button" onClick={() => setEditingProduct(null)}><X size={19} /></button>
            <div className="eyebrow"><span /> EDIT CATALOG PIECE</div>
            <h2>Edit "{editingProduct.name}"</h2>
            <form className="admin-dialog-form" onSubmit={saveProductFull}>
              <label>
                Product Name *
                <input name="name" required minLength="2" maxLength="160" defaultValue={editingProduct.name} />
              </label>

              <div className="form-row">
                <label>
                  Category *
                  <select name="category" defaultValue={editingProduct.category}>
                    {categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label>
                  Badge (optional)
                  <input name="badge" maxLength="40" defaultValue={editingProduct.badge || ''} placeholder="e.g. Bestseller, New" />
                </label>
              </div>

              <label>
                Description *
                <textarea name="description" required minLength="10" maxLength="5000" rows="3" defaultValue={editingProduct.description} />
              </label>

              <div className="form-row">
                <label>
                  Price (PKR) *
                  <input name="price" type="number" min="0" step="1" required defaultValue={editingProduct.price} />
                </label>
                <label>
                  Compare-at Price (PKR)
                  <input name="compareAtPrice" type="number" min="0" step="1" defaultValue={editingProduct.compareAtPrice || 0} />
                </label>
              </div>

              <div className="form-row">
                <label>
                  Stock Units *
                  <input name="stock" type="number" min="0" step="1" required defaultValue={editingProduct.stock} />
                </label>
                <label>
                  Image URL *
                  <input name="image" type="url" required defaultValue={editingProduct.image} />
                </label>
              </div>

              <div className="form-checkbox-row">
                <label className="checkbox-label">
                  <input name="isActive" type="checkbox" defaultChecked={editingProduct.isActive} />
                  <span>Visible on public storefront (Active)</span>
                </label>
              </div>

              <div className="admin-dialog-actions">
                <button type="button" className="admin-btn-secondary" onClick={() => setEditingProduct(null)}>Cancel</button>
                <button className="admin-btn-primary" disabled={saving}>
                  {saving ? 'Saving Changes...' : 'Save Product Changes'} <Save size={16} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {replyingInquiry && (
        <div className="overlay modal-overlay admin-modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setReplyingInquiry(null); }}>
          <div className="admin-dialog-card">
            <button className="modal-close icon-button" onClick={() => setReplyingInquiry(null)}><X size={19} /></button>
            <div className="eyebrow"><span /> EMAIL COMPOSER</div>
            <h2>Reply to {replyingInquiry.name}</h2>
            <form className="admin-dialog-form" onSubmit={sendEmailReply}>
              <div className="email-compose-meta">
                <div><span>From:</span> <b>{adminUser?.name || 'Musawir Rehman'} &lt;{adminUser?.email || 'musawirrehman0808@gmail.com'}&gt;</b></div>
                <div><span>To:</span> <b>{replyingInquiry.name} &lt;{replyingInquiry.email}&gt;</b></div>
              </div>
              <label>
                Subject *
                <input value={replySubject} onChange={e => setReplySubject(e.target.value)} required minLength="2" maxLength="200" />
              </label>
              <label>
                Message *
                <textarea value={replyBody} onChange={e => setReplyBody(e.target.value)} required minLength="2" maxLength="4000" rows="7" />
              </label>
              <div className="admin-dialog-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <a
                  className="admin-btn-secondary"
                  href={`mailto:${replyingInquiry.email}?subject=${encodeURIComponent(replySubject)}&body=${encodeURIComponent(replyBody)}`}
                >
                  <ExternalLink size={14} /> Open Mail App
                </a>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button type="button" className="admin-btn-secondary" onClick={() => setReplyingInquiry(null)}>Cancel</button>
                  <button className="admin-btn-primary" disabled={sendingReply}>
                    <Send size={15} /> {sendingReply ? 'Sending Email...' : 'Send Email Reply'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      <ReceiptModal
        order={receiptOrder}
        paymentLabels={paymentLabels}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
