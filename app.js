// APEX FORGE — Storefront Application Logic

const state = {
  currentView: "home",
  activeCategory: "All Gear",
  cart: JSON.parse(localStorage.getItem("af_cart") || "[]"),
  user: JSON.parse(localStorage.getItem("af_user") || "null"),
  orders: JSON.parse(localStorage.getItem("af_orders") || "[]"),
  authMode: "signin",
  paymentMethod: "upi",
  selectedUpiApp: "Google Pay",
  upiVerified: false,
  selectedBank: "HDFC Bank",
  theme: localStorage.getItem("af_theme") || "dark",
  promo: null,
  pendingCartItem: null
};

const formatINR = (amount) =>
  "₹" + Math.round(amount).toLocaleString("en-IN");

// ==========================================================================
// Initialization
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
  applyTheme(state.theme);
  syncCartPrices();
  renderCategories();
  renderProducts();
  renderBanks();
  updateCartUI();
  updateAuthUI();
  initScrollReveal();
});

function syncCartPrices() {
  let changed = false;
  state.cart.forEach((item) => {
    const latest = window.APEX_DATA.products.find((p) => p.id === item.id);
    if (latest && (item.price !== latest.price || item.image !== latest.image)) {
      item.price = latest.price;
      item.image = latest.image;
      changed = true;
    }
  });
  if (changed) localStorage.setItem("af_cart", JSON.stringify(state.cart));
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("af_theme", theme);
  const icon = document.getElementById("themeIcon");
  const label = document.getElementById("themeLabel");
  if (icon && label) {
    if (theme === "light") {
      icon.textContent = "🌙";
      label.textContent = "Dark";
    } else {
      icon.textContent = "☀️";
      label.textContent = "Light";
    }
  }
}

function toggleTheme() {
  const next = state.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  showToast(`Switched to ${next === "light" ? "Light" : "Dark"} Appearance`);
}

function initScrollReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
        }
      });
    },
    { threshold: 0.02 }
  );
  document.querySelectorAll(".reveal").forEach((el) => {
    el.classList.add("visible");
    observer.observe(el);
  });
}

// ==========================================================================
// Animated Navigation Router
// ==========================================================================
function navigateTo(view, scrollTargetId = null) {
  const progress = document.getElementById("navProgress");
  progress.classList.add("active");
  progress.style.width = "45%";

  if (view === "checkout") {
    renderCheckout();
  }
  if (view === "login") {
    updateAuthUI();
  }

  // Update active nav link
  document.querySelectorAll(".nav-link").forEach((btn) => {
    const route = btn.dataset.route;
    btn.classList.toggle(
      "active",
      route === view || (view === "home" && !scrollTargetId && route === "home")
    );
  });

  if (state.currentView !== view) {
    const currentEl = document.getElementById(`view-${state.currentView}`);
    const nextEl = document.getElementById(`view-${view}`);

    if (currentEl) {
      currentEl.classList.add("leaving");
      setTimeout(() => {
        currentEl.classList.remove("active", "leaving");
        if (nextEl) {
          nextEl.classList.add("active");
        }
        state.currentView = view;
        finishNavProgress(scrollTargetId);
      }, 200);
    }
  } else {
    finishNavProgress(scrollTargetId);
  }
}

