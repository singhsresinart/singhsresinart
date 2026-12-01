
const productGrid = document.getElementById("productGrid");
const pagination = document.createElement("div");
pagination.id = "productPagination";
pagination.className = "product-pagination";
pagination.setAttribute("aria-label", "Product pages");

const headerCartButton = document.getElementById("headerCartButton");
const headerCartCount = document.getElementById("headerCartCount");
const cartPanel = document.getElementById("cartPanel");
productGrid.insertAdjacentElement("afterend", pagination);
const productSearch = document.getElementById("productSearch");
const categoryFilters = document.getElementById("categoryFilters");
const productCount = document.getElementById("productCount");
const cartItems = document.getElementById("cartItems");
const cartCount = document.getElementById("cartCount");
const cartSubtotal = document.getElementById("cartSubtotal");
const checkoutButton = document.getElementById("checkoutButton");


let selectedCategory = "All";
const cart = {};
let products = [];
let categories = ["All"];

const PRODUCTS_PER_PAGE = 15;
let currentPage = 1;  

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

function formatPrice(price) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(price);
}

// Load active products and current stock from Supabase.
async function loadProductsFromSupabase() {
  productGrid.textContent = "Loading products...";

  const { data, error } = await supabaseClient
    .from("sra_products")
    .select("id, sku, name, category, size, price, stock_quantity, image_path")
    .eq("is_active", true)
    .order("name");

  if (error) {
    console.error("Unable to load products:", error.message);
    productGrid.textContent =
      "Unable to load products. Please refresh the page.";
    return;
  }

  products = data.map(item => ({
    id: item.sku,
    dbId: item.id,
    name: item.name,
    category: item.category,
    size: item.size,
    price: Number(item.price),
    stock: Number(item.stock_quantity),
    image: item.image_path
  }));

  categories = [
    "All",
    ...new Set(products.map(product => product.category))
  ];

  renderCategories();
  renderProducts();
  renderCart();
}

function renderCategories() {
  categoryFilters.innerHTML = "";

  categories.forEach(category => {
    const button = document.createElement("button");
    button.type = "button";
    button.className =
      "category-button" +
      (category === selectedCategory ? " active" : "");
    button.textContent = category;
    button.setAttribute(
      "aria-pressed",
      String(category === selectedCategory)
    );

    button.addEventListener("click", () => {
      selectedCategory = category;
      currentPage = 1;
      renderCategories();
      renderProducts();
    });

    categoryFilters.appendChild(button);
  });
}

