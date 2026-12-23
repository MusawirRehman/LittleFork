import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, Eye, EyeOff, Github, Heart, Instagram, Leaf, Linkedin, LogIn, LogOut, Menu, MessageCircle, Minus, Package, Phone, Plus, Printer, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles, Truck, UserRound, X } from 'lucide-react';
import { demoProducts } from './data/products';
import AdminWorkspace from './components/AdminWorkspace';
import ReceiptModal from './components/ReceiptModal';
import InfoPage, { infoPages } from './pages/InfoPage';

const categories = ['All pieces', 'Home', 'Kitchen', 'Wellness', 'Accessories'];
const money = (value) => `Rs. ${Number(value).toLocaleString('en-PK')}`;
const formValue = (form, name) => form.elements.namedItem(name)?.value?.trim() || '';
const productSlug = product => product.slug || product.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const thumbUrl = url => (url && url.includes('images.unsplash.com')) ? url.replace(/w=\d+/g, 'w=540').replace(/q=\d+/g, 'q=75') : url;
const TikTokIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
  </svg>
);
const socialProfiles = [
  { label: 'GitHub', icon: <Github size={15} />, href: import.meta.env.VITE_GITHUB_URL || 'https://github.com/' },
  { label: 'LinkedIn', icon: <Linkedin size={15} />, href: import.meta.env.VITE_LINKEDIN_URL || 'https://www.linkedin.com/' },
  { label: 'TikTok', icon: <TikTokIcon />, href: import.meta.env.VITE_TIKTOK_URL || 'https://www.tiktok.com/' },
  { label: 'Instagram', icon: <Instagram size={15} />, href: import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/' },
];
const infoSlugFromPath = () => { const match = window.location.pathname.match(/^\/pages\/([^/]+)\/?$/); return match && infoPages[decodeURIComponent(match[1])] ? decodeURIComponent(match[1]) : ''; };
const storedList = key => { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
const whatsAppLink = (number, message) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
const complaintPath = orderNumber => `/pages/contact?orderNumber=${encodeURIComponent(orderNumber)}&subject=${encodeURIComponent(`Complaint about order ${orderNumber}`)}`;

function App() {
  const [products, setProducts] = useState(demoProducts);
  const [category, setCategory] = useState('All pieces');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('featured');
  const [cart, setCart] = useState(() => storedList('lf-cart'));
  const [drawer, setDrawer] = useState(false);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [wishlist, setWishlist] = useState(() => storedList('lf-wishlist'));
  const [pageSlug, setPageSlug] = useState(infoSlugFromPath);
  const [showWishlist, setShowWishlist] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [paymentMethods, setPaymentMethods] = useState([
    { id: 'cod', label: 'Cash on delivery', available: true, instructions: 'Pay the full order total in cash directly to the courier when your parcel arrives.' },
    { id: 'easypaisa', label: 'Easypaisa', available: true, instructions: 'Transfer the order total using Easypaisa:\nAccount Title: Littlefolk Store\nAccount / Mobile Number: 03327210720\n\nEnter your Transaction Reference / ID below before submitting your order.' },
    { id: 'upaisa', label: 'Upaisa', available: true, instructions: 'Transfer the order total using Upaisa:\nAccount Title: Littlefolk Store\nAccount / Mobile Number: 03327210720\n\nEnter your Transaction Reference / ID below before submitting your order.' },
    { id: 'bank_transfer', label: 'Bank transfer', available: true, instructions: 'Transfer the order total using Bank transfer:\nBank: UBL Bank\nAccount Title: Littlefolk Store\nAccount / Mobile Number: 355142178\nIBAN: PK30UNIL0109000355142178\n\nEnter your Transaction Reference / ID below before submitting your order.' },
  ]);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [email, setEmail] = useState('');
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [adminLoginError, setAdminLoginError] = useState('');
  const [adminLoginBusy, setAdminLoginBusy] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [accountOrders, setAccountOrders] = useState([]);
  const [accountPagination, setAccountPagination] = useState({ page: 1, pages: 1, total: 0 });

  // Password visibility states
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Dedicated Orders Modal State
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersTab, setOrdersTab] = useState('mine'); // 'mine' or 'lookup'
  const [trackingEmail, setTrackingEmail] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [editingTrackedOrder, setEditingTrackedOrder] = useState(false);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [trackingError, setTrackingError] = useState('');

  const [adminOpen, setAdminOpen] = useState(() => window.location.pathname === '/admin');
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [supportContact, setSupportContact] = useState({ whatsAppNumber: '923001234567', phone: '+92 300 1234567' });
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const shipping = subtotal >= 5000 || subtotal === 0 ? 0 : 250;
  const activeWhatsApp = supportContact.whatsAppNumber || '923001234567';
  const whatsAppAutoMsg = 'Hello Littlefolk! Thanks for contacting us. What can I help you with?';
  const whatsAppOrderUrl = whatsAppLink(activeWhatsApp, cart.length ? `Hello Littlefolk! I would like to order:\n${cart.map(item => `- ${item.product.name} × ${item.quantity}`).join('\n')}\n\nEstimated total: ${money(subtotal + shipping)}\nPlease confirm availability and delivery details. Thank you.` : whatsAppAutoMsg);
  const selectedPayment = paymentMethods.find(method => method.id === paymentMethod);

  useEffect(() => {
    void loadProducts();
    fetch('/api/v1/auth/me', { credentials: 'include' }).then(r => r.ok ? r.json() : null).then(data => { if (data?.user) { setUser(data.user); setEmail(data.user.email); } }).catch(() => {}).finally(() => setAuthChecked(true));
    fetch('/api/v1/storefront/bootstrap')
      .then(async r => {
        if (r.ok) return r.json();
        const [contactRes, payRes, provRes] = await Promise.all([
          fetch('/api/v1/storefront/contact').then(res => res.ok ? res.json() : null).catch(() => null),
          fetch('/api/v1/storefront/payment-methods').then(res => res.ok ? res.json() : null).catch(() => null),
          fetch('/api/v1/auth/providers').then(res => res.ok ? res.json() : null).catch(() => null),
        ]);
        return { contact: contactRes, paymentMethods: payRes?.paymentMethods, providers: provRes };
      })
      .then(data => {
        if (data?.contact) setSupportContact(data.contact);
        if (data?.paymentMethods?.length) setPaymentMethods(data.paymentMethods);
        if (data?.providers) setGoogleEnabled(Boolean(data.providers.google));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('auth') === 'google') setNotice('Google sign-in successful. Welcome back.');
    if (url.searchParams.get('authError') === 'google') { setShowAccount(true); setAuthError('Google sign-in could not be completed. Please try again or use your email and password.'); }
    if (url.searchParams.has('auth') || url.searchParams.has('authError')) {
      url.searchParams.delete('auth'); url.searchParams.delete('authError');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function syncProductRoute() {
      const match = window.location.pathname.match(/^\/products\/([^/]+)\/?$/);
      if (!match) { setSelected(null); return; }
      const slug = decodeURIComponent(match[1]);
      let product = products.find(item => productSlug(item) === slug);
      if (!product) {
        try {
          const response = await fetch(`/api/v1/products/${encodeURIComponent(slug)}`);
          const data = response.ok ? await response.json() : null;
          product = data?.product;
          if (product && active) setProducts(current => current.some(item => item._id === product._id) ? current : [...current, product]);
        } catch { /* The catalogue request will provide a retry when it completes. */ }
      }
      if (active) setSelected(product || null);
    }
    syncProductRoute();
    window.addEventListener('popstate', syncProductRoute);
    return () => { active = false; window.removeEventListener('popstate', syncProductRoute); };
  }, [products]);

  useEffect(() => {
    const syncInfoRoute = () => { setPageSlug(infoSlugFromPath()); setAdminOpen(window.location.pathname === '/admin'); };
    window.addEventListener('popstate', syncInfoRoute);
    return () => window.removeEventListener('popstate', syncInfoRoute);
  }, []);

  useEffect(() => {
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    const homeTitle = 'Home, Kitchen & Wellness Finds in Pakistan | Littlefolk';
    const homeDescription = 'Shop thoughtful home decor, kitchenware, wellness essentials and everyday accessories in Pakistan. Discover useful, beautiful finds with cash-on-delivery and delivery across Pakistan.';
    const title = selected ? `${selected.name} | Littlefolk Pakistan` : pageSlug ? `${infoPages[pageSlug]?.title || 'Littlefolk'} | Littlefolk Pakistan` : homeTitle;
    const description = selected ? `${selected.description} Shop ${selected.name} online at Littlefolk Pakistan for Rs. ${Number(selected.price).toLocaleString('en-PK')}.` : pageSlug ? infoPages[pageSlug]?.description || homeDescription : homeDescription;
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', canonicalUrl);
    document.querySelector('meta[property="og:image"]')?.setAttribute('content', selected?.image || 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=78');
    document.querySelector('meta[property="og:type"]')?.setAttribute('content', selected ? 'product' : 'website');
    document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', title);
    document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', description);
    document.querySelector('meta[name="twitter:image"]')?.setAttribute('content', selected?.image || 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=78');
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.append(canonical); }
    canonical.href = canonicalUrl;
    const schema = selected ? { '@context': 'https://schema.org', '@type': 'Product', name: selected.name, description: selected.description, image: selected.image, sku: selected.sku || selected._id, offers: { '@type': 'Offer', priceCurrency: 'PKR', price: Number(selected.price).toFixed(2), availability: selected.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: canonicalUrl, itemCondition: 'https://schema.org/NewCondition' } } : pageSlug ? { '@context': 'https://schema.org', '@type': 'WebPage', name: title, description, url: canonicalUrl } : { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Littlefolk', url: window.location.origin, description };
    let jsonLd = document.getElementById('littlefolk-jsonld');
    if (!jsonLd) { jsonLd = document.createElement('script'); jsonLd.id = 'littlefolk-jsonld'; jsonLd.type = 'application/ld+json'; document.head.append(jsonLd); }
    jsonLd.textContent = JSON.stringify(schema);
    return () => { if (selected) jsonLd.remove(); };
  }, [selected, pageSlug]);

  useEffect(() => { try { localStorage.setItem('lf-cart', JSON.stringify(cart)); } catch { setNotice('Your browser could not save the bag on this device.'); } }, [cart]);
  useEffect(() => { try { localStorage.setItem('lf-wishlist', JSON.stringify(wishlist)); } catch { setNotice('Your browser could not save favourites on this device.'); } }, [wishlist]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 2400); return () => clearTimeout(timer); }, [notice]);

  const visibleProducts = useMemo(() => {
    const filtered = products.filter(p => (category === 'All pieces' || p.category === category) && (!showWishlist || wishlist.includes(p._id)) && `${p.name} ${p.category} ${p.description || ''}`.toLowerCase().includes(query.toLowerCase()));
    if (sort === 'price-low') filtered.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') filtered.sort((a, b) => b.price - a.price);
    if (sort === 'newest') filtered.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return filtered;
  }, [products, category, query, sort, showWishlist, wishlist]);

  async function loadProducts() {
    try {
      const firstResponse = await fetch('/api/v1/products?limit=60&page=1');
      if (!firstResponse.ok) return;
      const firstData = await firstResponse.json();
      const allProducts = [...(firstData.products || [])];
      for (let page = 2; page <= (firstData.pagination?.pages || 1); page += 1) {
        const response = await fetch(`/api/v1/products?limit=60&page=${page}`);
        if (!response.ok) return;
        const data = await response.json();
        allProducts.push(...(data.products || []));
      }
      if (allProducts.length > 0) {
        setProducts(allProducts);
        setCart(current => current.map(item => {
          const fresh = allProducts.find(product => product._id === item.product._id) || allProducts.find(product => product.name.toLowerCase() === String(item.product.name || '').toLowerCase());
          return fresh ? { ...item, product: fresh, quantity: Math.min(item.quantity, fresh.stock, 10) } : item;
        }).filter(item => item.quantity > 0));
      }
    } catch {}
  }

  function addToCart(product) {
    if (product.stock < 1) { setNotice(`${product.name} is currently out of stock`); return; }
    setCart(current => {
      const found = current.find(item => item.product._id === product._id);
      return found ? current.map(item => item.product._id === product._id ? { ...item, quantity: Math.min(item.quantity + 1, product.stock, 10) } : item) : [...current, { product, quantity: 1 }];
    });
    setOrderSuccess(null);
    setCheckout(false);
    setNotice(`${product.name} added to your bag`);
    setDrawer(true);
  }

  function updateQuantity(id, delta) {
    setCart(current => current.map(item => item.product._id === id ? { ...item, quantity: Math.min(item.quantity + delta, item.product.stock, 10) } : item).filter(item => item.quantity > 0));
  }

  function toggleWish(id) { setWishlist(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]); }

  function openProduct(product) {
    setPageSlug('');
    window.history.pushState({}, '', `/products/${encodeURIComponent(productSlug(product))}`);
    setSelected(product);
  }

  function closeProduct() {
    setSelected(null);
    if (window.location.pathname.startsWith('/products/')) window.history.pushState({}, '', '/');
  }

  function navigatePage(path) {
    window.history.pushState({}, '', path);
    setPageSlug(infoSlugFromPath());
    setAdminOpen(false);
    setSelected(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateToShop(nextCategory = 'All pieces') {
    setCategory(nextCategory); setQuery(''); setShowWishlist(false); setSelected(null);
    if (pageSlug || window.location.pathname.startsWith('/products/')) { window.history.pushState({}, '', '/'); setPageSlug(''); }
    requestAnimationFrame(() => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }));
  }

  async function placeOrder(event) {
    event.preventDefault(); setBusy(true); setCheckoutError('');
    const form = event.currentTarget;
    const submittedEmail = formValue(form, 'email') || checkoutEmail;
    try {
      const response = await fetch('/api/v1/orders', { method: 'POST', credentials: user ? 'include' : 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: submittedEmail, items: cart.map(item => ({ productId: item.product._id, name: item.product.name, quantity: item.quantity })), shippingAddress: { name: formValue(form, 'name'), phone: formValue(form, 'phone'), line1: formValue(form, 'address'), city: formValue(form, 'city'), postalCode: formValue(form, 'postal'), country: 'PK' }, paymentMethod, paymentReference: formValue(form, 'paymentReference') }) });
      let data = null;
      try { data = await response.json(); } catch { /* Non-JSON response */ }
      if (!data) throw new Error(response.status >= 500 ? 'The shop server could not be reached. Please try again shortly.' : 'The server returned an invalid response. Please try again.');
      if (!response.ok) { const firstIssue = data.issues?.[0]?.message; const fields = data.issues?.map(issue => issue.field).filter(Boolean) || []; const fieldMessage = fields.length ? `Please check: ${[...new Set(fields)].join(', ')}.` : ''; throw new Error(data.message === 'Please check the submitted fields.' ? (firstIssue || fieldMessage || 'Please check your name, email, phone, address, city and postal code, then try again.') : (data.message || 'Your order could not be placed. Please try again.')); }
      setCart([]); setCheckoutEmail(''); setOrderSuccess({ ...data.order, notification: data.notification }); setCheckout(false);
      void loadProducts();
      if (user) void loadAccountOrders(1, false);
    } catch (error) { setCheckoutError(error.message || 'Please try again.'); }
    finally { setBusy(false); }
  }

  async function openOrdersModal(tab = 'mine') {
    setTrackingError('');
    setTrackedOrder(null);
    setEditingTrackedOrder(false);
    setOrdersTab(user ? tab : 'lookup');
    setOrdersOpen(true);
    if (user) {
      await loadAccountOrders(1, false);
    }
  }

  function viewSpecificOrder(order) {
    setTrackingNumber(order.orderNumber);
    setTrackingEmail(order.email);
    setTrackedOrder(order);
    setEditingTrackedOrder(false);
    setTrackingError('');
  }

  async function lookupCustomerOrder(event) {
    event.preventDefault(); setTrackingBusy(true); setTrackingError('');
    const form = event.currentTarget;
    const orderNumber = formValue(form, 'orderNumber');
    const address = formValue(form, 'email');
    try {
      const response = await fetch(`/api/v1/orders/lookup/${encodeURIComponent(orderNumber)}?email=${encodeURIComponent(address)}`, { credentials: 'include' });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.order) throw new Error(data?.message || 'Order details could not be loaded. Please check your order number and email.');
      setTrackingNumber(orderNumber); setTrackingEmail(address); setTrackedOrder(data.order); setEditingTrackedOrder(false);
    } catch (error) { setTrackingError(error.message || 'Please try again.'); }
    finally { setTrackingBusy(false); }
  }

  async function cancelTrackedOrder(targetOrderNumber, targetEmail) {
    const num = targetOrderNumber || trackingNumber || trackedOrder?.orderNumber;
    const em = targetEmail || trackingEmail || trackedOrder?.email || email;
    if (!num || !em || !window.confirm(`Cancel order ${num}?`)) return;
    setTrackingBusy(true); setTrackingError('');
    try {
      const response = await fetch(`/api/v1/orders/lookup/${encodeURIComponent(num)}/cancel`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.order) throw new Error(data?.message || 'The order could not be cancelled. Please try again.');
      setTrackedOrder(data.order); setEditingTrackedOrder(false); setNotice(data.notification === 'queued' ? 'Order cancelled. A cancellation email is on its way.' : 'Order cancelled successfully.');
      void loadProducts();
      if (user) await loadAccountOrders(1, false);
    } catch (error) { setTrackingError(error.message || 'Please try again.'); }
    finally { setTrackingBusy(false); }
  }

  async function saveTrackedOrder(event) {
    event.preventDefault(); setTrackingBusy(true); setTrackingError('');
    const form = event.currentTarget;
    const items = [...form.querySelectorAll('[data-order-product]')].map(input => ({ productId: input.dataset.orderProduct, quantity: Number(input.value) })).filter(item => item.quantity > 0);
    if (!items.length) { setTrackingError('Keep at least one item in the order.'); setTrackingBusy(false); return; }
    try {
      const num = trackingNumber || trackedOrder?.orderNumber;
      const em = trackingEmail || trackedOrder?.email || email;
      const response = await fetch(`/api/v1/orders/lookup/${encodeURIComponent(num)}`, { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, items, shippingAddress: { name: formValue(form, 'customerName'), phone: formValue(form, 'phone'), line1: formValue(form, 'address'), city: formValue(form, 'city'), postalCode: formValue(form, 'postalCode'), country: trackedOrder?.shippingAddress?.country || 'PK' } }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.order) throw new Error(data?.message || 'Order changes could not be saved. Please try again.');
      setTrackedOrder(data.order); setEditingTrackedOrder(false); setNotice(data.notification === 'queued' ? 'Order update saved. Revised confirmation email is on its way.' : 'Order update saved successfully.');
      void loadProducts();
      if (user) await loadAccountOrders(1, false);
    } catch (error) { setTrackingError(error.message || 'Please try again.'); }
    finally { setTrackingBusy(false); }
  }

  async function loadAccountOrders(page = 1, append = false, accountUser = user) {
    if (!accountUser) return;
    try {
      const response = await fetch(`/api/v1/orders/mine?page=${page}&limit=20`, { credentials: 'include' });
      if (!response.ok) return;
      const data = await response.json();
      setAccountOrders(current => append ? [...current, ...(data.orders || [])] : (data.orders || []));
      setAccountPagination(data.pagination || { page: 1, pages: 1, total: (data.orders || []).length });
    } catch {}
  }

  async function submitAuth(event) {
    event.preventDefault(); setAuthError('');
    const form = event.currentTarget;
    const payload = { email: form.email.value, password: form.password.value, ...(authMode === 'register' ? { name: form.name.value } : {}) };
    try {
      const response = await fetch(`/api/v1/auth/${authMode === 'register' ? 'register' : 'login'}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) {
        const shortPassword = data.issues?.some(issue => issue.field === 'password' && issue.message.includes('at least'));
        if (shortPassword) throw new Error('Password must be at least 8 characters.');
        throw new Error(data.message || 'Could not sign in.');
      }
      setUser(data.user);
      setEmail(data.user.email);
      setTrackedOrder(null);
      setTrackingEmail('');
      setTrackingNumber('');
      setOrderSuccess(null);
      setAuthError('');
      setShowAccount(false);
      if (authMode === 'register') {
        setNotice('Welcome to Littlefolk! Your account has been created.');
        navigatePage('/');
      } else {
        setNotice('You are signed in. Welcome back to Littlefolk!');
        if (window.location.pathname !== '/' && window.location.pathname !== '/admin') {
          navigatePage('/');
        }
      }
      await loadAccountOrders(1, false, data.user);
    } catch (error) { setAuthError(error.message || 'Please try again.'); }
  }

  async function sendPasswordResetCode(address) {
    setAuthError(''); setAuthNotice('');
    try {
      const response = await fetch('/api/v1/auth/password/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: address }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.message || 'The email request could not be sent. Please try again shortly.');
      setEmail(address); setAuthMode('reset'); setAuthNotice(data.message);
    } catch (error) { setAuthError(error.message || 'Please try again.'); }
  }

  async function requestPasswordReset(event) {
    event.preventDefault();
    await sendPasswordResetCode(event.currentTarget.email.value.trim());
  }

  async function resendPasswordResetCode(event) {
    const address = event.currentTarget.form?.elements.namedItem('email')?.value?.trim() || email;
    await sendPasswordResetCode(address);
  }

  async function submitPasswordReset(event) {
    event.preventDefault(); setAuthError(''); setAuthNotice('');
    const form = event.currentTarget;
    if (form.newPassword.value !== form.confirmPassword.value) { setAuthError('The new passwords do not match.'); return; }
    try {
      const response = await fetch('/api/v1/auth/password/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.email.value.trim(), code: form.code.value.trim(), newPassword: form.newPassword.value }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.message || 'The password could not be reset. Please try again.');
      setAuthMode('login'); setAuthNotice(data.message); setAuthError('');
    } catch (error) { setAuthError(error.message || 'Please try again.'); }
  }

  async function submitAdminLogin(event) {
    event.preventDefault();
    setAdminLoginError('');
    setAdminLoginBusy(true);
    const form = event.currentTarget;
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email.value, password: form.password.value }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Invalid admin email or password.');
      if (data.user?.role !== 'admin') {
        await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
        throw new Error('This account does not have admin access. Enter the admin email and password.');
      }
      setUser(data.user);
      setEmail(data.user.email);
      setAdminLoginError('');
      setNotice('Welcome to the Littlefolk Admin Dashboard.');
    } catch (error) {
      setAdminLoginError(error.message || 'Could not sign in to admin panel.');
    } finally {
      setAdminLoginBusy(false);
    }
  }

  async function signOut() {
    await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    setUser(null);
    setEmail('');
    setCheckoutEmail('');
    setAccountOrders([]);
    setAccountPagination({ page: 1, pages: 1, total: 0 });
    setTrackedOrder(null);
    setTrackingEmail('');
    setTrackingNumber('');
    setTrackingError('');
    setOrderSuccess(null);
    setShowAccount(false);
    setNotice('You are signed out.');
  }

  async function changePassword(event) {
    event.preventDefault(); setAuthError(''); const form = event.currentTarget;
    try {
      const response = await fetch('/api/v1/auth/change-password', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: form.currentPassword.value, newPassword: form.newPassword.value }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Could not change password.');
      form.reset(); setNotice('Password updated. Other sessions were signed out.');
    } catch (error) { setAuthError(error.message); }
  }

  function openAccount() {
    setAuthError('');
    setAuthNotice('');
    setShowAccount(true);
  }

  function openAdmin() {
    window.history.pushState({}, '', '/admin');
    setShowAccount(false);
    setAdminOpen(true);
  }

  function closeAdmin() {
    window.history.pushState({}, '', '/');
    setAdminOpen(false);
  }

  if (adminOpen) {
    return (
      <>
        {!authChecked && (
          <div className="admin-access-gate">
            <div className="admin-login-card" style={{ textAlign: 'center' }}>
              <div className="admin-login-badge"><ShieldCheck size={14} /> LITTLEFOLK ADMIN</div>
              <h1>Loading…</h1>
            </div>
          </div>
        )}
        {authChecked && user?.role === 'admin' && (
          <AdminWorkspace onClose={closeAdmin} onLogout={signOut} adminUser={user} onProductsChanged={loadProducts} />
        )}
        {authChecked && user?.role !== 'admin' && (
          <div className="admin-access-gate">
            <section className="admin-login-card">
              <div className="admin-login-badge"><ShieldCheck size={14} /> ADMIN PORTAL</div>
              <h1>Admin Sign In</h1>
              <p>{user ? `Signed in as ${user.email}. Please sign in with an admin account to continue.` : 'Sign in with your admin email and password to continue.'}</p>
              <form className="auth-form" onSubmit={submitAdminLogin}>
                <label>Email address<input type="email" name="email" required autoComplete="email" placeholder="Enter admin email" /></label>
                <label>
                  Password
                  <div className="password-input-wrap">
                    <input type={showAdminPassword ? 'text' : 'password'} name="password" required minLength="8" autoComplete="current-password" placeholder="Enter password" />
                    <button type="button" className="password-eye-btn" onClick={() => setShowAdminPassword(!showAdminPassword)} aria-label="Toggle password visibility">
                      {showAdminPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>
                {adminLoginError && <div className="auth-error" role="alert">{adminLoginError}</div>}
                <button className="checkout-button" disabled={adminLoginBusy}>
                  {adminLoginBusy ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} />
                </button>
              </form>
              <div className="auth-bottom-footer">
                {user && (
                  <button type="button" className="auth-text-button" style={{ margin: 0 }} onClick={signOut}>
                    Sign out of {user.email}
                  </button>
                )}
                <button type="button" className="auth-text-button" style={{ margin: 0 }} onClick={closeAdmin}>Back to Store</button>
              </div>
            </section>
          </div>
        )}
        {notice && <div className="toast" role="status"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}
      </>
    );
  }

  return <div className="storefront">
    <div className="announcement"><Sparkles size={13} /> A little something for your everyday <span className="announcement-dot">·</span> Free delivery on orders over Rs. 5,000</div>
    <header className="site-header">
      <div className="header-left">
        <button className="mobile-menu icon-button" aria-label="Open menu" onClick={() => setMenuOpen(!menuOpen)}><Menu size={20} /></button>
        <a className="brand" href="/" aria-label="Littlefolk home" onClick={event => { event.preventDefault(); navigatePage('/'); }} >little<span>folk</span><i>®</i></a>
      </div>
      <nav className={`main-nav ${menuOpen ? 'nav-open' : ''}`} aria-label="Main navigation">
        <a className="nav-item" href="/#shop" onClick={event => { event.preventDefault(); setMenuOpen(false); navigateToShop(); }}>Shop all</a>
        <a className="nav-item" href="/#shop" onClick={event => { event.preventDefault(); setMenuOpen(false); navigateToShop('Home'); }}>Home goods</a>
        <a className="nav-item" href="/#story" onClick={event => { if (pageSlug) { event.preventDefault(); navigatePage('/'); requestAnimationFrame(() => document.getElementById('story')?.scrollIntoView({ behavior: 'smooth' })); } setMenuOpen(false); }}>Our story</a>
        <button className="nav-item" onClick={() => { setMenuOpen(false); openOrdersModal(); }}>
          <Package size={15} /> <span>Orders</span>
        </button>
        <a className="nav-item" href="/pages/contact" onClick={event => { event.preventDefault(); setMenuOpen(false); navigatePage('/pages/contact'); }}>
          <Phone size={14} /> <span>Contact us</span>
        </a>
      </nav>
      <div className="header-actions">
        <label className="search-box">
          <Search size={16} />
          <input aria-label="Search products" placeholder="Search pieces..." value={query} onChange={e => { const nextQuery = e.target.value; setQuery(nextQuery); if (nextQuery.trim()) { setCategory('All pieces'); setShowWishlist(false); requestAnimationFrame(() => document.getElementById('product-results-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); } else { document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }); } }} />
          <kbd>⌘ K</kbd>
        </label>
        <button className={`icon-button wish-header ${showWishlist ? 'is-loved' : ''}`} aria-label={`Wishlist, ${wishlist.length} items`} onClick={() => { setCategory('All pieces'); setQuery(''); setShowWishlist(!showWishlist); document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }); setNotice(!showWishlist ? `Showing ${wishlist.length} saved favourite${wishlist.length === 1 ? '' : 's'}` : 'Showing all pieces'); }}>
          <Heart size={19} fill={showWishlist ? 'currentColor' : 'none'} />
        </button>
        {user ? (
          <button className="icon-button account-button" onClick={openAccount} aria-label={`Account for ${user.name}`} title={`Signed in as ${user.name}`}>
            <UserRound size={18} />
          </button>
        ) : (
          <button className="signin-nav-button" onClick={() => { setAuthMode('login'); openAccount(); }}>
            <LogIn size={15} /><span>Sign In</span>
          </button>
        )}
        <button className="bag-button" onClick={() => setDrawer(true)}>
          <ShoppingBag size={16} /><span>Bag</span><b>{cartCount}</b>
        </button>
      </div>
    </header>

    {pageSlug ? <InfoPage slug={pageSlug} onNavigate={navigatePage} /> : <main id="top">
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span></span> CONSIDERED GOODS FOR EVERYDAY LIVING</div><h1>Make room for<br /><em>the good stuff.</em></h1><p>Thoughtful finds for slower mornings, cozier corners, and little everyday joys.</p><a className="primary-link" href="#shop">Find your favourites <ArrowRight size={16} /></a><div className="hero-note"><div className="avatar-stack"><span>✿</span><span>✦</span><span>♥</span></div><span>A thoughtful edit for <b>everyday homes</b></span></div></div>
        <div className="hero-visual"><img src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=78" alt="Warm, welcoming living room with natural textures" fetchPriority="high" decoding="async" /><div className="hero-sticker"><Leaf size={17} /><span>Made for<br />your everyday</span></div><div className="hero-caption"><span>01 / THE SLOW LIVING EDIT</span><ArrowUpRight size={16} /></div></div>
        <div className="hero-index">LITTLE THINGS<br />LOVELY LIVING</div>
      </section>
      <section className="promise-strip" aria-label="Shopping benefits"><div><Truck /><span><b>Free delivery</b><small>On orders over Rs. 5,000</small></span></div><div><ShieldCheck /><span><b>Return support</b><small>Request help within 7 days</small></span></div><div><Leaf /><span><b>Thoughtful finds</b><small>Useful things for everyday</small></span></div><div><Heart /><span><b>Cash on delivery</b><small>Pay when your parcel arrives</small></span></div></section>
      <section className="shop-section" id="shop"><div className="shop-heading"><div><div className="eyebrow"><span></span> THE LITTLEFOLK EDIT</div><h2>Good things, <em>gathered.</em></h2><p>Useful, beautiful, and made to be enjoyed every day.</p></div><a href="#shop" className="text-link" onClick={() => { setCategory('All pieces'); setQuery(''); }}>View all pieces <ArrowRight size={15} /></a></div>
        <div className="shop-controls"><div className="category-tabs" role="tablist" aria-label="Product categories">{categories.map(name => <button key={name} role="tab" aria-selected={category === name} className={category === name ? 'category-tab active' : 'category-tab'} onClick={() => { setCategory(name); setShowWishlist(false); }}>{name}</button>)}</div><label className="sort-select"><SlidersHorizontal size={15} /><span>Sort:</span><select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="newest">Recently added</option></select><ChevronDown size={13} /></label></div>
        <div className="results-label" id="product-results-anchor"><span>{visibleProducts.length} lovely {visibleProducts.length === 1 ? 'find' : 'finds'}</span>{query && <button onClick={() => setQuery('')}>Clear search <X size={12} /></button>}</div>
        {visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product, index) => <article className="product-card" key={product._id}><a className="product-image" href={`/products/${encodeURIComponent(productSlug(product))}`} onClick={e => { e.preventDefault(); openProduct(product); }} aria-label={`View ${product.name}`}><img src={thumbUrl(product.image)} alt={product.name} loading={index > 3 ? 'lazy' : 'eager'} decoding="async" onError={e => { if (e.currentTarget.dataset.fallback) return; e.currentTarget.dataset.fallback = 'true'; e.currentTarget.src = 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=540&q=75'; }} />{product.badge && <span className="product-badge">{product.badge}</span>}<span className="quick-view">Quick view <ArrowUpRight size={14} /></span></a><button className={`heart-button ${wishlist.includes(product._id) ? 'is-loved' : ''}`} aria-label={wishlist.includes(product._id) ? 'Remove from favourites' : 'Add to favourites'} onClick={() => toggleWish(product._id)}><Heart size={17} fill={wishlist.includes(product._id) ? 'currentColor' : 'none'} /></button><div className="product-meta"><div className="product-title-row"><h3><a href={`/products/${encodeURIComponent(productSlug(product))}`} onClick={e => { e.preventDefault(); openProduct(product); }}>{product.name}</a></h3><span>{money(product.price)}</span></div><div className="product-sub-row"><span>{product.category}</span><span>{product.stock > 0 ? 'In stock' : 'Sold out'}</span></div><button className="add-button" disabled={!product.stock} onClick={() => addToCart(product)}><span>{product.stock ? 'Add to bag' : 'Sold out'}</span>{product.stock > 0 && <Plus size={15} />}</button></div></article>)}</div> : <div className="empty-state"><Search size={24} /><h3>No little finds here</h3><p>Try a different search or browse all pieces.</p><button onClick={() => { setCategory('All pieces'); setQuery(''); }}>Show everything</button></div>}
        <div className="browse-more"><span>Good things take time to find.</span><ArrowDown size={15} /><span>You've seen {visibleProducts.length} of {products.length} pieces</span></div>
      </section>
      <section className="story-band" id="story"><div className="story-photo"><img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85" alt="Natural materials and calming home details" loading="lazy" /></div><div className="story-copy"><div className="eyebrow"><span></span> A NOTE FROM US</div><h2>A little less rush.<br /><em>A little more lovely.</em></h2><p>We believe the everyday deserves a little more thought. So we seek out useful, lasting things, made with care and chosen to bring a bit of joy to the small moments.</p><a href="#shop" className="text-link">A little about us <ArrowRight size={15} /></a></div></section>
    </main>}

    <footer className="site-footer">
      <div className="footer-main">
        <div>
          <a className="brand footer-brand" href="/" onClick={event => { event.preventDefault(); navigatePage('/'); }}>little<span>folk</span><i>®</i></a>
          <p>Thoughtful little things for everyday living.</p>
          <div className="socials">{socialProfiles.map(profile => <a key={profile.label} href={profile.href} target="_blank" rel="noopener noreferrer" aria-label={`Littlefolk on ${profile.label}`} title={profile.label}>{profile.icon}</a>)}</div>
        </div>
        <div>
          <b>Come on in</b>
          <a href="/#shop" onClick={event => { event.preventDefault(); navigateToShop(); }}>Shop all</a>
          <a href="/#shop" onClick={event => { event.preventDefault(); navigateToShop('Home'); }}>Home &amp; living</a>
          <a href="/#shop" onClick={event => { event.preventDefault(); navigateToShop('Wellness'); }}>Wellness</a>
        </div>
        <div>
          <b>Here to help</b>
          <a href="/pages/shipping-returns" onClick={event => { event.preventDefault(); navigatePage('/pages/shipping-returns'); }}>Delivery &amp; returns</a>
          <a href="/pages/faq" onClick={event => { event.preventDefault(); navigatePage('/pages/faq'); }}>FAQs</a>
          <a href="/pages/contact" onClick={event => { event.preventDefault(); navigatePage('/pages/contact'); }}>Contact us</a>
        </div>
        <div className="newsletter">
          <b>Need a hand?</b>
          <p>Questions about a product, delivery, or an order? Our customer care page has the right contact details.</p>
          <a className="footer-contact-link" href="/pages/contact" onClick={event => { event.preventDefault(); navigatePage('/pages/contact'); }}>Visit customer care <ArrowRight size={16} /></a>
        </div>
      </div>

      <div className="footer-support-grid">
        <div className="footer-support-card">
          <MessageCircle size={20} />
          <h4>Email support</h4>
          <p>Use the secure contact form below to reach the shop.</p>
          <small>Include your order number when asking about an order.</small>
          <a href="/pages/contact" onClick={event => { event.preventDefault(); navigatePage('/pages/contact'); }}>
            Open contact form <ArrowRight size={13} />
          </a>
        </div>
        <div className="footer-support-card">
          <Phone size={20} />
          <h4>WhatsApp support</h4>
          <p><b>{supportContact.phone || '+92 300 1234567'}</b></p>
          <small>Click below to chat with us directly on WhatsApp with our team.</small>
          <a href={whatsAppLink(activeWhatsApp, whatsAppAutoMsg)}>
            Chat on WhatsApp <ArrowRight size={13} />
          </a>
        </div>
        <div className="footer-support-card">
          <Truck size={20} />
          <h4>Order tracking</h4>
          <p>View, edit, or cancel your orders online anytime.</p>
          <small>Check any order status using your order number and checkout email.</small>
          <button className="footer-support-btn" onClick={() => openOrdersModal()}>
            Check &amp; manage orders <ArrowRight size={13} />
          </button>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© 2026 Littlefolk. Made for your everyday.</span>
        <span><a href="/pages/privacy" onClick={event => { event.preventDefault(); navigatePage('/pages/privacy'); }}>Privacy</a> · <a href="/pages/terms" onClick={event => { event.preventDefault(); navigatePage('/pages/terms'); }}>Terms</a> · <a href="/pages/shipping-returns" onClick={event => { event.preventDefault(); navigatePage('/pages/shipping-returns'); }}>Returns</a></span>
        <span>PKR ₨ &nbsp; · &nbsp; Pakistan</span>
      </div>
    </footer>

    {drawer && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) { setDrawer(false); setCheckout(false); setOrderSuccess(null); } }}><aside className="cart-drawer" aria-label="Shopping bag"><div className="drawer-head"><div><div className="eyebrow"><span></span> YOUR LITTLE FINDS</div><h2>{checkout ? 'Delivery details' : 'Your bag'} <small>({cartCount})</small></h2></div><button className="icon-button" onClick={() => { setDrawer(false); setCheckout(false); setOrderSuccess(null); }} aria-label="Close bag"><X size={20} /></button></div>{orderSuccess ? <div className="order-success" role="status"><div className="order-success-icon"><Check size={24} /></div><div className="eyebrow"><span></span> ORDER RECEIVED</div><h3>You have ordered these things</h3>{orderSuccess.items && orderSuccess.items.length > 0 && <div className="order-items-summary">{orderSuccess.items.map((item, i) => <div key={i} className="order-item-row"><span>{item.name} × {item.quantity}</span><b>{money(item.unitPrice * item.quantity)}</b></div>)}</div>}<p>Order <b>{orderSuccess.orderNumber}</b> will be delivered within 24 hours.</p><div className="order-success-total"><span>Total · {orderSuccess.paymentMethod === 'cod' ? 'Cash on delivery' : paymentMethods.find(method => method.id === orderSuccess.paymentMethod)?.label || orderSuccess.paymentMethod}</span><b>{money(orderSuccess.total)}</b></div>{orderSuccess.paymentInstructions && <div className="payment-instructions success">{orderSuccess.paymentInstructions}</div>}<small>{orderSuccess.notification === 'queued' ? `Your confirmation email is on its way to ${orderSuccess.email || 'your email'}. Please check your inbox and spam folder.` : 'Email updates are unavailable right now. Please contact the shop.'}</small><button type="button" className="print-receipt-btn" style={{ width: '100%', justifyContent: 'center', marginTop: '10px' }} onClick={() => setReceiptOrder(orderSuccess)}><Printer size={15} /> Print / Save Receipt</button><a className="order-complaint-link" href={complaintPath(orderSuccess.orderNumber)} onClick={event => { event.preventDefault(); setDrawer(false); setOrderSuccess(null); navigatePage(complaintPath(orderSuccess.orderNumber)); }}>Order not received or something wrong? Submit a complaint</a><button className="checkout-button" onClick={() => { setOrderSuccess(null); setDrawer(false); setNotice(`Order ${orderSuccess.orderNumber} placed — thank you!`); }}>Continue shopping <ArrowRight size={16} /></button></div> : checkout ? <><button className="back-link" onClick={() => setCheckout(false)}><ArrowLeft size={14} /> Back to bag</button><form className="checkout-form" onSubmit={placeOrder}><p>Guest checkout — no account is required. Choose your preferred payment method below.</p><fieldset className="payment-options"><legend>Payment method</legend>{paymentMethods.map(method => <label key={method.id} className={`payment-option ${paymentMethod === method.id ? 'selected' : ''} ${!method.available ? 'unavailable' : ''}`}><input type="radio" name="paymentMethod" value={method.id} checked={paymentMethod === method.id} disabled={!method.available} onChange={() => setPaymentMethod(method.id)} /><span><b>{method.label}</b><small>{method.available ? method.id === 'cod' ? 'Pay when your parcel arrives' : 'Manual transfer · admin verification required' : 'Account details not configured yet'}</small></span></label>)}</fieldset>{selectedPayment && <div className="payment-instructions">{selectedPayment.instructions}</div>}{paymentMethod !== 'cod' && <label>Transaction reference / ID *<input name="paymentReference" required minLength="3" maxLength="120" autoComplete="off" placeholder="Enter Transaction ID / Reference" /></label>}{checkoutError && <div className="checkout-error" role="alert">{checkoutError}</div>}<label>Full name<input name="name" required autoComplete="name" /></label><label>Email address<input name="email" type="email" value={checkoutEmail} onChange={e => setCheckoutEmail(e.target.value)} placeholder="Enter email for order confirmation" required autoComplete="off" /></label><label>Phone number<input name="phone" required autoComplete="tel" placeholder="03XX XXXXXXX" /></label><label>Delivery address<input name="address" required autoComplete="street-address" /></label><div className="form-row"><label>City<input name="city" required autoComplete="address-level2" /></label><label>Postal code<input name="postal" required autoComplete="postal-code" /></label></div><div className="checkout-total"><span>Total incl. delivery</span><b>{money(subtotal + shipping)}</b></div><button className="checkout-button" disabled={busy || !cart.length}>{busy ? 'Placing order…' : `Place order · ${selectedPayment?.label || 'Cash on delivery'}`} <ArrowRight size={16} /></button><small className="secure-note"><ShieldCheck size={13} /> Your details are sent securely to the shop.</small></form></> : cart.length ? <><div className="cart-items">{cart.map(item => <div className="cart-item" key={item.product._id}><img src={item.product.image} alt="" /><div className="cart-item-copy"><b>{item.product.name}</b><small>{money(item.product.price)}</small><div className="quantity"><button onClick={() => updateQuantity(item.product._id, -1)} aria-label="Remove one"><Minus size={12} /></button><span>{item.quantity}</span><button onClick={() => updateQuantity(item.product._id, 1)} aria-label="Add one"><Plus size={12} /></button></div></div><b className="line-price">{money(item.product.price * item.quantity)}</b></div>)}</div><div className="cart-bottom"><div className="delivery-progress"><div><Truck size={15} />{subtotal >= 5000 ? 'You unlocked free delivery!' : `Add ${money(5000 - subtotal)} for free delivery`}</div><div className="progress-track"><span style={{ width: `${Math.min(subtotal / 5000 * 100, 100)}%` }} /></div></div><div className="subtotal-row"><span>Subtotal</span><b>{money(subtotal)}</b></div><div className="subtotal-row"><span>Delivery</span><b>{shipping ? money(shipping) : 'Free'}</b></div>{whatsAppOrderUrl && <a className="whatsapp-order-button" href={whatsAppOrderUrl}><MessageCircle size={16} /> Ask or order on WhatsApp</a>}<button className="checkout-button" onClick={() => { setCheckoutError(''); setOrderSuccess(null); setCheckout(true); }}>Continue to checkout <ArrowRight size={16} /></button><div className="secure-note"><ShieldCheck size={13} /> Secure checkout · Cash on delivery</div></div></> : <div className="empty-cart"><ShoppingBag size={28} /><h3>Your bag is taking a little nap.</h3><p>Let's find it something lovely.</p><button className="primary-link" onClick={() => setDrawer(false)}>Explore the shop <ArrowRight size={14} /></button></div>}</aside></div>}

    {selected && <div className="overlay modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) closeProduct(); }}><section className="product-modal"><button className="modal-close icon-button" onClick={closeProduct} aria-label="Close"><X size={20} /></button><div className="modal-image"><img src={selected.image} alt={selected.name} decoding="async" /></div><div className="modal-details"><div className="eyebrow"><span></span> {selected.category}</div><h2>{selected.name}</h2><div className="modal-price">{money(selected.price)} {selected.compareAtPrice > selected.price && <del>{money(selected.compareAtPrice)}</del>}</div><p>{selected.description}</p><div className="stock-note"><span></span> {selected.stock > 0 ? `${selected.stock} pieces ready to ship` : 'Currently out of stock'}</div><button className="checkout-button" disabled={!selected.stock} onClick={() => { addToCart(selected); closeProduct(); setDrawer(true); }}>Add to bag <Plus size={16} /></button><div className="modal-promise"><Truck size={15} /> Free delivery over Rs. 5,000</div></div></section></div>}

    {/* Dedicated Orders Management Modal */}
    {ordersOpen && (
      <div className="overlay modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setOrdersOpen(false); }}>
        <section className="orders-modal-dialog">
          <button className="modal-close icon-button" onClick={() => setOrdersOpen(false)} aria-label="Close"><X size={19} /></button>
          <div className="eyebrow"><span /> ORDER MANAGEMENT &amp; TRACKING</div>
          <h2>Your Orders</h2>

          {/* If user is logged in, show tabs for My Orders and Track Guest Order */}
          {user && (
            <div className="orders-tabs">
              <button className={`orders-tab ${ordersTab === 'mine' ? 'active' : ''}`} onClick={() => { setOrdersTab('mine'); setTrackedOrder(null); setEditingTrackedOrder(false); setTrackingError(''); }}>
                My Orders ({accountOrders.length})
              </button>
              <button className={`orders-tab ${ordersTab === 'lookup' ? 'active' : ''}`} onClick={() => { setOrdersTab('lookup'); setTrackedOrder(null); setEditingTrackedOrder(false); setTrackingError(''); }}>
                Track Other / Guest Order
              </button>
            </div>
          )}

          {/* 1. If viewing or editing a specific order */}
          {trackedOrder ? (
            <div className="order-detail-view">
              {user && ordersTab === 'mine' && (
                <button className="order-back-btn" onClick={() => { setTrackedOrder(null); setEditingTrackedOrder(false); setTrackingError(''); }}>
                  <ArrowLeft size={14} /> Back to all orders
                </button>
              )}

              <div className="tracking-summary">
                <b>Order {trackedOrder.orderNumber}</b>
                <span className={`tracking-status status-${trackedOrder.status}`}>{trackedOrder.status}</span>
              </div>

              {!editingTrackedOrder ? (
                <>
                  <div className="tracking-items">
                    {trackedOrder.items.map((item, index) => (
                      <div className="tracking-item" key={`${item.product}-${index}`}>
                        <span>{item.name} × {item.quantity}</span>
                        <b>{money(item.unitPrice * item.quantity)}</b>
                      </div>
                    ))}
                  </div>

                  <div className="tracking-total">
                    <span>Total · {trackedOrder.paymentMethod === 'cod' ? 'Cash on delivery' : paymentMethods.find(m => m.id === trackedOrder.paymentMethod)?.label || trackedOrder.paymentMethod}</span>
                    <b>{money(trackedOrder.total)}</b>
                  </div>

                  <div className="tracking-address">
                    <b>Delivery Address</b>
                    <span>{trackedOrder.shippingAddress?.name}</span>
                    <span>{trackedOrder.shippingAddress?.phone}</span>
                    <span>{trackedOrder.shippingAddress?.line1}, {trackedOrder.shippingAddress?.city} {trackedOrder.shippingAddress?.postalCode}</span>
                  </div>

                  <a className="order-complaint-link" href={complaintPath(trackedOrder.orderNumber)} onClick={event => { event.preventDefault(); setOrdersOpen(false); navigatePage(complaintPath(trackedOrder.orderNumber)); }}>
                    Report a problem with this order
                  </a>

                  <button type="button" className="print-receipt-btn" style={{ width: '100%', justifyContent: 'center', marginTop: '10px' }} onClick={() => setReceiptOrder(trackedOrder)}>
                    <Printer size={15} /> Print / Save Receipt
                  </button>

                  {trackedOrder.status === 'placed' ? (
                    <div className="customer-order-actions">
                      <button className="checkout-button" disabled={trackingBusy} onClick={() => { setTrackingError(''); setEditingTrackedOrder(true); }}>
                        Edit order details <ArrowRight size={15} />
                      </button>
                      <button className="cancel-order-button" disabled={trackingBusy} onClick={() => cancelTrackedOrder()}>
                        Cancel order
                      </button>
                    </div>
                  ) : trackedOrder.status !== 'cancelled' ? (
                    <p className="account-email" style={{ marginTop: '14px' }}>
                      This order has already been confirmed or processed and can no longer be edited online. Please contact shop care for assistance.
                    </p>
                  ) : null}

                  {(!user || ordersTab === 'lookup') && (
                    <button className="auth-text-button" onClick={() => { setTrackedOrder(null); setTrackingError(''); }}>
                      Track another order
                    </button>
                  )}
                </>
              ) : (
                <form className="auth-form order-edit-form" onSubmit={saveTrackedOrder}>
                  <p className="account-email">Set quantity to 0 to remove an item. Orders can only be edited before confirmation.</p>
                  {trackedOrder.items.map((item, index) => (
                    <label className="edit-order-item" key={`${item.product}-${index}`}>
                      <span>{item.name} · {money(item.unitPrice)}</span>
                      <input data-order-product={item.product} type="number" min="0" max="10" defaultValue={item.quantity} aria-label={`Quantity for ${item.name}`} />
                    </label>
                  ))}
                  <label>Full name<input name="customerName" defaultValue={trackedOrder.shippingAddress?.name} required minLength="2" /></label>
                  <label>Phone number<input name="phone" defaultValue={trackedOrder.shippingAddress?.phone} required minLength="7" /></label>
                  <label>Delivery address<input name="address" defaultValue={trackedOrder.shippingAddress?.line1} required minLength="5" /></label>
                  <div className="form-row">
                    <label>City<input name="city" defaultValue={trackedOrder.shippingAddress?.city} required minLength="2" /></label>
                    <label>Postal code<input name="postalCode" defaultValue={trackedOrder.shippingAddress?.postalCode} required minLength="2" /></label>
                  </div>
                  {trackingError && <div className="auth-error" role="alert">{trackingError}</div>}
                  <button className="checkout-button" disabled={trackingBusy}>{trackingBusy ? 'Saving changes…' : 'Save order changes'} <ArrowRight size={15} /></button>
                  <button type="button" className="auth-text-button" onClick={() => { setEditingTrackedOrder(false); setTrackingError(''); }}>Cancel edit</button>
                </form>
              )}
            </div>
          ) : user && ordersTab === 'mine' ? (
            /* 2. Logged-in user's order list */
            <div>
              {accountOrders.length ? (
                <div className="order-cards-list">
                  {accountOrders.map(order => (
                    <div className="order-item-card" key={order._id}>
                      <div className="order-card-header">
                        <span className="order-card-number">{order.orderNumber}</span>
                        <span className={`tracking-status status-${order.status}`}>{order.status}</span>
                      </div>
                      <div className="order-card-meta">
                        <span>{new Date(order.createdAt).toLocaleDateString()} · {order.items?.length || 1} items</span>
                        <b>{money(order.total)}</b>
                      </div>
                      <div className="order-card-actions">
                        {order.status === 'placed' && (
                          <button className="btn-cancel-quick" onClick={() => cancelTrackedOrder(order.orderNumber, order.email)}>
                            Cancel
                          </button>
                        )}
                        <button className="btn-view-order" onClick={() => viewSpecificOrder(order)}>
                          View &amp; Manage <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="orders-empty-state">
                  <Package size={36} color="#7d9183" />
                  <p>You have not placed any orders yet.</p>
                  <button className="checkout-button" onClick={() => { setOrdersOpen(false); navigateToShop(); }}>
                    Explore the shop <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* 3. Guest lookup / Track order form */
            <>
              <p className="account-email">Enter your order number and the email address used at checkout to view, edit, or cancel your order.</p>
              <form className="auth-form" onSubmit={lookupCustomerOrder}>
                <label>Order number<input name="orderNumber" value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)} required placeholder="LF-…" /></label>
                <label>Checkout email<input name="email" type="email" value={trackingEmail} onChange={e => setTrackingEmail(e.target.value)} required autoComplete="email" /></label>
                {trackingError && <div className="auth-error" role="alert">{trackingError}</div>}
                <button className="checkout-button" disabled={trackingBusy}>{trackingBusy ? 'Checking…' : 'Find my order'} <ArrowRight size={15} /></button>
              </form>
              {!user && (
                <div style={{ textAlign: 'center', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #e5e3db' }}>
                  <span style={{ fontSize: '13px', color: '#68756c' }}>Have a Littlefolk account? </span>
                  <button className="auth-text-button" style={{ display: 'inline', margin: 0 }} onClick={() => { setOrdersOpen(false); setAuthMode('login'); openAccount(); }}>
                    Sign in to see all your orders
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    )}

    {/* Account Profile Details & Auth Modal */}
    {showAccount && (
      <div className="overlay modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setShowAccount(false); }}>
        <section className="account-modal">
          <button className="modal-close icon-button" onClick={() => setShowAccount(false)} aria-label="Close"><X size={19} /></button>
          {user ? (
            <>
              <div className="eyebrow"><span /> YOUR LITTLEFOLK ACCOUNT</div>
              
              <div className="account-profile-header">
                <div className="account-avatar">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2>{user.name}</h2>
                  <p className="account-email" style={{ margin: 0 }}>{user.email}</p>
                </div>
              </div>

              <div className="account-session-card">
                <div className="session-status-row">
                  <span className="session-dot"></span>
                  <b>Currently Signed In</b>
                </div>
                <div className="account-detail-row">
                  <span>Full Name:</span>
                  <b>{user.name}</b>
                </div>
                <div className="account-detail-row">
                  <span>Email Address:</span>
                  <b>{user.email}</b>
                </div>
                <div className="account-detail-row">
                  <span>Account Type:</span>
                  <b>{user.role === 'admin' ? 'Store Administrator' : 'Verified Customer'}</b>
                </div>
                <div className="account-detail-row">
                  <span>Session Status:</span>
                  <b>Active Session on this device</b>
                </div>
              </div>

              <button className="account-orders-link-btn" onClick={() => { setShowAccount(false); openOrdersModal('mine'); }}>
                <Package size={16} /> View &amp; Manage Your Orders ({accountPagination.total || accountOrders.length})
              </button>

              {user.hasPassword ? (
                <details className="password-change">
                  <summary>Change password</summary>
                  <form className="auth-form" onSubmit={changePassword}>
                    <label>
                      Current password
                      <div className="password-input-wrap">
                        <input name="currentPassword" type={showCurrentPassword ? "text" : "password"} required autoComplete="current-password" />
                        <button type="button" className="password-eye-btn" onClick={() => setShowCurrentPassword(!showCurrentPassword)} aria-label={showCurrentPassword ? "Hide password" : "Show password"}>
                          {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </label>
                    <label>
                      New password
                      <div className="password-input-wrap">
                        <input name="newPassword" type={showNewPassword ? "text" : "password"} minLength="8" required autoComplete="new-password" />
                        <button type="button" className="password-eye-btn" onClick={() => setShowNewPassword(!showNewPassword)} aria-label={showNewPassword ? "Hide password" : "Show password"}>
                          {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <small className="password-hint">Password must be at least 8 characters.</small>
                    </label>
                    {authError && <div className="auth-error" role="alert">{authError}</div>}
                    <button className="checkout-button">Update password <ArrowRight size={15} /></button>
                  </form>
                </details>
              ) : (
                <p className="account-email google-account-note">This account uses Google sign-in. You can stay signed in on this device with the secure session cookie.</p>
              )}

              <button className="signout-button-prominent" onClick={signOut}>
                <LogOut size={16} /> Log out of Littlefolk
              </button>
            </>
          ) : (
            <>
              <div className="eyebrow"><span /> YOUR LITTLEFOLK ACCOUNT</div>
              {authMode === 'forgot' || authMode === 'reset' ? (
                <>
                  <h2>{authMode === 'forgot' ? 'Reset your password.' : 'Check your email.'}</h2>
                  <p className="account-email">{authMode === 'forgot' ? 'Enter your account email. We will send a verification code if an account matches.' : `Enter the 6-digit code sent to ${email}, then choose a new password.`}</p>
                  {authMode === 'reset' ? (
                    <form className="auth-form" onSubmit={submitPasswordReset}>
                      <label>Email address<input name="email" type="email" defaultValue={email} required autoComplete="email" /></label>
                      <label>Email verification code<input name="code" inputMode="numeric" pattern="[0-9]{6}" minLength="6" maxLength="6" required autoComplete="one-time-code" /></label>
                      <label>
                        New password
                        <div className="password-input-wrap">
                          <input name="newPassword" type={showNewPassword ? "text" : "password"} minLength="8" maxLength="128" required autoComplete="new-password" />
                          <button type="button" className="password-eye-btn" onClick={() => setShowNewPassword(!showNewPassword)} aria-label={showNewPassword ? "Hide password" : "Show password"}>
                            {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        <small className="password-hint">Password must be at least 8 characters.</small>
                      </label>
                      <label>
                        Confirm new password
                        <div className="password-input-wrap">
                          <input name="confirmPassword" type={showConfirmPassword ? "text" : "password"} minLength="8" maxLength="128" required autoComplete="new-password" />
                          <button type="button" className="password-eye-btn" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? "Hide password" : "Show password"}>
                            {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </label>
                      {authNotice && <div className="auth-notice" role="status">{authNotice}</div>}
                      {authError && <div className="auth-error" role="alert">{authError}</div>}
                      <button className="checkout-button">Reset password <ArrowRight size={15} /></button>
                      <button type="button" className="auth-text-button" onClick={resendPasswordResetCode}>Send a new code</button>
                    </form>
                  ) : (
                    <form className="auth-form" onSubmit={requestPasswordReset}>
                      <label>Email address<input name="email" type="email" defaultValue={email} required autoComplete="email" /></label>
                      {authError && <div className="auth-error" role="alert">{authError}</div>}
                      <button className="checkout-button">Send verification code <ArrowRight size={15} /></button>
                    </form>
                  )}
                  <button className="auth-text-button" onClick={() => { setAuthMode('login'); setAuthError(''); setAuthNotice(''); }}>Back to sign in</button>
                </>
              ) : (
                <>
                  <h2>{authMode === 'register' ? 'Create account.' : 'Sign in.'}</h2>
                  <p className="account-email">{authMode === 'register' ? 'Join Littlefolk to view and manage your orders.' : 'Sign in to see your orders and saved details.'}</p>
                  {googleEnabled && <><a className="google-signin" href="/api/v1/auth/google"><span aria-hidden="true">G</span> Continue with Google</a><div className="auth-divider"><span>or use email</span></div></>}
                  <form className="auth-form" onSubmit={submitAuth}>
                    {authMode === 'register' && <label>Your name<input name="name" required minLength="2" autoComplete="name" /></label>}
                    <label>Email address<input type="email" name="email" required autoComplete="email" /></label>
                    <label>
                      Password
                      <div className="password-input-wrap">
                        <input
                          type={authMode === 'register' ? (showRegisterPassword ? "text" : "password") : (showLoginPassword ? "text" : "password")}
                          name="password"
                          required
                          minLength="8"
                          autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                        />
                        <button
                          type="button"
                          className="password-eye-btn"
                          onClick={() => {
                            if (authMode === 'register') setShowRegisterPassword(!showRegisterPassword);
                            else setShowLoginPassword(!showLoginPassword);
                          }}
                          aria-label="Toggle password visibility"
                        >
                          {(authMode === 'register' ? showRegisterPassword : showLoginPassword) ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <small className="password-hint">Password must be at least 8 characters.</small>
                    </label>
                    {authNotice && <div className="auth-notice" role="status">{authNotice}</div>}
                    {authError && <div className="auth-error" role="alert">{authError}</div>}
                    <button className="checkout-button">{authMode === 'register' ? 'Create account' : 'Sign in'} <ArrowRight size={15} /></button>
                  </form>
                  <div className="auth-bottom-footer">
                    {authMode === 'login' && <button type="button" className="auth-text-button" style={{ margin: 0 }} onClick={() => { setAuthMode('forgot'); setAuthError(''); setAuthNotice(''); }}>Forgot password?</button>}
                    <div className="auth-switch-row" style={{ marginTop: 0 }}>
                      <span>{authMode === 'register' ? 'Already have an account?' : 'New to Littlefolk?'}</span>
                      <button type="button" onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setAuthError(''); setAuthNotice(''); }}>
                        {authMode === 'register' ? 'Sign in' : 'Create account'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </div>
    )}

    <ReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />
    {whatsAppOrderUrl && <a className="whatsapp-float" href={whatsAppOrderUrl} aria-label="Contact Littlefolk on WhatsApp"><MessageCircle size={22} /><span>WhatsApp</span></a>}
    {notice && <div className="toast" role="status"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={14} /></button></div>}
  </div>;
}

export default App;