function finishNavProgress(scrollTargetId) {
  const progress = document.getElementById("navProgress");
  progress.style.width = "100%";
  setTimeout(() => {
    progress.classList.remove("active");
    progress.style.width = "0%";
  }, 320);

  if (scrollTargetId) {
    setTimeout(() => scrollToEl(scrollTargetId), 80);
  } else {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function scrollToEl(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ==========================================================================
// Catalog Rendering & Filtering
// ==========================================================================
function renderCategories() {
  const container = document.getElementById("categoryPills");
  container.innerHTML = window.APEX_DATA.categories
    .map(
      (cat) => `
      <button class="pill-btn ${cat === state.activeCategory ? "active" : ""}"
              onclick="selectCategory('${cat}')">${cat}</button>
    `
    )
    .join("");
}

function selectCategory(cat) {
  state.activeCategory = cat;
  renderCategories();
  renderProducts();
}

function renderProducts() {
  const query = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  const sort = document.getElementById("sortSelect").value;

  let list = window.APEX_DATA.products.filter((p) => {
    const matchCat = state.activeCategory === "All Gear" || p.category === state.activeCategory;
    const matchSearch =
      !query ||
      p.name.toLowerCase().includes(query) ||
      p.category.toLowerCase().includes(query) ||
      p.tagline.toLowerCase().includes(query);
    return matchCat && matchSearch;
  });

  if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
  else if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
  else if (sort === "rating") list.sort((a, b) => b.rating - a.rating);

  const grid = document.getElementById("productGrid");
  if (!list.length) {
    grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:3rem; color:var(--text-secondary);">No equipment matched your filter. Try clearing your search.</div>`;
    return;
  }

  grid.innerHTML = list
    .map(
      (p, idx) => `
      <article class="product-card" style="animation-delay:${idx * 55}ms">
        <div class="product-img-wrap" onclick="openProductModal('${p.id}')">
          <img src="${p.image}" alt="${p.name}" loading="lazy" />
          <span class="product-badge">${p.badge}</span>
          <span class="quick-view-chip">Quick Specs ↗</span>
        </div>
        <div class="product-body">
          <div class="product-meta">
            <span>${p.category.toUpperCase()}</span>
            <span class="product-rating">★ ${p.rating} (${p.reviews})</span>
          </div>
          <h3 class="product-title" onclick="openProductModal('${p.id}')">${p.name}</h3>
          <p class="product-tagline">${p.tagline}</p>
          <div class="product-footer">
            <div>
              <span class="price-current">${formatINR(p.price)}</span>
              <span class="price-old">${formatINR(p.originalPrice)}</span>
            </div>
            <button class="btn btn-primary btn-sm" onclick="addToCart('${p.id}')">+ Add to Bag</button>
          </div>
        </div>
      </article>
    `
    )
    .join("");
}

// ==========================================================================
// Quick View Modal
// ==========================================================================
function openProductModal(id) {
  const p = window.APEX_DATA.products.find((item) => item.id === id);
  if (!p) return;

  const modal = document.getElementById("productModal");
  const content = document.getElementById("productModalContent");
  content.innerHTML = `
    <div style="background:#0d0d11; min-height:320px;">
      <img src="${p.image}" alt="${p.name}" style="width:100%; height:100%; object-fit:cover;" />
    </div>
    <div style="padding:2rem; display:flex; flex-direction:column; justify-content:space-between;">
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
          <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--accent);">${p.sku} • ${p.category}</span>
          <button class="close-btn" onclick="closeProductModal()">✕</button>
        </div>
        <h2 style="font-family:var(--font-display); font-size:1.55rem; margin-bottom:0.5rem;">${p.name}</h2>
        <p style="color:var(--text-secondary); font-size:0.88rem; line-height:1.5; margin-bottom:1.1rem;">${p.tagline}</p>

        <div style="margin-bottom:1.1rem;">
          <div style="font-size:0.76rem; color:var(--text-muted); margin-bottom:0.45rem;">CONFIGURATION / FINISH</div>
          <select id="modalVariantSelect" class="input-dark" style="width:100%;">
            ${p.variants.map((v) => `<option value="${v}">${v}</option>`).join("")}
          </select>
        </div>

        <ul style="list-style:none; display:grid; gap:0.4rem; margin-bottom:1.35rem; font-size:0.84rem; color:var(--text-secondary);">
          ${p.specs.map((s) => `<li>✓ &nbsp;${s}</li>`).join("")}
        </ul>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; gap:1rem; padding-top:1rem; border-top:1px solid var(--border-subtle);">
        <div>
          <div class="price-current" style="font-size:1.35rem;">${formatINR(p.price)}</div>
          <div style="font-size:0.74rem; color:var(--success);">Free White-Glove Delivery</div>
        </div>
        <button class="btn btn-primary" onclick="addToCart('${p.id}', document.getElementById('modalVariantSelect').value); closeProductModal();">
          Add to Gear Bag
        </button>
      </div>
    </div>
  `;
  modal.classList.add("open");
}

function closeProductModal() {
  document.getElementById("productModal").classList.remove("open");
}

// ==========================================================================
// Cart Management
// ==========================================================================
function saveCart() {
  localStorage.setItem("af_cart", JSON.stringify(state.cart));
  updateCartUI();
}

function addToCart(productId, variant = null) {
  const product = window.APEX_DATA.products.find((p) => p.id === productId);
  if (!product) return;
  const chosenVariant = variant || product.variants[0];

  if (!state.user) {
    state.pendingCartItem = { productId, variant: chosenVariant };
    showToast(`Please sign in to add ${product.name} to your bag.`);
    navigateTo("login");
    return;
  }

  const existing = state.cart.find(
    (item) => item.id === productId && item.variant === chosenVariant
  );
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      variant: chosenVariant,
      qty: 1
    });
  }

  saveCart();
  const badge = document.getElementById("cartBadge");
  badge.classList.add("bump");
  setTimeout(() => badge.classList.remove("bump"), 300);
  showToast(`Added ${product.name} to bag`);
}