// Create the image preview popup the first time it is needed.
function createProductImageModal() {
  let modal = document.getElementById("productImageModal");

  if (modal) return modal;

  if (!document.getElementById("productImageModalStyles")) {
    const style = document.createElement("style");
    style.id = "productImageModalStyles";

    style.textContent = `
      .product-image img {
        cursor: zoom-in;
      }

      .product-image img:focus-visible {
        outline: 3px solid #7d2d3b;
        outline-offset: 2px;
      }

      .product-image-modal {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 10000;
        padding: 20px;
        background: rgba(25, 18, 18, 0.84);
        align-items: center;
        justify-content: center;
      }

      .product-image-modal.open {
        display: flex;
      }

      .product-image-modal-content {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        width: min(900px, 94vw);
        max-height: 92vh;
        padding: 48px 22px 22px;
        border-radius: 16px;
        background: #faf6ef;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
      }

      .product-image-modal-photo {
        display: block;
        max-width: 100%;
        max-height: 76vh;
        width: auto;
        height: auto;
        object-fit: contain;
        border-radius: 8px;
      }

      .product-image-modal-caption {
        color: #3a2929;
        text-align: center;
        font-size: 15px;
        line-height: 1.5;
      }

      .product-image-modal-close {
        position: absolute;
        top: 8px;
        right: 8px;
        z-index: 1;
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border: 0;
        border-radius: 50%;
        background: #7d2d3b;
        color: #fff;
        font-size: 28px;
        line-height: 1;
        cursor: pointer;
      }

      .product-image-modal-close:focus-visible {
        outline: 3px solid #b9955b;
        outline-offset: 2px;
      }

      @media (max-width: 600px) {
        .product-image-modal {
          padding: 10px;
        }

        .product-image-modal-content {
          width: 100%;
          padding: 48px 12px 14px;
        }

        .product-image-modal-photo {
          max-height: 78vh;
        }
      }
    `;

    document.head.appendChild(style);
  }

  modal = document.createElement("div");
  modal.id = "productImageModal";
  modal.className = "product-image-modal";

  modal.innerHTML = `
    <div
      class="product-image-modal-content"
      role="dialog"
      aria-modal="true"
      aria-label="Product image preview"
    >
      <button
        type="button"
        class="product-image-modal-close"
        aria-label="Close image preview"
      >&times;</button>

      <img class="product-image-modal-photo" alt="">
      <div class="product-image-modal-caption"></div>
    </div>
  `;

  document.body.appendChild(modal);

  const closeModal = () => {
    modal.classList.remove("open");
    document.body.style.overflow = "";

    if (modal.returnFocusTo && document.contains(modal.returnFocusTo)) {
      modal.returnFocusTo.focus();
    }
  };

  modal.querySelector(".product-image-modal-close")
    .addEventListener("click", closeModal);

  modal.addEventListener("click", event => {
    if (event.target === modal) {
      closeModal();
    }
  });

  modal.querySelector(".product-image-modal-content")
    .addEventListener("click", event => {
      event.stopPropagation();
    });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && modal.classList.contains("open")) {
      closeModal();
    }
  });

  return modal;
}

// Open the selected product image in a larger preview.
function openProductImage(product) {
  if (!product.image) {
    alert("An image is not available for this product.");
    return;
  }

  const modal = createProductImageModal();
  const preview = modal.querySelector(".product-image-modal-photo");

  preview.src = product.image;
  preview.alt = `${product.name} — ${product.size}`;

  modal.querySelector(".product-image-modal-caption").textContent =
    `${product.name} · ${product.size}`;

  modal.returnFocusTo = document.activeElement;
  modal.classList.add("open");
  document.body.style.overflow = "hidden";

  modal.querySelector(".product-image-modal-close").focus();
}


