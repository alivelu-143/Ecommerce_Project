"use strict";
const el = (id) => document.getElementById(id);
const val = (id) => document.getElementById(id).value.trim();
function loadData(key, fallback) {
    try {
        const v = localStorage.getItem(key);
        return v ? JSON.parse(v) : fallback;
    }
    catch {
        return fallback;
    }
}
function saveData(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
// Saved in the browser (demo only: passwords are NOT safe here, a real shop needs a server)
let cart = loadData("cart", {});
let users = loadData("users", []);
let current = loadData("current", "");
let wishlists = loadData("wishlists", {});
let addresses = loadData("addresses", {});
const emptyAddress = () => ({ name: "", phone: "", street: "", city: "", pin: "" });
let address = addresses[current] || emptyAddress();
let orders = loadData("orders", {});
let addressBook = loadData("addressBook", {});
let editId = 0;
function myAddresses() {
    if (!current)
        return [];
    if (!addressBook[current]) {
        const old = addresses[current];
        addressBook[current] = old && old.street ? [{ name: old.name, phone: old.phone, street: old.street, city: old.city, pin: old.pin, id: 1, isDefault: true }] : [];
    }
    return addressBook[current];
}
function saveBook() { saveData("addressBook", addressBook); }
const hasDefault = () => myAddresses().some(a => a.isDefault);
function syncAddress() {
    const d = myAddresses().find(a => a.isDefault);
    address = d ? d : emptyAddress();
    saveAddress();
}
function addToBook(a) {
    const list = myAddresses();
    if (list.length >= 10)
        return;
    const id = list.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    list.push({ name: a.name, phone: a.phone, street: a.street, city: a.city, pin: a.pin, id: id, isDefault: list.length === 0 });
    saveBook();
}
function addressCards() {
    const list = myAddresses();
    if (!list.length)
        return `<p data-test="no-addresses">No saved addresses yet.</p>`;
    return list.slice().sort((x, y) => Number(y.isDefault) - Number(x.isDefault)).map(a => `
    <div class="order" data-test="address-${a.id}">
      <b>${a.name}</b>${a.isDefault ? `<span style="margin-left:8px;background:#e3ecde;color:#1f7a3a;padding:2px 8px;border-radius:10px;font-size:12px" data-test="default-${a.id}">Default</span>` : ""}
      <p>${a.phone}<br>${a.street}, ${a.city} - ${a.pin}</p>
      <div class="row">${a.isDefault ? "" : `<button class="btn light" data-action="make-default" data-id="${a.id}" data-test="make-default-${a.id}">Set as default</button>`}
      <button class="btn light" data-action="edit-address" data-id="${a.id}" data-test="edit-${a.id}">Edit</button>
      <button class="btn light" data-action="delete-address" data-id="${a.id}" data-test="delete-${a.id}">Delete</button></div>
    </div>`).join("");
}
function checkoutSaved() {
    if (!count())
        return emptyBasket();
    const a = myAddresses().find(x => x.isDefault);
    return `<h2>Delivery address</h2>
    <p>${count()} items, total <b>&#8377;${total()}</b></p>
    <div class="panel" data-test="checkout-address">
      <b>${a.name}</b><span style="margin-left:8px;background:#e3ecde;color:#1f7a3a;padding:2px 8px;border-radius:10px;font-size:12px" data-test="default-address-label">Default address</span>
      <p>${a.phone}<br>${a.street}, ${a.city} - ${a.pin}</p>
    </div>
    <div class="row"><button class="btn light" data-action="go" data-view="profile" data-test="change-address">Change address in Profile</button>
    <button class="btn" data-action="pay-page" data-test="to-payment">Proceed to payment</button></div>`;
}
if (current)
    syncAddress();
let page = "home", category = "All", query = "", sort = "default", notice = "", afterLogin = "", lastOrder = "";
let lastTotal = 0;
const categories = Array.from(new Set(products.map(x => x.category)));
const byId = (id) => products.find(x => x.id === id);
const user = () => users.find(u => u.email === current);
let wishBook = loadData("wishBook", {});
const myLists = () => { if (!current)
    return []; if (!wishBook[current]) {
    const old = wishlists[current] || [];
    wishBook[current] = old.length ? [{ id: 1, name: "My Wishlist", items: old }] : [];
    saveData("wishBook", wishBook);
} return wishBook[current]; };
const wished = () => { const s = []; myLists().forEach(l => l.items.forEach(n => { if (!s.includes(n))
    s.push(n); })); return s; };
const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
const total = () => Object.keys(cart).reduce((s, k) => s + byId(Number(k)).price * cart[Number(k)], 0);
function toast(text) {
    const t = el("toast");
    t.textContent = text;
    t.className = "show";
    setTimeout(() => (t.className = ""), 1800);
}
// Wishlist and payment pages need a login
let slotDay = -1, slotTime = -1, lastSlot = "";
function slotText() {
    if (slotDay < 0 || slotTime < 0)
        return "";
    return dayText(slotDay) + ", " + SLOT_TIMES[slotTime];
}
const SLOT_TIMES = ["8:00 AM - 10:00 AM", "10:00 AM - 12:00 PM", "12:00 PM - 2:00 PM", "4:00 PM - 6:00 PM", "6:00 PM - 8:00 PM"];
const SLOT_START = [8, 10, 12, 16, 18];
function dayText(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    const date = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const name = n === 0 ? "Today" : n === 1 ? "Tomorrow" : d.toLocaleDateString("en-IN", { weekday: "short" });
    return `${name}, ${date}`;
}
function slotView() {
    if (!count())
        return emptyBasket();
    const hour = new Date().getHours();
    const days = [0, 1, 2, 3, 4, 5, 6].map(n => `<button class="btn ${n === slotDay ? "" : "light"}" data-action="slot-day" data-n="${n}" data-test="slot-day-${n}">${dayText(n)}</button>`).join(" ");
    const times = SLOT_TIMES.map((t, i) => {
        const past = slotDay === 0 && hour >= SLOT_START[i];
        return `<button class="btn ${i === slotTime ? "" : "light"}" data-action="slot-time" data-n="${i}" data-test="slot-time-${i}" ${past ? "disabled" : ""}>${t}</button>`;
    }).join(" ");
    return `<h2>Choose delivery time</h2>
    <h3>1. Select a day</h3><div class="row">${days}</div>
    <h3>2. Select a time slot</h3><div class="row">${times}</div>
    <p id="slot-error" data-test="error-slot" style="display:none;color:#d32f2f">Please select a delivery day and time slot.</p>
    <div class="row"><button class="btn light" data-action="go" data-view="basket">Back to basket</button>
    <button class="btn" data-action="slot-next" data-test="slot-continue">Continue</button></div>`;
}
let cancelAsk = "", amendingOrder = "";
const addrText = (a) => a.name + ", " + a.phone + ", " + a.street + ", " + a.city + " - " + a.pin;
function orderActions(o) {
    if (o.status === "Cancelled")
        return `<p data-test="order-cancelled-${o.id}" style="color:#b3392a">This order was cancelled.</p>`;
    const where = o.addr ? `<p data-test="order-address-${o.id}">Deliver to: ${o.addr}</p>` : "";
    if (cancelAsk === o.id) {
        return where + `<div class="panel" data-test="cancel-confirm-${o.id}"><p>Cancel this order?</p>
      <div class="row"><button class="btn" data-action="cancel-yes" data-oid="${o.id}" data-test="cancel-yes-${o.id}">Yes, cancel</button>
      <button class="btn light" data-action="cancel-no" data-test="cancel-no-${o.id}">No, keep it</button></div></div>`;
    }
    return where + `<div class="row">${o.amended ? `<span data-test="amended-${o.id}">Amended once</span>` : `<button class="btn light" data-action="amend-start" data-oid="${o.id}" data-test="amend-btn-${o.id}">Amend order</button>`}
    <button class="btn light" data-action="cancel-ask" data-oid="${o.id}" data-test="cancel-btn-${o.id}">Cancel order</button></div>`;
}
function go(v, note = "") {
    if (["wishlist", "payment", "profile"].includes(v) && !current) {
        afterLogin = v;
        note = "Please login to continue.";
        v = "login";
    }
    page = v;
    notice = note;
    render();
    window.scrollTo(0, 0);
}
const pic = (x) => x.image.includes(".") ? `<img src="${x.image}" alt="${x.name}">` : `<span class="emoji">${x.image}</span>`;
const control = (x) => cart[x.id]
    ? `<div class="qtypill" data-test="qtybox-${x.id}">
       <button data-action="dec" data-id="${x.id}" data-test="dec-${x.id}">−</button>
       <input class="qty card-qty" type="number" min="1" max="99" value="${cart[x.id]}" data-id="${x.id}" data-test="qty-${x.id}">
       <button data-action="inc" data-id="${x.id}" data-test="inc-${x.id}">+</button>
     </div>`
    : `<button class="addbtn" data-action="add" data-id="${x.id}" data-test="add-${x.id}">ADD</button>`;
const card = (x) => `
  <div class="card" data-test="product-${x.id}">
    <div class="pic">${pic(x)}</div>
    <h3>${x.name}</h3>
    <p class="desc">${x.description}</p>
    <div class="buy"><span class="price">₹${x.price}</span>${control(x)}</div>
    <button class="heart" data-action="wishopen" data-id="${x.id}" data-test="wish-${x.id}">${wished().includes(x.id) ? "♥" : "♡"}</button>
  </div>`;
function visible() {
    const list = products.filter(x => (category === "All" || x.category === category) &&
        (x.name + " " + x.category).toLowerCase().includes(query.toLowerCase()));
    if (sort === "low")
        list.sort((a, b) => a.price - b.price);
    if (sort === "high")
        list.sort((a, b) => b.price - a.price);
    if (sort === "az")
        list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
}
function homeView() {
    const list = visible();
    return `<h2 data-test="title">${category} (${list.length})</h2>` +
        (list.length ? `<div class="grid">${list.map(card).join("")}</div>` : `<p data-test="no-results">No products found. Try another search or category.</p>`);
}
let wishPid = 0, wishErr = "", wishNameVal = "", wishPick = [], wishNew = false, wishNameErr = "";
function syncWishName() { const i = document.querySelector("[data-test=wp-name]"); if (i)
    wishNameVal = i.value; }
function wishPopup() {
    if ((!wishPid && !wishAll.length) || !current)
        return "";
    const ev = wishNameVal.replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
    const rows = myLists().map(l => `<button class="wp-row" data-action="wp-toggle" data-lid="${l.id}" data-test="wp-list-${l.id}">${wishPick.includes(l.id) ? "\u2611" : "\u2610"} ${l.name} (${l.items.length})</button>`).join("");
    const pickErr = wishErr ? `<p class="field-error" data-test="error-wp-pick">${wishErr}</p>` : "";
    const nameErr = wishNameErr ? `<p class="field-error" data-test="error-wp-name">${wishNameErr}</p>` : "";
    const newBox = wishNew
        ? `<h4>New list</h4><input data-test="wp-name" placeholder="List name" maxlength="30" value="${ev}">${nameErr}<div class="row"><button class="btn" data-action="wp-create" data-test="wp-create" ${wishNameVal.trim() ? "" : "disabled"}>Create</button><button class="btn light" data-action="wp-newcancel" data-test="wp-newcancel">Cancel</button></div>`
        : `<button class="wp-row" data-action="wp-new" data-test="wp-new">+ Create new list</button>`;
    return `<div class="wp-back" data-test="wish-popup"><div class="wp-box"><h3>Save to wishlist</h3><p><b>${wishAll.length ? "All " + wishAll.length + " products in your basket" : byId(wishPid).name}</b></p>${rows || `<p data-test="wp-none">You have no lists yet. Create one below.</p>`}${pickErr}${newBox}<div class="row"><button class="btn" data-action="wp-add" data-test="wp-save">Save</button><button class="btn light" data-action="wp-close" data-test="wp-close">Close</button></div></div></div>`;
}
let wlOpen = 0, wlNew = false, wlRename = 0, wlDelAsk = 0, wlName = "", wlErr = "";
function wlCheck(nm, skip) {
    if (!nm)
        return "Please enter a list name.";
    if (!/^[A-Za-z0-9 ]+$/.test(nm))
        return "List name can have only letters, numbers and spaces.";
    if (myLists().some(x => x.id !== skip && x.name.toLowerCase() === nm.toLowerCase()))
        return "You already have a list with this name.";
    return "";
}
function wlListView(open) {
    const items = open.items.map(n => `<div class="wl-item">${card(byId(n))}<button class="btn light" data-action="wl-remove" data-id="${n}" data-test="wl-remove-${n}">Remove from this list</button></div>`).join("");
    return `<h2 data-test="wl-title">${open.name} (${open.items.length})</h2><div class="row"><button class="btn light" data-action="wl-back" data-test="wl-back">Back to my lists</button></div>` + (items ? `<div class="grid">${items}</div>` : `<p data-test="wl-list-empty">This list is empty.</p>`);
}
function wishlistView() {
    const lists = myLists();
    const open = lists.find(l => l.id === wlOpen);
    if (open)
        return wlListView(open);
    const ev = wlName.replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
    const err = wlErr ? `<p class="field-error" data-test="error-wl-name">${wlErr}</p>` : "";
    const dis = wlName.trim() ? "" : "disabled";
    const nameBox = (act, lid, label, cancel) => `<div class="panel wl-box"><input data-test="wl-name" placeholder="List name" maxlength="30" value="${ev}">${err}<div class="row"><button class="btn" data-action="${act}" data-lid="${lid}" data-test="${act}" ${dis}>${label}</button><button class="btn light" data-action="${cancel}" data-test="${cancel}">Cancel</button></div></div>`;
    const top = wlNew ? nameBox("wl-create", 0, "Create", "wl-newcancel") : `<button class="btn" data-action="wl-new" data-test="wl-new">+ Create new list</button>`;
    const rows = lists.map(l => {
        if (wlRename === l.id)
            return nameBox("wl-save", l.id, "Save", "wl-rename-cancel");
        if (wlDelAsk === l.id)
            return `<div class="panel wl-list" data-test="wl-list-${l.id}"><p data-test="wl-del-ask-${l.id}">Delete this list?</p><div class="row"><button class="btn" data-action="wl-del-yes" data-lid="${l.id}" data-test="wl-del-yes-${l.id}">Yes, delete</button><button class="btn light" data-action="wl-del-no" data-test="wl-del-no-${l.id}">No, keep it</button></div></div>`;
        return `<div class="panel wl-list" data-test="wl-list-${l.id}"><span><b data-test="wl-listname-${l.id}">${l.name}</b> (<span data-test="wl-count-${l.id}">${l.items.length}</span>)</span><div class="row"><button class="btn" data-action="wl-open" data-lid="${l.id}" data-test="wl-open-${l.id}">Open</button><button class="btn light" data-action="wl-rename" data-lid="${l.id}" data-test="wl-rename-${l.id}">Rename</button><button class="btn light" data-action="wl-del-ask" data-lid="${l.id}" data-test="wl-delete-${l.id}">Delete</button></div></div>`;
    }).join("");
    return `<h2>My wishlist</h2>${top}` + (rows ? `<div class="wl-lists">${rows}</div>` : `<p data-test="wishlist-empty">You have no lists yet. Click + Create new list.</p>`);
}
function emptyBasket() {
    return `<h2>Your basket</h2>${amendBanner()}<p data-test="basket-empty">Your basket is empty.</p><button class="btn" data-action="go" data-view="home">Start shopping</button>`;
}
let clearAsk = false, wishAll = [];
function amendBanner() {
    if (!amendingOrder)
        return "";
    return `<div class="panel amend-note" data-test="amend-note"><p>You are changing order <b data-test="amend-note-id">${amendingOrder}</b>. Change the quantities, then click Checkout.</p><div class="row"><button class="btn light" data-action="amend-stop" data-test="amend-stop">Stop amending</button></div></div>`;
}
let amendBackup = {};
function basketTools() {
    if (clearAsk)
        return `<div class="panel" data-test="clear-confirm"><p>Delete all items from your basket?</p><div class="row"><button class="btn" data-action="clear-yes" data-test="clear-yes">Yes, delete all</button><button class="btn light" data-action="clear-no" data-test="clear-no">No, keep them</button></div></div>`;
    return `<div class="row" style="margin:10px 0"><button class="btn light" data-action="wish-all" data-test="wish-all">Add all to wishlist</button><button class="btn light" data-action="clear-ask" data-test="clear-all">Delete all</button></div>`;
}
function basketView() {
    const ids = Object.keys(cart).map(Number);
    if (!ids.length)
        return emptyBasket();
    const rows = ids.map(id => `
    <tr data-test="basket-row-${id}">
      <td>${byId(id).name}</td><td>₹${byId(id).price}</td>
      <td><div class="qtybox"><button data-action="dec" data-id="${id}" data-test="dec-${id}">−</button>
          <input class="qty" type="number" min="1" max="99" value="${cart[id]}" data-id="${id}" data-test="qty-${id}">
          <button data-action="inc" data-id="${id}" data-test="inc-${id}">+</button></div></td>
      <td>₹${byId(id).price * cart[id]}</td>
      <td><button data-action="wishopen" data-id="${id}" data-test="basket-wish-${id}" style="margin-right:6px">Add to wishlist</button><button data-action="remove" data-id="${id}" data-test="remove-${id}">Remove</button></td>
    </tr>`).join("");
    return `<h2>Your basket</h2>${amendBanner()}
    <table><tr><th>Item</th><th>Price</th><th>Quantity</th><th>Subtotal</th><th></th></tr>${rows}</table>${basketTools()}
    <h3>Total: ₹<span data-test="basket-total">${total()}</span></h3>
    <div class="row"><button class="btn light" data-action="go" data-view="home">Continue shopping</button>
    <button class="btn" data-action="go" data-view="slot" data-test="checkout-btn">Checkout</button></div>`;
}
function checkoutView() {
    return hasDefault() ? checkoutSaved() : checkoutForm();
}
function checkoutForm() {
    if (!count())
        return emptyBasket();
    const field = (id, label, v) => `<input id="${id}" data-test="${id}" placeholder="${label}" value="${v}">`;
    return `<h2>Checkout</h2>
    <p>${count()} items, total <b>₹${total()}</b></p>
    <div class="form">
      ${field("a-name", "Full name", address.name)}${field("a-phone", "Phone (10 digits)", address.phone)}
      ${field("a-street", "Street address", address.street)}${field("a-city", "City", address.city)}${field("a-pin", "PIN code", address.pin)}
      <button class="btn" data-action="pay-page" data-test="to-payment">Proceed to payment</button>
    </div>`;
}
function paymentView() {
    return `<h2>Payment</h2><p>Amount to pay: <b>₹${total()}</b></p>
    <div class="form">
      <select id="pay-method" data-test="pay-method">
        <option value="card">Credit / debit card</option><option value="cod">Cash on delivery</option>
      </select>
      <input id="pay-detail" data-test="pay-detail" placeholder="Card number (16 digits)">
      <button class="btn" data-action="pay" data-test="pay-btn">Pay ₹${total()}</button>
    </div>
    `;
}
function doneView() {
    return `<h2 data-test="order-success">Order placed</h2>
    <p>Order ID: <b data-test="order-id">${lastOrder}</b></p><p data-test="order-slot">Delivery: <b>${lastSlot}</b></p><p>Total paid: ₹${lastTotal}</p>
    <button class="btn" data-action="go" data-view="home">Continue shopping</button>`;
}
function authView(register) {
    return `<h2>${register ? "Create account" : "Login"}</h2>
    <div class="form">
      ${register ? `<input id="name" data-test="name" placeholder="Full name">` : ""}
      <input id="email" data-test="email" type="email" placeholder="Email">
      <input id="password" data-test="password" type="password" placeholder="Password">${register ? `<ul id="pw-rules" class="rules" data-test="pw-rules">${rulesHtml("")}</ul>` : ""}
      <button class="btn" data-action="${register ? "register" : "login"}" data-test="${register ? "register-btn" : "login-btn"}">${register ? "Register" : "Login"}</button>
      <button class="btn light" data-action="go" data-view="${register ? "login" : "register"}">${register ? "I already have an account" : "Create a new account"}</button>
    </div>`;
}
const pwRules = (pw) => [
    ["At least 8 characters", pw.length >= 8],
    ["One uppercase letter", /[A-Z]/.test(pw)],
    ["One lowercase letter", /[a-z]/.test(pw)],
    ["One special character (for example @ # $ !)", /[^A-Za-z0-9]/.test(pw)]
];
const passwordOk = (pw) => pwRules(pw).every(r => r[1]);
const rulesHtml = (pw) => pwRules(pw).map((r, i) => `<li class="${r[1] ? "ok" : "bad"}" data-test="rule-${i + 1}">${r[1] ? "✓" : "✗"} ${r[0]}</li>`).join("");
function itemBlock(i) { const p = products.find(x => x.name === i.name); return `<div class="order-item" data-test="order-item"><div class="oi-img">${p ? p.image : ""}</div><div class="oi-name">${i.name}</div><div class="oi-meta">\u20B9${i.price} each</div><div class="oi-meta">Qty: ${i.qty}</div><div class="oi-sub">\u20B9${i.price * i.qty}</div></div>`; }
function profileView() {
    const u = user();
    if (!u)
        return authView(false);
    const f = (id, label, v) => `<input id="${id}" data-test="${id}" placeholder="${label}" value="${v}">`;
    const myOrders = orders[current] || [];
    const form = editId ? (myAddresses().find(a => a.id === editId) || emptyAddress()) : emptyAddress();
    const orderHtml = myOrders.length ? myOrders.map(o => `
    <div class="order" data-test="order-${o.id}">
      <div class="order-head"><b>${o.id}</b><span>${o.date}</span><span data-test="order-slot-${o.id}">${o.slot ? "Delivery: " + o.slot : ""}</span><span data-test="order-status-${o.id}" style="font-weight:600;${o.status === "Cancelled" ? "color:#b3392a" : "color:#1f7a3a"}">${o.status || "Placed"}</span></div><div class="order-head" style="margin-top:4px"><span data-test="order-method-${o.id}">${o.method}</span><b>₹${o.total}</b></div>
      <div class="order-items">${o.items.map(itemBlock).join("")}</div>${orderActions(o)}</div>`).join("") : `<p data-test="no-orders">You have not placed any orders yet.</p>`;
    const w = wished().map(byId);
    return `<h2>My profile</h2>
    <section class="panel"><h3>Customer details</h3>
      <p>Name: <b data-test="profile-name">${u.name}</b></p>
      <p>Email: <b data-test="profile-email">${u.email}</b></p></section>
    <section class="panel"><h3>My addresses (${myAddresses().length}/10)</h3>${addressCards()}<h4>${editId ? "Edit address" : "Add a new address"}</h4><div class="form">
      ${f("a-name", "Full name", form.name)}${f("a-phone", "Phone (10 digits)", form.phone)}
      ${f("a-street", "Street address", form.street)}${f("a-city", "City", form.city)}${f("a-pin", "PIN code", form.pin)}<label style="text-align:left"><input type="checkbox" id="a-default" data-test="a-default" style="width:auto" ${editId ? ((myAddresses().find(a => a.id === editId) || { isDefault: false }).isDefault ? "checked" : "") : (myAddresses().length === 0 ? "checked" : "")}> Set as default address</label>
      <button class="btn" data-action="save-address" data-test="save-address">${editId ? "Update address" : "+ Add address"}</button>${editId ? `<button class="btn light" data-action="cancel-edit" data-test="cancel-edit">Cancel</button>` : ""}</div></section>
    <section class="panel"><h3>Order details</h3>${orderHtml}</section>
    <section class="panel"><h3>Wishlist</h3>${w.length ? `<div class="grid">${w.map(card).join("")}</div>` : `<p data-test="profile-wishlist-empty">No saved items yet.</p>`}</section>
    <button class="btn" data-action="logout" data-test="profile-logout">Logout</button>`;
}
function clearErrors() {
    document.querySelectorAll(".field-error").forEach(n => n.remove());
    document.querySelectorAll(".invalid").forEach(n => n.classList.remove("invalid"));
}
// Marks each wrong field with a red border and a message under it. Typed values are kept. Returns true if there were errors.
function showErrors(errors) {
    clearErrors();
    const ids = Object.keys(errors);
    ids.forEach(id => {
        const input = el(id);
        input.classList.add("invalid");
        input.insertAdjacentHTML("afterend", `<small class="field-error" data-test="error-${id}">${errors[id]}</small>`);
    });
    if (ids.length)
        el(ids[0]).focus();
    return ids.length > 0;
}
function addressErrors(a) {
    const errors = {};
    if (!a.name)
        errors["a-name"] = "Please enter your full name.";
    else if (!/^[A-Za-z ]+$/.test(a.name))
        errors["a-name"] = "Name can only have letters.";
    if (!a.phone)
        errors["a-phone"] = "Please enter your phone number.";
    else if (!/^\d{10}$/.test(a.phone))
        errors["a-phone"] = "Phone number must be 10 digits.";
    if (!a.street)
        errors["a-street"] = "Please enter your street address.";
    if (!a.city)
        errors["a-city"] = "Please enter your city.";
    if (!a.pin)
        errors["a-pin"] = "Please enter your PIN code.";
    else if (!/^\d{6}$/.test(a.pin))
        errors["a-pin"] = "PIN code must be 6 digits.";
    return errors;
}
// A saved address belongs to the logged in account. A guest's address is not stored.
function saveAddress() {
    if (current) {
        addresses[current] = address;
        saveData("addresses", addresses);
    }
}
function render() {
    el("cart-count").textContent = String(count());
    el("wish-count").textContent = String(wished().length);
    const u = user();
    el("auth-area").innerHTML = u
        ? `<button data-action="go" data-view="profile" data-test="nav-profile">Hi, ${u.name}</button> <button data-action="logout" data-test="nav-logout">Logout</button>`
        : `<button data-action="go" data-view="login" data-test="nav-login">Login</button> <button data-action="go" data-view="register" data-test="nav-register">Register</button>`;
    el("category-list").innerHTML = ["All", ...categories].map(c => `<li><button data-action="cat" data-cat="${c}" class="${c === category ? "active" : ""}" data-test="cat-${c}">${c}</button></li>`).join("");
    const views = {
        home: homeView, wishlist: wishlistView, basket: basketView, checkout: checkoutView, slot: slotView,
        payment: paymentView, done: doneView, profile: profileView, login: () => authView(false), register: () => authView(true)
    };
    el("main").className = ["slot", "checkout", "payment", "profile", "login", "register"].includes(page) || (page === "basket" && !count()) ? "center" : "";
    el("main").innerHTML = (notice ? `<p class="notice" data-test="notice">${notice}</p>` : "") + views[page]() + wishPopup();
}
function loggedIn(email) {
    current = email;
    saveData("current", current);
    const dflt = myAddresses().find(a => a.isDefault);
    if (dflt)
        address = dflt;
    const next = afterLogin || "home";
    afterLogin = "";
    toast("You are logged in");
    go(next);
}
function updateCart() { saveData("cart", cart); render(); }
document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-action]");
    if (!t)
        return;
    const id = Number(t.dataset.id);
    switch (t.dataset.action) {
        case "slot-day":
            slotDay = Number(t.dataset.n);
            if (slotDay === 0 && slotTime >= 0 && new Date().getHours() >= SLOT_START[slotTime])
                slotTime = -1;
            render();
            break;
        case "slot-time":
            slotTime = Number(t.dataset.n);
            render();
            break;
        case "slot-next":
            if (slotDay < 0 || slotTime < 0) {
                el("slot-error").style.display = "block";
                break;
            }
            go("checkout");
            break;
        case "cancel-ask":
            cancelAsk = t.dataset.oid;
            render();
            break;
        case "cancel-no":
            cancelAsk = "";
            render();
            break;
        case "cancel-yes": {
            const o = (orders[current] || []).find(x => x.id === t.dataset.oid);
            if (o) {
                o.status = "Cancelled";
                saveData("orders", orders);
                toast("Order cancelled");
            }
            cancelAsk = "";
            render();
            break;
        }
        case "amend-start": {
            const o = (orders[current] || []).find(x => x.id === t.dataset.oid);
            if (!o || o.amended || o.status === "Cancelled")
                break;
            const nc = {};
            o.items.forEach(i => { const p = products.find(x => x.name === i.name); if (p)
                nc[p.id] = i.qty; });
            if (!amendingOrder)
                amendBackup = { ...cart };
            cart = nc;
            saveData("cart", cart);
            amendingOrder = o.id;
            cancelAsk = "";
            slotDay = -1;
            slotTime = -1;
            updateCart();
            go("basket", "Amending order " + o.id + ". Change the quantities, then click Checkout.");
            break;
        }
        case "amend-stop": {
            cart = { ...amendBackup };
            saveData("cart", cart);
            amendingOrder = "";
            amendBackup = {};
            slotDay = -1;
            slotTime = -1;
            updateCart();
            toast("Amend stopped. Your basket is back as before.");
            render();
            break;
        }
        case "go":
            wlOpen = 0;
            wlNew = false;
            wlRename = 0;
            wlDelAsk = 0;
            wlName = "";
            wlErr = "";
            clearAsk = false;
            go(t.dataset.view);
            break;
        case "cat":
            category = t.dataset.cat;
            go("home");
            break;
        case "add":
            cart[id] = (cart[id] || 0) + 1;
            toast(`${byId(id).name} added to basket`);
            updateCart();
            break;
        case "inc":
            cart[id]++;
            updateCart();
            break;
        case "dec":
            cart[id]--;
            if (cart[id] <= 0)
                delete cart[id];
            updateCart();
            break;
        case "remove":
            delete cart[id];
            updateCart();
            break;
        case "wishopen": {
            if (!current) {
                afterLogin = (page === "basket" ? "basket" : "home");
                go("login", "Please login to use your wishlist.");
                break;
            }
            wishAll = [];
            wishPid = id;
            wishErr = "";
            wishNameErr = "";
            wishNameVal = "";
            wishNew = false;
            wishPick = myLists().filter(l => l.items.includes(id)).map(l => l.id);
            render();
            break;
        }
        case "wp-toggle": {
            syncWishName();
            const lid = Number(t.dataset.lid);
            wishPick = wishPick.includes(lid) ? wishPick.filter(n => n !== lid) : [...wishPick, lid];
            wishErr = "";
            render();
            break;
        }
        case "wp-new":
            wishNew = true;
            wishNameErr = "";
            render();
            break;
        case "wp-newcancel":
            wishNew = false;
            wishNameVal = "";
            wishNameErr = "";
            render();
            break;
        case "wp-create": {
            syncWishName();
            const nm = wishNameVal.trim().replace(/\s+/g, " ");
            wishNameVal = nm;
            const lists = myLists();
            if (!nm)
                wishNameErr = "Please enter a list name.";
            else if (!/^[A-Za-z0-9 ]+$/.test(nm))
                wishNameErr = "List name can have only letters, numbers and spaces.";
            else if (lists.some(x => x.name.toLowerCase() === nm.toLowerCase()))
                wishNameErr = "You already have a list with this name.";
            else {
                const nid = lists.reduce((m, x) => Math.max(m, x.id), 0) + 1;
                lists.push({ id: nid, name: nm, items: [] });
                saveData("wishBook", wishBook);
                wishPick = [...wishPick, nid];
                wishNew = false;
                wishNameVal = "";
                wishNameErr = "";
                wishErr = "";
                toast("List created");
            }
            render();
            break;
        }
        case "wp-add": {
            if (wishAll.length) {
                if (!wishPick.length) {
                    wishErr = "Please select a list.";
                    render();
                    break;
                }
                const nm = [];
                myLists().forEach(l => { if (wishPick.includes(l.id)) {
                    l.items = [...l.items, ...wishAll.filter(p => !l.items.includes(p))];
                    nm.push(l.name);
                } });
                saveData("wishBook", wishBook);
                toast(wishAll.length + (wishAll.length === 1 ? " product" : " products") + " saved to " + nm.join(", "));
                wishAll = [];
                wishPid = 0;
                wishErr = "";
                wishNew = false;
                wishNameVal = "";
                wishNameErr = "";
                render();
                break;
            }
            const lists = myLists();
            if (!wishPick.length && !lists.some(l => l.items.includes(wishPid))) {
                wishErr = "Please select a list.";
                render();
                break;
            }
            const added = [], removed = [];
            lists.forEach(l => {
                const has = l.items.includes(wishPid), want = wishPick.includes(l.id);
                if (want && !has) {
                    l.items = [...l.items, wishPid];
                    added.push(l.name);
                }
                if (!want && has) {
                    l.items = l.items.filter(n => n !== wishPid);
                    removed.push(l.name);
                }
            });
            saveData("wishBook", wishBook);
            const pn = byId(wishPid).name;
            toast([added.length ? pn + " added to " + added.join(", ") : "", removed.length ? pn + " removed from " + removed.join(", ") : ""].filter(Boolean).join(". ") || "No changes");
            wishPid = 0;
            wishErr = "";
            wishNew = false;
            wishNameVal = "";
            wishNameErr = "";
            render();
            break;
        }
        case "wl-new":
            wlNew = true;
            wlRename = 0;
            wlDelAsk = 0;
            wlName = "";
            wlErr = "";
            render();
            break;
        case "wl-newcancel":
            wlNew = false;
            wlName = "";
            wlErr = "";
            render();
            break;
        case "wl-create": {
            const nm = wlName.trim().replace(/\s+/g, " ");
            wlName = nm;
            wlErr = wlCheck(nm, 0);
            if (!wlErr) {
                const ls = myLists();
                ls.push({ id: ls.reduce((m, x) => Math.max(m, x.id), 0) + 1, name: nm, items: [] });
                saveData("wishBook", wishBook);
                wlNew = false;
                wlName = "";
                toast("List created");
            }
            render();
            break;
        }
        case "wl-rename": {
            const l = myLists().find(x => x.id === Number(t.dataset.lid));
            if (l) {
                wlRename = l.id;
                wlNew = false;
                wlDelAsk = 0;
                wlName = l.name;
                wlErr = "";
            }
            render();
            break;
        }
        case "wl-rename-cancel":
            wlRename = 0;
            wlName = "";
            wlErr = "";
            render();
            break;
        case "wl-save": {
            const l = myLists().find(x => x.id === Number(t.dataset.lid));
            const nm = wlName.trim().replace(/\s+/g, " ");
            wlName = nm;
            wlErr = wlCheck(nm, l ? l.id : 0);
            if (l && !wlErr) {
                l.name = nm;
                saveData("wishBook", wishBook);
                wlRename = 0;
                wlName = "";
                toast("List renamed");
            }
            render();
            break;
        }
        case "wl-del-ask":
            wlDelAsk = Number(t.dataset.lid);
            wlRename = 0;
            wlNew = false;
            render();
            break;
        case "wl-del-no":
            wlDelAsk = 0;
            render();
            break;
        case "wl-del-yes": {
            const lid = Number(t.dataset.lid);
            wishBook[current] = myLists().filter(x => x.id !== lid);
            saveData("wishBook", wishBook);
            wlDelAsk = 0;
            if (wlOpen === lid)
                wlOpen = 0;
            toast("List deleted");
            render();
            break;
        }
        case "wl-open":
            wlOpen = Number(t.dataset.lid);
            render();
            break;
        case "wl-back":
            wlOpen = 0;
            render();
            break;
        case "wl-remove": {
            const l = myLists().find(x => x.id === wlOpen);
            if (l) {
                l.items = l.items.filter(n => n !== id);
                saveData("wishBook", wishBook);
                toast(byId(id).name + " removed from " + l.name);
            }
            render();
            break;
        }
        case "wish-all": {
            if (!current) {
                afterLogin = "basket";
                go("login", "Please login to use your wishlist.");
                break;
            }
            wishAll = Object.keys(cart).map(Number);
            if (!wishAll.length)
                break;
            wishPid = 0;
            wishErr = "";
            wishNameErr = "";
            wishNameVal = "";
            wishNew = false;
            wishPick = myLists().filter(l => wishAll.every(p => l.items.includes(p))).map(l => l.id);
            render();
            break;
        }
        case "clear-ask":
            clearAsk = true;
            render();
            break;
        case "clear-no":
            clearAsk = false;
            render();
            break;
        case "clear-yes":
            cart = {};
            saveData("cart", cart);
            clearAsk = false;
            updateCart();
            toast("Basket cleared");
            render();
            break;
        case "wp-close":
            wishAll = [];
            wishPid = 0;
            wishErr = "";
            wishNew = false;
            wishNameVal = "";
            wishNameErr = "";
            render();
            break;
        case "pay-page": {
            const def = myAddresses().find(a => a.isDefault);
            if (def) {
                address = def;
                go("payment");
                break;
            }
            const typed = { name: val("a-name"), phone: val("a-phone"), street: val("a-street"), city: val("a-city"), pin: val("a-pin") };
            if (showErrors(addressErrors(typed)))
                break;
            address = typed;
            if (current)
                addToBook(typed);
            go("payment");
            break;
        }
        case "save-address": {
            const typed = { name: val("a-name"), phone: val("a-phone"), street: val("a-street"), city: val("a-city"), pin: val("a-pin") };
            if (showErrors(addressErrors(typed)))
                break;
            const wantDefault = el("a-default").checked;
            const list = myAddresses();
            let saved;
            if (editId) {
                saved = list.find(x => x.id === editId);
                if (saved) {
                    saved.name = typed.name;
                    saved.phone = typed.phone;
                    saved.street = typed.street;
                    saved.city = typed.city;
                    saved.pin = typed.pin;
                }
                editId = 0;
                toast("Address updated");
            }
            else if (list.length >= 10) {
                toast("You can save only 10 addresses.");
                break;
            }
            else {
                addToBook(typed);
                saved = list[list.length - 1];
                toast("Address saved");
            }
            if (saved && wantDefault) {
                const s = saved;
                list.forEach(a => { a.isDefault = a === s; });
            }
            saveBook();
            syncAddress();
            render();
            break;
        }
        case "make-default": {
            myAddresses().forEach(a => { a.isDefault = a.id === id; });
            saveBook();
            syncAddress();
            toast("Default address changed");
            render();
            break;
        }
        case "edit-address": {
            editId = id;
            render();
            el("a-name").scrollIntoView({ behavior: "smooth", block: "center" });
            break;
        }
        case "cancel-edit":
            editId = 0;
            render();
            break;
        case "delete-address": {
            const list = myAddresses();
            const gone = list.find(a => a.id === id);
            const wasDefault = gone ? gone.isDefault : false;
            addressBook[current] = list.filter(a => a.id !== id);
            if (wasDefault && addressBook[current].length)
                addressBook[current][0].isDefault = true;
            if (editId === id)
                editId = 0;
            saveBook();
            syncAddress();
            toast("Address deleted");
            render();
            break;
        }
        case "pay": {
            const method = el("pay-method").value;
            const detail = val("pay-detail");
            if (method === "card" && !/^\d{16}$/.test(detail.replace(/\s/g, ""))) {
                showErrors({ "pay-detail": detail ? "Enter a valid 16 digit card number." : "Please enter your card number." });
                break;
            }
            if (method === "upi" && !detail.includes("@")) {
                showErrors({ "pay-detail": detail ? "Enter a valid UPI ID, for example name@bank." : "Please enter your UPI ID." });
                break;
            }
            lastOrder = amendingOrder || ("ORD" + Date.now().toString().slice(-6));
            lastTotal = total();
            lastSlot = slotText();
            const names = { card: "Card", upi: "UPI", cod: "Cash on delivery" };
            orders[current] = [{ id: lastOrder, date: new Date().toLocaleDateString("en-IN"), total: lastTotal, method: names[method], slot: slotText(), status: "Placed", addr: addrText(address), items: Object.keys(cart).map(k => ({ name: byId(Number(k)).name, qty: cart[Number(k)], price: byId(Number(k)).price })) }, ...(orders[current] || [])];
            if (amendingOrder) {
                const list = orders[current];
                const nw = list.shift();
                nw.amended = true;
                const k = list.findIndex(x => x.id === amendingOrder);
                if (k >= 0) {
                    nw.date = list[k].date;
                    list[k] = nw;
                }
                else {
                    list.unshift(nw);
                }
            }
            saveData("orders", orders);
            cart = {};
            saveData("cart", cart);
            slotDay = -1;
            slotTime = -1;
            if (amendingOrder) {
                amendingOrder = "";
                amendBackup = {};
                toast("Order updated");
            }
            go("done");
            break;
        }
        case "login": {
            const errors = {};
            if (!val("email"))
                errors["email"] = "Please enter your email.";
            if (!val("password"))
                errors["password"] = "Please enter your password.";
            if (showErrors(errors))
                break;
            const found = users.find(u => u.email === val("email").toLowerCase() && u.password === val("password"));
            if (found)
                loggedIn(found.email);
            else
                showErrors({ password: "Wrong email or password." });
            break;
        }
        case "register": {
            const email = val("email").toLowerCase();
            const errors = {};
            if (!val("name"))
                errors["name"] = "Please enter your full name.";
            else if (!/^[A-Za-z ]+$/.test(val("name")))
                errors["name"] = "Name can only have letters.";
            if (!email)
                errors["email"] = "Please enter your email.";
            else if (!/^\S+@\S+\.\S+$/.test(email))
                errors["email"] = "Enter a valid email address.";
            else if (users.some(u => u.email === email))
                errors["email"] = "This email is already registered. Please login.";
            if (!val("password"))
                errors["password"] = "Please enter a password.";
            else if (!passwordOk(val("password")))
                errors["password"] = "Password does not meet all the rules below.";
            if (showErrors(errors))
                break;
            users.push({ name: val("name"), email, password: val("password") });
            saveData("users", users);
            loggedIn(email);
            break;
        }
        case "logout":
            current = "";
            saveData("current", "");
            cart = {};
            saveData("cart", cart);
            address = emptyAddress();
            editId = 0;
            cancelAsk = "";
            wlOpen = 0;
            wlNew = false;
            wlRename = 0;
            wlDelAsk = 0;
            wlName = "";
            wlErr = "";
            wishPid = 0;
            wishAll = [];
            clearAsk = false;
            amendingOrder = "";
            amendBackup = {};
            query = "";
            category = "All";
            sort = "default";
            afterLogin = "";
            lastOrder = "";
            lastTotal = 0;
            lastSlot = "";
            slotDay = -1;
            slotTime = -1;
            el("search").value = "";
            el("sort").value = "default";
            go("home");
            break;
    }
});
document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "sort") {
        sort = t.value;
        go("home");
    }
    if (t.classList.contains("qty")) {
        const id = Number(t.dataset.id);
        const n = Math.floor(Number(t.value));
        cart[id] = n >= 1 ? Math.min(n, 99) : 1;
        updateCart();
    }
    if (t.id === "pay-method") {
        const d = el("pay-detail");
        d.style.display = t.value === "cod" ? "none" : "block";
        d.placeholder = t.value === "upi" ? "UPI ID (name@bank)" : "Card number (16 digits)";
    }
});
document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "password" && page === "register")
        el("pw-rules").innerHTML = rulesHtml(t.value);
    if (t.id === "a-name" || (t.id === "name" && page === "register"))
        t.value = t.value.replace(/[^A-Za-z ]/g, "");
    if (t.id === "a-pin")
        t.value = t.value.replace(/\D/g, "").slice(0, 6);
    if (t.classList.contains("invalid")) {
        t.classList.remove("invalid");
        const msg = t.nextElementSibling;
        if (msg && msg.classList.contains("field-error"))
            msg.remove();
    }
});
document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (e.key !== "Enter" || t.tagName !== "INPUT")
        return;
    const form = t.closest(".form");
    const button = form ? form.querySelector(".btn:not(.light)") : null;
    if (button)
        button.click();
});
function setHeaderHeight() {
    const h = document.querySelector("header");
    document.documentElement.style.setProperty("--hh", h.offsetHeight + "px");
}
setHeaderHeight();
window.addEventListener("resize", setHeaderHeight);
el("search").addEventListener("input", (e) => {
    query = e.target.value;
    page = "home";
    notice = "";
    render();
});
render();
document.addEventListener("input", (e) => {
    const t = e.target;
    if (!t || !t.matches || !t.matches("[data-test=wp-name]"))
        return;
    wishNameVal = t.value;
    wishNameErr = "";
    const er = document.querySelector("[data-test=error-wp-name]");
    if (er)
        er.remove();
    const b = document.querySelector("[data-test=wp-create]");
    if (b)
        b.disabled = !t.value.trim();
});
document.addEventListener("input", (e) => {
    const t = e.target;
    if (!t || !t.matches || !t.matches("[data-test=wl-name]"))
        return;
    wlName = t.value;
    wlErr = "";
    const er = document.querySelector("[data-test=error-wl-name]");
    if (er)
        er.remove();
    const b = document.querySelector("[data-test=wl-create],[data-test=wl-save]");
    if (b)
        b.disabled = !t.value.trim();
});
document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (e.key !== "Enter" || !t || !t.matches)
        return;
    const q = t.matches("[data-test=wp-name]") ? "[data-test=wp-create]" : t.matches("[data-test=wl-name]") ? "[data-test=wl-create],[data-test=wl-save]" : "";
    if (!q)
        return;
    const b = document.querySelector(q);
    if (b && !b.disabled)
        b.click();
});