function updateCartQty(index, delta) {
  state.cart[index].qty += delta;
  if (state.cart[index].qty <= 0) {
    state.cart.splice(index, 1);
  }
  saveCart();
  if (state.currentView === "checkout") renderCheckout();
}

function updateCartUI() {
  const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  document.getElementById("cartBadge").textContent = totalQty;
  document.getElementById("drawerSubtotal").textContent = formatINR(subtotal);

  const itemsEl = document.getElementById("cartDrawerItems");
  if (!state.cart.length) {
    itemsEl.innerHTML = `
      <div style="text-align:center; padding:3rem 1rem; color:var(--text-secondary);">
        <div style="font-size:2rem; margin-bottom:0.6rem;">🏋️</div>
        <p>Your gear bag is empty.</p>
      </div>`;
    return;
  }

  itemsEl.innerHTML = state.cart
    .map(
      (item, idx) => `
      <div class="cart-item">
        <img src="${item.image}" alt="${item.name}" />
        <div style="display:flex; flex-direction:column; justify-content:space-between;">
          <div>
            <div style="font-weight:600; font-size:0.9rem;">${item.name}</div>
            <div style="font-size:0.75rem; color:var(--text-muted);">${item.variant}</div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.5rem;">
            <div class="qty-controls">
              <button onclick="updateCartQty(${idx}, -1)">−</button>
              <span style="font-family:var(--font-mono); font-size:0.82rem;">${item.qty}</span>
              <button onclick="updateCartQty(${idx}, 1)">+</button>
            </div>
            <span style="font-family:var(--font-mono); font-weight:700; font-size:0.9rem;">${formatINR(item.price * item.qty)}</span>
          </div>
        </div>
      </div>
    `
    )
    .join("");
}

function toggleCart(open) {
  document.getElementById("cartDrawer").classList.toggle("open", open);
  document.getElementById("drawerBackdrop").classList.toggle("open", open);
}

function proceedToCheckout() {
  toggleCart(false);
  if (!state.user) {
    showToast("Please sign in to proceed to checkout.");
    navigateTo("login");
    return;
  }
  if (!state.cart.length) {
    showToast("Add at least one item to your bag first.");
    return;
  }
  navigateTo("checkout");
}