function renderProducts() {
  const searchTerm = productSearch.value.trim().toLowerCase();

  const filteredProducts = products.filter(product => {
    const matchesCategory =
      selectedCategory === "All" ||
      product.category === selectedCategory;

    const searchableText =
      `${product.name} ${product.size} ${product.category}`.toLowerCase();

    return matchesCategory && searchableText.includes(searchTerm);
  });

  productCount.textContent =
    `${filteredProducts.length} product` +
    (filteredProducts.length === 1 ? "" : "s");

  // Keep the current page valid after filtering.
  const totalPages = Math.ceil(
    filteredProducts.length / PRODUCTS_PER_PAGE
  );

  if (totalPages === 0) {
    currentPage = 1;
  } else if (currentPage > totalPages) {
    currentPage = totalPages;
  }

  productGrid.innerHTML = "";
  pagination.innerHTML = "";

  if (filteredProducts.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "empty-message";
    emptyMessage.textContent =
      "No products found. Try another search or category.";

    productGrid.appendChild(emptyMessage);
    return;
  }

  // Display only 15 products on the current page.
  const startIndex = (currentPage - 1) * PRODUCTS_PER_PAGE;
  const pageProducts = filteredProducts.slice(
    startIndex,
    startIndex + PRODUCTS_PER_PAGE
  );

  pageProducts.forEach(product => {
    const card = document.createElement("article");
    card.className = "product-card";

    const imageWrap = document.createElement("div");
    imageWrap.className = "product-image";

    const image = document.createElement("img");
    image.src = product.image || "";
    image.alt = `${product.name} — ${product.size}`;
    image.loading = "lazy";
    image.tabIndex = 0;
    image.setAttribute("role", "button");
    image.setAttribute(
      "aria-label",
      `View larger image of ${product.name}`
    );
    image.title = "Click to view larger image";

    image.addEventListener("click", () => {
      openProductImage(product);
    });

    image.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openProductImage(product);
      }
    });

    image.addEventListener("error", () => {
      image.remove();

      if (!imageWrap.querySelector(".image-placeholder")) {
        const placeholder = document.createElement("p");
        placeholder.className = "image-placeholder";
        placeholder.textContent = "Product image unavailable";
        imageWrap.appendChild(placeholder);
      }
    });

    const stockBadge = document.createElement("span");
    stockBadge.className =
      "stock-badge" + (product.stock <= 0 ? " out-of-stock" : "");
    stockBadge.textContent =
      product.stock <= 0
        ? "Out of Stock"
        : `${product.stock} in stock`;

    imageWrap.append(image, stockBadge);

    const info = document.createElement("div");
    info.className = "product-info";

    const category = document.createElement("p");
    category.className = "product-category";
    category.textContent = product.category;

    const name = document.createElement("h3");
    name.textContent = product.name;

    const description = document.createElement("p");
    description.className = "product-description";
    description.textContent = product.size;

    const bottom = document.createElement("div");
    bottom.className = "product-bottom";

    const price = document.createElement("span");
    price.className = "product-price";
    price.textContent = formatPrice(product.price);

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "add-to-cart";
    addButton.dataset.productId = product.id;

    updateProductButton(addButton, product);

    addButton.addEventListener("click", () => {
      addToCart(product.id);
    });

    bottom.append(price, addButton);
    info.append(category, name, description, bottom);
    card.append(imageWrap, info);
    productGrid.appendChild(card);
  });

  // Build pagination controls only when multiple pages exist.
  
  // Build numbered pagination controls.
  if (totalPages > 1) {
    const addPageButton = (label, page, options = {}) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.disabled = Boolean(options.disabled);

      if (options.active) {
        button.classList.add("active");
        button.setAttribute("aria-current", "page");
      }

      button.addEventListener("click", () => {
        if (page < 1 || page > totalPages || page === currentPage) {
          return;
        }

        currentPage = page;
        renderProducts();

        productGrid.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });

      pagination.appendChild(button);
    };

    const addEllipsis = () => {
      const ellipsis = document.createElement("span");
      ellipsis.className = "pagination-ellipsis";
      ellipsis.textContent = "…";
      ellipsis.setAttribute("aria-hidden", "true");
      pagination.appendChild(ellipsis);
    };

    // Previous button
    addPageButton("← Previous", currentPage - 1, {
      disabled: currentPage === 1
    });

    // Always show the first page.
    addPageButton("1", 1, {
      active: currentPage === 1
    });

    // Pages around the current page.
    const startPage = Math.max(2, currentPage - 1);
    const endPage = Math.min(totalPages - 1, currentPage + 1);

    if (startPage > 2) {
      addEllipsis();
    }

    for (let page = startPage; page <= endPage; page++) {
      addPageButton(String(page), page, {
        active: page === currentPage
      });
    }

    if (endPage < totalPages - 1) {
      addEllipsis();
    }

    // Always show the last page when there is more than one.
    if (totalPages > 1) {
      addPageButton(String(totalPages), totalPages, {
        active: currentPage === totalPages
      });
    }

    // Next button
    addPageButton("Next →", currentPage + 1, {
      disabled: currentPage === totalPages
    });
  }

}



