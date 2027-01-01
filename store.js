(() => {
"use strict";
const PAGE_SIZE = 16;
const HOME_LIMIT = 8;
const DATA_FILE = "products.json";
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

// Keep cover paths relative so they also work on GitHub Pages project sites.
const imgPath = value => {
  if (!value) return "";
  const path = String(value).trim();
  if (/^https?:\/\//i.test(path)) return path;
  return path.replace(/^\.?\//, "").replace(/^\/+/, "");
};

const price = (value, currency = "USD") => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "";
  try {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: currency || "USD"
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
};

const isPublished = product =>
  String(product.status || "").toUpperCase() === "PUBLISHED" &&
  product.id && product.title && product.cover;

async function getProducts() {
  const response = await fetch(`${DATA_FILE}?v=${Date.now()}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Katalog ebook tidak dapat dimuat (${response.status}).`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("products.json harus berisi array JSON.");
  return data
    .filter(isPublished)
    .sort((a, b) => (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0));
}

function cover(product) {
  const source = imgPath(product.cover);
  const alt = esc(product.title);
  return source
    ? `<img class="product-cover" src="${esc(source)}" alt="${alt}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.hidden=false"><div class="cover-fallback" hidden>${alt}</div>`
    : `<div class="cover-fallback">${alt}</div>`;
}

function card(product) {
  const id = encodeURIComponent(product.id);
  const title = esc(product.title);
  return `<article class="product-card">
    <a class="product-cover-link" href="product.html?id=${id}">${cover(product)}</a>
    <div class="product-info">
      <a class="product-title" href="product.html?id=${id}">${title}</a>
      <p class="product-description">${esc(product.shortDescription || "")}</p>
      <div class="product-meta">
        <span class="product-price">${esc(price(product.price, product.currency || "USD"))}</span>
        <a class="product-details-link" href="product.html?id=${id}">Detail ↗</a>
      </div>
    </div>
  </article>`;
}

function empty(message) {
  return `<div class="empty-state"><strong>Belum ada ebook yang diterbitkan</strong>${esc(message)}</div>`;
}

async function home() {
  const element = document.getElementById("latest-grid");
  if (!element) return;
  try {
    const products = await getProducts();
    element.innerHTML = products.length
      ? products.slice(0, HOME_LIMIT).map(card).join("")
      : empty("Ebook baru akan tampil di sini setelah diterbitkan.");
  } catch (error) {
    element.innerHTML = `<div class="error-state">${esc(error.message)}</div>`;
  }
}

async function catalog() {
  const grid = document.getElementById("all-ebooks-grid");
  if (!grid) return;

  const count = document.getElementById("catalog-count");
  const pages = document.getElementById("pagination");
  const search = document.getElementById("ebook-search");
  const requestedPage = Math.max(1, parseInt(new URLSearchParams(location.search).get("page") || "1", 10) || 1);

  try {
    const allProducts = await getProducts();
    let filteredProducts = allProducts;

    function draw(items, page) {
      const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
      const currentPage = Math.min(page, totalPages);
      const subset = items.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

      grid.innerHTML = subset.length
        ? subset.map(card).join("")
        : empty("Ebook pertama kami akan tampil di sini setelah tersedia.");
      count.textContent = `${items.length} ebook tersedia`;

      const pagination = [];
      if (currentPage > 1) pagination.push(`<a href="ebooks.html?page=${currentPage - 1}" aria-label="Halaman sebelumnya">←</a>`);
      for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
        pagination.push(pageNumber === currentPage
          ? `<span class="current" aria-current="page">${pageNumber}</span>`
          : `<a href="ebooks.html?page=${pageNumber}" aria-label="Halaman ${pageNumber}">${pageNumber}</a>`);
      }
      if (currentPage < totalPages) pagination.push(`<a href="ebooks.html?page=${currentPage + 1}" aria-label="Halaman berikutnya">→</a>`);
      pages.innerHTML = totalPages > 1 ? pagination.join("") : "";
    }

    draw(filteredProducts, requestedPage);
    if (search) {
      search.addEventListener("input", () => {
        const query = search.value.trim().toLocaleLowerCase("id-ID");
        filteredProducts = allProducts.filter(product =>
          `${product.title || ""} ${product.shortDescription || ""} ${product.description || ""}`
            .toLocaleLowerCase("id-ID").includes(query)
        );
        draw(filteredProducts, 1);
      });
    }
  } catch (error) {
    grid.innerHTML = `<div class="error-state">${esc(error.message)}</div>`;
    count.textContent = "Katalog tidak tersedia";
  }
}

async function detail() {
  const element = document.getElementById("product-detail");
  if (!element) return;

  const id = new URLSearchParams(location.search).get("id");
  if (!id) {
    element.innerHTML = empty("Pilih ebook dari halaman Semua Ebook.");
    return;
  }

  try {
    const products = await getProducts();
    const product = products.find(item => String(item.id) === id);
    if (!product) {
      element.innerHTML = empty("Ebook ini tidak tersedia atau belum diterbitkan.");
      return;
    }

    const checkout = /^https:\/\/\S+/i.test(String(product.checkoutUrl || "")) ? product.checkoutUrl : "";
    const features = Array.isArray(product.features) ? product.features : [];
    const source = imgPath(product.cover);

    element.innerHTML = `<div class="detail-layout">
      <div class="detail-cover-wrap"><img class="detail-cover" src="${esc(source)}" alt="Sampul ${esc(product.title)}"></div>
      <div class="detail-content">
        <div class="detail-category">${esc(product.category || "EBOOK DIGITAL")}</div>
        <h1>${esc(product.title)}</h1>
        <p class="detail-short">${esc(product.shortDescription || "")}</p>
        <div class="detail-price">${esc(price(product.price, product.currency || "USD"))}</div>
        <div class="detail-description">${esc(product.description || product.shortDescription || "")}</div>
        ${features.length ? `<ul class="detail-features">${features.map(feature => `<li>${esc(feature)}</li>`).join("")}</ul>` : ""}
        ${checkout
          ? `<a class="button detail-buy" href="${esc(checkout)}" target="_blank" rel="noopener">Beli Sekarang ↗</a>`
          : `<span class="button button-secondary detail-buy">Checkout belum tersedia</span>`}
        <p class="detail-note">Informasi pengiriman digital akan diberikan saat checkout.</p>
      </div>
    </div>`;

    document.title = `${product.title} | Ruang Bisnis Digital`;
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) metaDescription.content = product.shortDescription || product.title;
  } catch (error) {
    element.innerHTML = `<div class="error-state">${esc(error.message)}</div>`;
  }
}

function nav() {
  const button = document.querySelector(".menu-toggle");
  const navigation = document.querySelector(".main-nav");
  if (!button || !navigation) return;

  button.addEventListener("click", () => {
    const isOpen = navigation.classList.toggle("open");
    button.setAttribute("aria-expanded", String(isOpen));
    button.textContent = isOpen ? "×" : "☰";
  });

  navigation.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    navigation.classList.remove("open");
    button.setAttribute("aria-expanded", "false");
    button.textContent = "☰";
  }));
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".year").forEach(element => {
    element.textContent = new Date().getFullYear();
  });
  nav();
  home();
  catalog();
  detail();
});
})();