// ==========================================================================
// Authentication (Login / Register / Demo / Order History)
// ==========================================================================
function switchAuthMode(mode) {
  state.authMode = mode;
  document.getElementById("tabSignIn").classList.toggle("active", mode === "signin");
  document.getElementById("tabSignUp").classList.toggle("active", mode === "signup");
  document.getElementById("nameFieldGroup").style.display = mode === "signup" ? "flex" : "none";
  document.getElementById("authName").required = mode === "signup";
  document.getElementById("authSubmitBtn").textContent =
    mode === "signin" ? "Sign In to Apex Forge" : "Create Athlete Account";
}

function togglePasswordVisibility() {
  const input = document.getElementById("authPassword");
  const btn = document.querySelector(".toggle-pw");
  const isPw = input.type === "password";
  input.type = isPw ? "text" : "password";
  btn.textContent = isPw ? "HIDE" : "SHOW";
}

function fillDemoLogin() {
  switchAuthMode("signin");
  document.getElementById("authEmail").value = "arjun.mehta@apexforge.in";
  document.getElementById("authPassword").value = "Forged2026!";
  showToast("Demo credentials filled — click Sign In!");
}

function handleAuthSubmit(e) {
  e.preventDefault();
  const email = document.getElementById("authEmail").value.trim();
  const nameInput = document.getElementById("authName").value.trim();
  const name =
    state.authMode === "signup" && nameInput
      ? nameInput
      : email.split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  state.user = { name, email };
  localStorage.setItem("af_user", JSON.stringify(state.user));
  updateAuthUI();

  if (state.pendingCartItem) {
    const pending = state.pendingCartItem;
    state.pendingCartItem = null;
    addToCart(pending.productId, pending.variant);
    navigateTo("home");
    toggleCart(true);
    return;
  }

  showToast(`Welcome, ${name}!`);
}

function logoutUser() {
  state.user = null;
  localStorage.removeItem("af_user");
  updateAuthUI();
  showToast("Signed out safely.");
}

function handleAccountClick() {
  navigateTo("login");
}

function updateAuthUI() {
  const avatar = document.getElementById("navAvatar");
  const label = document.getElementById("navAccountLabel");
  const navAuthLink = document.getElementById("navAuthLink");
  const loggedOutPanel = document.getElementById("authLoggedOutPanel");
  const loggedInPanel = document.getElementById("authLoggedInPanel");

  if (state.user) {
    avatar.style.display = "grid";
    avatar.textContent = state.user.name.charAt(0).toUpperCase();
    label.textContent = state.user.name.split(" ")[0];
    navAuthLink.textContent = "My Account";
    loggedOutPanel.style.display = "none";
    loggedInPanel.style.display = "block";
    document.getElementById("profileName").textContent = state.user.name;
    document.getElementById("profileEmail").textContent = state.user.email;
    renderOrderHistory();
  } else {
    avatar.style.display = "none";
    label.textContent = "Sign In";
    navAuthLink.textContent = "Athlete Login";
    loggedOutPanel.style.display = "grid";
    loggedInPanel.style.display = "none";
  }
}

function renderOrderHistory() {
  const container = document.getElementById("orderHistoryList");
  if (!state.orders.length) {
    container.innerHTML = `<div style="color:var(--text-secondary); font-size:0.9rem;">No orders placed yet. Explore the storefront to build your home gym.</div>`;
    return;
  }
  container.innerHTML = state.orders
    .map(
      (ord) => `
      <div style="background:var(--bg-obsidian); border:1px solid var(--border-subtle); border-radius:var(--radius-sm); padding:1rem; display:flex; flex-wrap:wrap; justify-content:space-between; gap:1rem;">
        <div>
          <div style="font-family:var(--font-mono); font-size:0.82rem; color:var(--accent);">${ord.id}</div>
          <div style="font-weight:600; margin:0.2rem 0;">${ord.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</div>
          <div style="font-size:0.78rem; color:var(--text-muted);">Placed on ${ord.date} • Paid via ${ord.paymentLabel}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-family:var(--font-mono); font-weight:700;">${formatINR(ord.total)}</div>
          <span style="display:inline-block; margin-top:0.25rem; font-size:0.72rem; padding:0.2rem 0.55rem; border-radius:999px; background:rgba(16,185,129,0.15); color:var(--success);">CONFIRMED</span>
        </div>
      </div>
    `
    )
    .join("");
}