function updateProductButton(button, product) {
  const quantity = cart[product.id] || 0;
  const outOfStock = product.stock <= 0;

  button.replaceChildren();
  button.classList.remove("quantity-button");

  if (outOfStock) {
    button.textContent = "Out of Stock";
    button.disabled = true;
    button.title = "This product is currently out of stock";
    return;
  }

  if (quantity === 0) {
    button.textContent = "Add to Cart";
    button.disabled = false;
    button.title = "";
    return;
  }

  // Show quantity controls when the product is in the cart.
  button.disabled = false;
  button.title = "";
  button.classList.add("quantity-button");

  const decrease = document.createElement("span");
  decrease.className = "quantity-control";
  decrease.textContent = "−";
  decrease.setAttribute("role", "button");
  decrease.setAttribute("tabindex", "0");
  decrease.setAttribute("aria-label", `Decrease ${product.name} quantity`);

  const quantityLabel = document.createElement("span");
  quantityLabel.className = "quantity-value";
  quantityLabel.textContent = quantity;
  quantityLabel.setAttribute("aria-live", "polite");

  const increase = document.createElement("span");
  increase.className = "quantity-control";
  increase.textContent = "+";
  increase.setAttribute("role", "button");
  increase.setAttribute("tabindex", "0");
  increase.setAttribute("aria-label", `Increase ${product.name} quantity`);

  if (quantity >= product.stock) {
    increase.classList.add("quantity-disabled");
    increase.setAttribute("aria-disabled", "true");
  }

  const decreaseQuantity = event => {
    event.stopPropagation();
    changeQuantity(product.id, -1);
  };

  const increaseQuantity = event => {
    event.stopPropagation();

    if (quantity < product.stock) {
      changeQuantity(product.id, 1);
    }
  };

  decrease.addEventListener("click", decreaseQuantity);
  increase.addEventListener("click", increaseQuantity);

  decrease.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      decreaseQuantity(event);
    }
  });

  increase.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      increaseQuantity(event);
    }
  });

  button.append(decrease, quantityLabel, increase);
}


function updateAllProductButtons() {
  document.querySelectorAll(".add-to-cart").forEach(button => {
    const product = products.find(
      item => item.id === button.dataset.productId
    );

    if (product) {
      updateProductButton(button, product);
    }
  });
}

function addToCart(productId) {
  const product = products.find(item => item.id === productId);
  if (!product || product.stock <= 0) return;

  const currentQuantity = cart[productId] || 0;

  if (currentQuantity >= product.stock) {
    alert("You cannot add more than the available stock.");
    return;
  }

  cart[productId] = currentQuantity + 1;
  renderCart();
}

function changeQuantity(productId, change) {
  const product = products.find(item => item.id === productId);
  if (!product) return;

  const nextQuantity = (cart[productId] || 0) + change;

  if (nextQuantity <= 0) {
    delete cart[productId];
  } else if (nextQuantity <= product.stock) {
    cart[productId] = nextQuantity;
  } else {
    alert("You cannot exceed the available stock.");
    return;
  }

  renderCart();
}

function removeFromCart(productId) {
  delete cart[productId];
  renderCart();
}