// ==========================================================================
// Checkout & Payment Methods (UPI, Net Banking, Card, COD)
// ==========================================================================
function renderBanks() {
  const grid = document.getElementById("popularBanksGrid");
  grid.innerHTML = window.APEX_DATA.popularBanks
    .map(
      (b) => `
      <button type="button" class="bank-card ${b.name === state.selectedBank ? "selected" : ""}"
              onclick="selectBank('${b.name}', this)">
        <span class="bank-dot" style="background:${b.color};"></span>
        <span>${b.name}</span>
      </button>
    `
    )
    .join("");

  const select = document.getElementById("otherBankSelect");
  window.APEX_DATA.otherBanks.forEach((bank) => {
    const opt = document.createElement("option");
    opt.value = bank;
    opt.textContent = bank;
    select.appendChild(opt);
  });
}

function selectBank(bankName, btnEl) {
  state.selectedBank = bankName;
  document.getElementById("otherBankSelect").value = "";
  document.querySelectorAll(".bank-card").forEach((el) => el.classList.remove("selected"));
  if (btnEl) btnEl.classList.add("selected");
}

function selectOtherBank(bankName) {
  if (!bankName) return;
  state.selectedBank = bankName;
  document.querySelectorAll(".bank-card").forEach((el) => el.classList.remove("selected"));
}

function selectPaymentMethod(method) {
  state.paymentMethod = method;
  document.querySelectorAll(".pay-tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.method === method);
  });
  document.querySelectorAll(".pay-subpanel").forEach((p) => p.classList.remove("active"));
  document.getElementById(`pay-panel-${method}`).classList.add("active");
}

function selectUpiApp(btn, appName) {
  state.selectedUpiApp = appName;
  document.querySelectorAll(".upi-app-btn").forEach((b) => b.classList.remove("selected"));
  btn.classList.add("selected");
}

function verifyUpiId() {
  const vpa = document.getElementById("upiIdInput").value.trim();
  const statusEl = document.getElementById("upiVerifyStatus");
  if (!vpa || !vpa.includes("@")) {
    state.upiVerified = false;
    statusEl.style.color = "var(--danger)";
    statusEl.textContent = "Please enter a valid UPI ID (e.g. name@okaxis).";
    return;
  }
  state.upiVerified = true;
  statusEl.style.color = "var(--success)";
  statusEl.textContent = `✓ Verified VPA: ${vpa} (${state.selectedUpiApp})`;
}

function formatCardNumber(input) {
  let v = input.value.replace(/\D/g, "").slice(0, 16);
  input.value = v.replace(/(.{4})/g, "$1 ").trim();
}

function applyPromoCode() {
  const code = (document.getElementById("promoInput").value || "").trim().toUpperCase();
  const found = window.APEX_DATA.promoCodes[code];
  if (!found) {
    showToast("Invalid promo code. Try FORGE10 or APEX15.");
    return;
  }
  state.promo = { code, ...found };
  showToast(`Applied ${code}: ${found.label}`);
  renderCheckout();
}

function renderCheckout() {
  const form = document.getElementById("checkoutForm");
  const empty = document.getElementById("checkoutEmptyState");

  if (!state.cart.length) {
    form.style.display = "none";
    empty.style.display = "block";
    return;
  }
  form.style.display = "grid";
  empty.style.display = "none";

  // Pre-fill user details if signed in
  if (state.user) {
    if (!document.getElementById("shipName").value) document.getElementById("shipName").value = state.user.name;
    if (!document.getElementById("shipEmail").value) document.getElementById("shipEmail").value = state.user.email;
  }

  document.getElementById("checkoutItemsList").innerHTML = state.cart
    .map(
      (item) => `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; font-size:0.86rem;">
        <div style="display:flex; align-items:center; gap:0.65rem;">
          <img src="${item.image}" alt="" style="width:42px; height:42px; border-radius:6px; object-fit:cover;" />
          <div>
            <div style="font-weight:600;">${item.name}</div>
            <div style="font-size:0.74rem; color:var(--text-muted);">${item.variant} × ${item.qty}</div>
          </div>
        </div>
        <span style="font-family:var(--font-mono); font-weight:600;">${formatINR(item.price * item.qty)}</span>
      </div>
    `
    )
    .join("");

  const subtotal = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = state.promo ? (subtotal * state.promo.discountPct) / 100 : 0;
  const total = subtotal - discount;
  const gst = total - total / 1.18;

  document.getElementById("sumSubtotal").textContent = formatINR(subtotal);
  document.getElementById("sumDiscountRow").style.display = discount > 0 ? "flex" : "none";
  document.getElementById("sumDiscount").textContent = "-" + formatINR(discount);
  document.getElementById("sumGst").textContent = formatINR(gst);
  document.getElementById("sumTotal").textContent = formatINR(total);
}

function placeOrder(e) {
  e.preventDefault();

  let paymentLabel = "";
  if (state.paymentMethod === "upi") {
    const vpa = document.getElementById("upiIdInput").value.trim();
    if (!vpa || !vpa.includes("@")) {
      showToast("Enter a valid UPI ID (e.g. rohan@okaxis) to proceed.");
      return;
    }
    paymentLabel = `UPI (${state.selectedUpiApp} • ${vpa})`;
  } else if (state.paymentMethod === "netbanking") {
    if (!state.selectedBank) {
      showToast("Please select your bank for Net Banking.");
      return;
    }
    paymentLabel = `Net Banking (${state.selectedBank})`;
  } else if (state.paymentMethod === "card") {
    const num = document.getElementById("cardNumber").value.replace(/\s/g, "");
    const exp = document.getElementById("cardExpiry").value.trim();
    const cvv = document.getElementById("cardCvv").value.trim();
    if (num.length < 12 || !exp || cvv.length < 3) {
      showToast("Please complete your Card Number, Expiry, and CVV.");
      return;
    }
    paymentLabel = `Card (•••• ${num.slice(-4)})`;
  } else if (state.paymentMethod === "cod") {
    if (!document.getElementById("codConfirmCheck").checked) {
      showToast("Please confirm doorstep availability for COD.");
      return;
    }
    paymentLabel = "Cash / UPI on Delivery (COD)";
  }

  const btn = document.getElementById("placeOrderBtn");
  btn.disabled = true;
  btn.textContent = "Authorizing Payment...";

  setTimeout(() => {
    const subtotal = state.cart.reduce((s, i) => s + i.price * i.qty, 0);
    const discount = state.promo ? (subtotal * state.promo.discountPct) / 100 : 0;
    const total = subtotal - discount;
    const orderId = "AF-2026-" + Math.floor(1000 + Math.random() * 9000);

    const orderRecord = {
      id: orderId,
      date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      items: [...state.cart],
      total,
      paymentLabel
    };

    state.orders.unshift(orderRecord);
    localStorage.setItem("af_orders", JSON.stringify(state.orders));

    document.getElementById("confirmOrderId").textContent = orderId;
    document.getElementById("confirmPayMethod").textContent = paymentLabel;
    document.getElementById("confirmAmount").textContent = formatINR(total);

    state.cart = [];
    state.promo = null;
    saveCart();

    btn.disabled = false;
    btn.textContent = "Complete Order & Pay";
    navigateTo("confirmation");
  }, 1100);
}

// ==========================================================================
// Toast Helper
// ==========================================================================
let toastTimer;
function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}