function renderCart() {
  cartItems.innerHTML = "";

  const entries = Object.entries(cart).filter(([productId, quantity]) => {
    const product = products.find(item => item.id === productId);
    return product && quantity > 0;
  });

  let totalQuantity = 0;
  let subtotal = 0;

  if (entries.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "empty-message";
    emptyMessage.textContent =
      "Your cart is empty. Add products to get started.";
    cartItems.appendChild(emptyMessage);
  }

  entries.forEach(([productId, quantity]) => {
    const product = products.find(item => item.id === productId);
    if (!product) return;

    totalQuantity += quantity;
    subtotal += product.price * quantity;

    const item = document.createElement("div");
    item.className = "cart-item";

    const details = document.createElement("div");

    const name = document.createElement("p");
    name.className = "cart-item-name";
    name.textContent = product.name;

    const description = document.createElement("div");
    description.className = "cart-item-details";
    description.textContent =
      `${product.size} · ${formatPrice(product.price)} each`;

    details.append(name, description);

    const linePrice = document.createElement("strong");
    linePrice.className = "cart-item-price";
    linePrice.textContent = formatPrice(product.price * quantity);
    linePrice.setAttribute("aria-label", "Item total");

    const actions = document.createElement("div");
    actions.className = "cart-item-actions";

    const quantityControls = document.createElement("div");
    quantityControls.className = "cart-quantity";

    const decrease = document.createElement("button");
    decrease.type = "button";
    decrease.textContent = "−";
    decrease.setAttribute(
      "aria-label",
      `Decrease ${product.name} quantity`
    );
    decrease.addEventListener("click", () => {
      changeQuantity(productId, -1);
    });

    const quantityText = document.createElement("span");
    quantityText.textContent = quantity;
    quantityText.setAttribute("aria-label", "Quantity");

    const increase = document.createElement("button");
    increase.type = "button";
    increase.textContent = "+";
    increase.disabled = quantity >= product.stock;
    increase.setAttribute(
      "aria-label",
      `Increase ${product.name} quantity`
    );
    increase.addEventListener("click", () => {
      changeQuantity(productId, 1);
    });

    quantityControls.append(decrease, quantityText, increase);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "cart-remove";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      removeFromCart(productId);
    });

    actions.append(quantityControls, remove);
    item.append(details, linePrice, actions);
    cartItems.appendChild(item);
  });

  cartCount.textContent = totalQuantity;
  headerCartCount.textContent = totalQuantity;
  cartSubtotal.textContent = formatPrice(subtotal);
  checkoutButton.disabled = entries.length === 0;

  updateAllProductButtons();
}

// Submit the order request to the Supabase Edge Function.
checkoutButton.addEventListener("click", async () => {
  const entries = Object.entries(cart).filter(
    ([, quantity]) => quantity > 0
  );

  if (entries.length === 0) return;

  const customerName = window.prompt("Please enter your full name:");
  if (!customerName || !customerName.trim()) return;

  const customerMobile = window.prompt("Please enter your mobile number:");
  if (!customerMobile || !customerMobile.trim()) return;

  const cleanMobile = customerMobile.replace(/[\s()+-]/g, "");

  if (!/^\d{10,15}$/.test(cleanMobile)) {
    alert(
      "Please enter a valid mobile number, including country code if needed."
    );
    return;
  }

  const items = entries.map(([productId, quantity]) => {
    const product = products.find(item => item.id === productId);

    return product
      ? { sku: product.id, quantity }
      : null;
  }).filter(Boolean);

  if (
    items.length !== entries.length ||
    items.some(item => !item.sku)
  ) {
    alert(
      "We couldn't verify one or more products. Please refresh the page and try again."
    );
    return;
  }

  const originalLabel = checkoutButton.textContent;
  checkoutButton.disabled = true;
  checkoutButton.textContent = "Submitting order...";

  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/submit-supplies-order`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_PUBLISHABLE_KEY
        },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_mobile: cleanMobile,
          customer_email: "",
          items
        })
      }
    );

    const result = await response.json().catch(() => ({}));

    if (
      !response.ok ||
      result.success !== true ||
      !result.order_number
    ) {
      throw new Error(
        result.error ||
        "The order could not be submitted. Please try again."
      );
    }

    const orderNumber = result.order_number;

    for (const [productId] of entries) {
      delete cart[productId];
    }

    renderCart();

    alert(
      `Order request submitted successfully!\n\n` +
      `Order number: ${orderNumber}\n` +
      `Status: Pending review\n\n` +
      `We will review availability and contact you to confirm the order.`
    );
  } catch (error) {
    console.error("Order submission failed:", error);

    alert(
      error.message ||
      "Unable to submit your order. Please try again."
    );
  } finally {
    checkoutButton.textContent = originalLabel;
    renderCart();
  }
});

productSearch.addEventListener("input", () => {
  currentPage = 1;
  renderProducts();
});

headerCartButton.addEventListener("click", () => {
  cartPanel.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
});

loadProductsFromSupabase();
