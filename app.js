// Database using IndexedDB
class Database {
  constructor() {
    this.dbName = "MiDespensaDB"
    this.version = 1
    this.db = null
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version)

      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        this.db = request.result
        resolve()
      }

      request.onupgradeneeded = (event) => {
        const db = event.target.result

        // Store for products
        if (!db.objectStoreNames.contains("products")) {
          const productStore = db.createObjectStore("products", { keyPath: "id", autoIncrement: true })
          productStore.createIndex("code", "code", { unique: true })
          productStore.createIndex("description", "description", { unique: false })
          productStore.createIndex("sucursal", "sucursal", { unique: false })
        }

        // Store for mandados
        if (!db.objectStoreNames.contains("mandados")) {
          const mandadoStore = db.createObjectStore("mandados", { keyPath: "id", autoIncrement: true })
          mandadoStore.createIndex("date", "date", { unique: false })
          mandadoStore.createIndex("sucursal", "sucursal", { unique: false })
        }
      }
    })
  }

  async addProduct(product) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["products"], "readwrite")
      const store = transaction.objectStore("products")
      const request = store.add(product)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async updateProduct(product) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["products"], "readwrite")
      const store = transaction.objectStore("products")
      const request = store.put(product)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async deleteProduct(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["products"], "readwrite")
      const store = transaction.objectStore("products")
      const request = store.delete(id)

      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  }

  async getProduct(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["products"], "readonly")
      const store = transaction.objectStore("products")
      const request = store.get(id)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async getProductByCode(code) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["products"], "readonly")
      const store = transaction.objectStore("products")
      const index = store.index("code")
      const request = index.get(code)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async getAllProducts() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["products"], "readonly")
      const store = transaction.objectStore("products")
      const request = store.getAll()

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async addMandado(mandado) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["mandados"], "readwrite")
      const store = transaction.objectStore("mandados")
      const request = store.add(mandado)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async getAllMandados() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["mandados"], "readonly")
      const store = transaction.objectStore("mandados")
      const request = store.getAll()

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }

  async getMandado(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["mandados"], "readonly")
      const store = transaction.objectStore("mandados")
      const request = store.get(id)

      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
}

// App State
const app = {
  db: new Database(),
  currentCart: [],
  currentProduct: null,
  currentView: "shopping",
  stream: null,
}

// Initialize App
document.addEventListener("DOMContentLoaded", async () => {
  try {
    await app.db.init()
    initializeEventListeners()
    updateBudgetDisplay()
    await loadProducts()
    await loadMandados()
    showToast("¡App lista para usar!", "success")
  } catch (error) {
    console.error("Error initializing app:", error)
    showToast("Error al inicializar la app", "error")
  }
})

// Event Listeners
function initializeEventListeners() {
  // Navigation
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view
      switchView(view)
    })
  })

  // Shopping View
  document.getElementById("scanBarcodeBtn").addEventListener("click", openScanModal)
  document.getElementById("manualAddBtn").addEventListener("click", () => {
    openProductModalForNewProduct()
  })
  document.getElementById("finishShoppingBtn").addEventListener("click", () => {
    if (app.currentCart.length === 0) {
      showToast("El carrito está vacío", "warning")
      return
    }
    openFinishModal()
  })

  // Products View
  document.getElementById("addProductBtn").addEventListener("click", () => {
    openProductModalForNewProduct()
  })
  document.getElementById("searchProducts").addEventListener("input", (e) => {
    filterProducts(e.target.value)
  })

  // Mandados View
  document.getElementById("filterSucursal").addEventListener("change", (e) => {
    filterMandados(e.target.value)
  })

  // Product Form
  document.getElementById("productForm").addEventListener("submit", handleProductSubmit)

  // Add to Cart Form
  document.getElementById("addToCartForm").addEventListener("submit", handleAddToCart)
  document.getElementById("cartQuantity").addEventListener("input", updateItemTotal)

  // Finish Mandado Form
  document.getElementById("finishMandadoForm").addEventListener("submit", handleFinishMandado)
}

// View Management
function switchView(view) {
  app.currentView = view

  // Update navigation
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view)
  })

  // Update views
  document.querySelectorAll(".view").forEach((v) => {
    v.classList.remove("active")
  })
  document.getElementById(`${view}View`).classList.add("active")

  // Load data for view
  if (view === "products") {
    loadProducts()
  } else if (view === "mandados") {
    loadMandados()
  }
}

// Budget Display
function updateBudgetDisplay() {
  const total = app.currentCart.reduce((sum, item) => sum + item.total, 0)
  document.getElementById("totalBudget").textContent = `$${total.toFixed(2)}`
}

// Cart Management
function renderCart() {
  const cartItems = document.getElementById("cartItems")

  if (app.currentCart.length === 0) {
    cartItems.innerHTML = `
            <div class="empty-state">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                    <circle cx="9" cy="21" r="1"></circle>
                    <circle cx="20" cy="21" r="1"></circle>
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                </svg>
                <p>El carrito está vacío</p>
                <p class="empty-subtitle">Escanea o agrega productos para comenzar</p>
            </div>
        `
    return
  }

  cartItems.innerHTML = app.currentCart
    .map(
      (item, index) => `
        <div class="cart-item">
            <img src="${item.product.image || "https://placehold.co/60x60?text=Sin+Imagen"}" 
                 alt="${item.product.description}" 
                 class="cart-item-image">
            <div class="cart-item-info">
                <div class="cart-item-title">${item.product.description}</div>
                <div class="cart-item-meta">
                    ${item.quantity} ${item.product.unit} × $${item.product.price.toFixed(2)}
                </div>
            </div>
            <div class="cart-item-price">$${item.total.toFixed(2)}</div>
            <button class="btn btn-danger btn-sm cart-item-remove" onclick="removeFromCart(${index})">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        </div>
    `,
    )
    .join("")
}

function removeFromCart(index) {
  app.currentCart.splice(index, 1)
  renderCart()
  updateBudgetDisplay()
  showToast("Producto eliminado del carrito", "success")
}

async function handleAddToCart(e) {
  e.preventDefault()

  const productId = Number.parseInt(document.getElementById("cartProductId").value)
  const quantity = Number.parseFloat(document.getElementById("cartQuantity").value)

  const product = await app.db.getProduct(productId)

  let total
  if (product.unit === "kg") {
    total = quantity * product.price
  } else if (product.unit === "g") {
    total = (quantity / 1000) * product.price
  } else {
    total = quantity * product.price
  }

  app.currentCart.push({
    product,
    quantity,
    total,
  })

  renderCart()
  updateBudgetDisplay()
  closeAddToCartModal()
  showToast("Producto agregado al carrito", "success")
}

// Product Management
async function handleProductSubmit(e) {
  e.preventDefault()

  const id = document.getElementById("productId").value
  const product = {
    code: document.getElementById("productCode").value,
    description: document.getElementById("productDescription").value,
    price: Number.parseFloat(document.getElementById("productPrice").value),
    unit: document.getElementById("productUnit").value,
    sucursal: document.getElementById("productSucursal").value,
    image: app.currentProduct?.image || null,
  }

  try {
    if (id) {
      product.id = Number.parseInt(id)
      await app.db.updateProduct(product)
      showToast("Producto actualizado", "success")
    } else {
      await app.db.addProduct(product)
      showToast("Producto agregado", "success")
    }

    closeProductModal()
    await loadProducts()
  } catch (error) {
    console.error("Error saving product:", error)
    showToast("Error al guardar el producto", "error")
  }
}

async function loadProducts() {
  const products = await app.db.getAllProducts()
  renderProducts(products)
}

function renderProducts(products) {
  const productsList = document.getElementById("productsList")

  if (products.length === 0) {
    productsList.innerHTML = `
            <div class="empty-state">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                </svg>
                <p>No hay productos registrados</p>
                <p class="empty-subtitle">Agrega tu primer producto para comenzar</p>
            </div>
        `
    return
  }

  productsList.innerHTML = products
    .map(
      (product) => `
        <div class="product-card" data-id="${product.id}">
            <img src="${product.image || "https://placehold.co/280x160?text=Producto+sin+imagen"}" 
                 alt="${product.description}" 
                 class="product-image">
            <div class="product-info">
                <h4>${product.description}</h4>
                <div class="product-meta">
                    <span>Código: ${product.code}</span>
                    <span>Unidad: ${product.unit}</span>
                    <span>Sucursal: ${product.sucursal}</span>
                </div>
                <div class="product-price">$${product.price.toFixed(2)} / ${product.unit}</div>
                <div class="product-actions">
                    <button class="btn btn-primary btn-sm" onclick="addProductToCart(${product.id})">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="9" cy="21" r="1"></circle>
                            <circle cx="20" cy="21" r="1"></circle>
                            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                        </svg>
                        Agregar
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="editProduct(${product.id})">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                        </svg>
                        Editar
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="deleteProduct(${product.id})">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    `,
    )
    .join("")
}

function filterProducts(searchTerm) {
  const cards = document.querySelectorAll(".product-card")
  const term = searchTerm.toLowerCase()

  cards.forEach((card) => {
    const text = card.textContent.toLowerCase()
    card.style.display = text.includes(term) ? "block" : "none"
  })
}

async function addProductToCart(productId) {
  const product = await app.db.getProduct(productId)
  openAddToCartModal(product)
}

async function editProduct(productId) {
  const product = await app.db.getProduct(productId)
  openProductModalForEdit(product)
}

async function deleteProduct(productId) {
  if (!confirm("¿Estás seguro de eliminar este producto?")) {
    return
  }

  try {
    await app.db.deleteProduct(productId)
    await loadProducts()
    showToast("Producto eliminado", "success")
  } catch (error) {
    console.error("Error deleting product:", error)
    showToast("Error al eliminar el producto", "error")
  }
}

// Mandados Management
async function handleFinishMandado(e) {
  e.preventDefault()

  const sucursal = document.getElementById("mandadoSucursal").value

  if (!sucursal) {
    showToast("Selecciona una sucursal", "warning")
    return
  }

  const mandado = {
    sucursal,
    date: new Date().toISOString(),
    items: app.currentCart.map((item) => ({
      productId: item.product.id,
      description: item.product.description,
      quantity: item.quantity,
      unit: item.product.unit,
      price: item.product.price,
      total: item.total,
      image: item.product.image,
    })),
    total: app.currentCart.reduce((sum, item) => sum + item.total, 0),
  }

  try {
    await app.db.addMandado(mandado)
    app.currentCart = []
    renderCart()
    updateBudgetDisplay()
    closeFinishModal()
    showToast("¡Mandado guardado exitosamente!", "success")
    switchView("mandados")
  } catch (error) {
    console.error("Error saving mandado:", error)
    showToast("Error al guardar el mandado", "error")
  }
}

async function loadMandados() {
  const mandados = await app.db.getAllMandados()
  renderMandados(mandados.reverse()) // Most recent first
}

function renderMandados(mandados) {
  const mandadosList = document.getElementById("mandadosList")

  if (mandados.length === 0) {
    mandadosList.innerHTML = `
            <div class="empty-state">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
                <p>No hay mandados registrados</p>
                <p class="empty-subtitle">Completa una compra para ver el historial</p>
            </div>
        `
    return
  }

  mandadosList.innerHTML = mandados
    .map((mandado) => {
      const date = new Date(mandado.date)
      const formattedDate = date.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
      const formattedTime = date.toLocaleTimeString("es-MX", {
        hour: "2-digit",
        minute: "2-digit",
      })

      return `
            <div class="mandado-card" onclick="viewMandadoDetail(${mandado.id})">
                <div class="mandado-header">
                    <div class="mandado-info">
                        <h4>${mandado.sucursal}</h4>
                        <div class="mandado-date">${formattedDate} - ${formattedTime}</div>
                    </div>
                    <div class="mandado-total">$${mandado.total.toFixed(2)}</div>
                </div>
                <div class="mandado-summary">
                    <span>📦 ${mandado.items.length} producto${mandado.items.length !== 1 ? "s" : ""}</span>
                </div>
            </div>
        `
    })
    .join("")
}

function filterMandados(sucursal) {
  const cards = document.querySelectorAll(".mandado-card")

  cards.forEach((card) => {
    if (!sucursal) {
      card.style.display = "block"
    } else {
      const cardSucursal = card.querySelector(".mandado-info h4").textContent
      card.style.display = cardSucursal === sucursal ? "block" : "none"
    }
  })
}

async function viewMandadoDetail(mandadoId) {
  const mandado = await app.db.getMandado(mandadoId)

  const date = new Date(mandado.date)
  const formattedDate = date.toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
  const formattedTime = date.toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
  })

  const detailHTML = `
        <div class="mandado-detail-header">
            <h4>${mandado.sucursal}</h4>
            <div class="detail-meta">
                <span>📅 ${formattedDate}</span>
                <span>🕐 ${formattedTime}</span>
                <span>📦 ${mandado.items.length} productos</span>
            </div>
        </div>
        
        <div class="detail-items">
            ${mandado.items
              .map(
                (item) => `
                <div class="detail-item">
                    <img src="${item.image || "https://placehold.co/60x60?text=Sin+Imagen"}" 
                         alt="${item.description}" 
                         class="detail-item-image">
                    <div class="detail-item-info">
                        <div class="detail-item-title">${item.description}</div>
                        <div class="detail-item-meta">
                            ${item.quantity} ${item.unit} × $${item.price.toFixed(2)}
                        </div>
                    </div>
                    <div class="detail-item-price">$${item.total.toFixed(2)}</div>
                </div>
            `,
              )
              .join("")}
        </div>
        
        <div class="detail-total">
            <span>Total:</span>
            <span>$${mandado.total.toFixed(2)}</span>
        </div>
    `

  document.getElementById("mandadoDetail").innerHTML = detailHTML
  openMandadoDetailModal()
}

// Modal Management
function openScanModal() {
  document.getElementById("scanModal").classList.add("active")
  startBarcodeScanner()
}

function closeScanModal() {
  document.getElementById("scanModal").classList.remove("active")
  stopBarcodeScanner()
}

function openProductModalForNewProduct(code = "") {
  app.currentProduct = null
  document.getElementById("productModalTitle").textContent = "Nuevo Producto"
  document.getElementById("productForm").reset()
  document.getElementById("productId").value = ""
  if (code) {
    document.getElementById("productCode").value = code
  }
  resetImagePreview()
  document.getElementById("productModal").classList.add("active")
}

function openProductModalForEdit(product) {
  app.currentProduct = product
  document.getElementById("productModalTitle").textContent = "Editar Producto"
  document.getElementById("productId").value = product.id
  document.getElementById("productCode").value = product.code
  document.getElementById("productDescription").value = product.description
  document.getElementById("productPrice").value = product.price
  document.getElementById("productUnit").value = product.unit
  document.getElementById("productSucursal").value = product.sucursal

  if (product.image) {
    const preview = document.getElementById("imagePreview")
    preview.innerHTML = `<img src="${product.image}" alt="Preview">`
    preview.classList.add("has-image")
  } else {
    resetImagePreview()
  }

  document.getElementById("productModal").classList.add("active")
}

function closeProductModal() {
  document.getElementById("productModal").classList.remove("active")
  app.currentProduct = null
}

function openAddToCartModal(product) {
  document.getElementById("cartProductId").value = product.id
  document.getElementById("cartQuantity").value = product.unit === "pieza" ? 1 : 0.5

  const unitLabel =
    product.unit === "kg" ? "kg" : product.unit === "g" ? "gramos" : product.unit === "litro" ? "litros" : "pieza(s)"
  document.getElementById("cartUnit").textContent = unitLabel

  const infoHTML = `
        <h4>${product.description}</h4>
        <p>Precio: $${product.price.toFixed(2)} / ${product.unit}</p>
        <p>Sucursal: ${product.sucursal}</p>
    `
  document.getElementById("cartProductInfo").innerHTML = infoHTML

  updateItemTotal()
  document.getElementById("addToCartModal").classList.add("active")
}

function closeAddToCartModal() {
  document.getElementById("addToCartModal").classList.remove("active")
}

function openFinishModal() {
  document.getElementById("summaryItems").textContent = app.currentCart.length
  document.getElementById("summaryTotal").textContent =
    `$${app.currentCart.reduce((sum, item) => sum + item.total, 0).toFixed(2)}`
  document.getElementById("finishModal").classList.add("active")
}

function closeFinishModal() {
  document.getElementById("finishModal").classList.remove("active")
  document.getElementById("finishMandadoForm").reset()
}

function openMandadoDetailModal() {
  document.getElementById("mandadoDetailModal").classList.add("active")
}

function closeMandadoDetailModal() {
  document.getElementById("mandadoDetailModal").classList.remove("active")
}

// Quantity Controls
function incrementQty() {
  const input = document.getElementById("cartQuantity")
  const step = Number.parseFloat(input.step) || 1
  input.value = (Number.parseFloat(input.value) + step).toFixed(2)
  updateItemTotal()
}

function decrementQty() {
  const input = document.getElementById("cartQuantity")
  const step = Number.parseFloat(input.step) || 1
  const newValue = Number.parseFloat(input.value) - step
  if (newValue > 0) {
    input.value = newValue.toFixed(2)
    updateItemTotal()
  }
}

async function updateItemTotal() {
  const productId = Number.parseInt(document.getElementById("cartProductId").value)
  const quantity = Number.parseFloat(document.getElementById("cartQuantity").value)
  const product = await app.db.getProduct(productId)

  let total
  if (product.unit === "kg") {
    total = quantity * product.price
  } else if (product.unit === "g") {
    total = (quantity / 1000) * product.price
  } else {
    total = quantity * product.price
  }

  document.getElementById("itemTotal").textContent = `$${total.toFixed(2)}`
}

// Image Handling
function capturePhoto() {
  document.getElementById("cameraInput").click()
}

function selectPhoto() {
  document.getElementById("photoInput").click()
}

document.getElementById("photoInput").addEventListener("change", handleImageSelect)
document.getElementById("cameraInput").addEventListener("change", handleImageSelect)

function handleImageSelect(e) {
  const file = e.target.files[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (event) => {
    const imageData = event.target.result
    if (app.currentProduct) {
      app.currentProduct.image = imageData
    } else {
      if (!app.currentProduct) app.currentProduct = {}
      app.currentProduct.image = imageData
    }

    const preview = document.getElementById("imagePreview")
    preview.innerHTML = `<img src="${imageData}" alt="Preview">`
    preview.classList.add("has-image")
  }
  reader.readAsDataURL(file)
}

function resetImagePreview() {
  const preview = document.getElementById("imagePreview")
  preview.innerHTML = `
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            <circle cx="8.5" cy="8.5" r="1.5"></circle>
            <polyline points="21 15 16 10 5 21"></polyline>
        </svg>
        <p>Sin imagen</p>
    `
  preview.classList.remove("has-image")
}

// Toast Notifications
function showToast(message, type = "success") {
  const toast = document.createElement("div")
  toast.className = `toast ${type}`

  const icons = {
    success:
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    error:
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
    warning:
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
  }

  toast.innerHTML = `
        <div class="toast-icon">${icons[type]}</div>
        <div class="toast-message">${message}</div>
    `

  document.getElementById("toastContainer").appendChild(toast)

  setTimeout(() => {
    toast.remove()
  }, 3000)
}

// Barcode Scanner (uses quagga2)
async function startBarcodeScanner() {
  try {
    const video = document.getElementById("scannerVideo")
    app.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    })
    video.srcObject = app.stream
    video.play()

    // Initialize barcode detection
    if ("BarcodeDetector" in window) {
      detectBarcode()
    } else {
      showToast("Escáner no disponible. Usa agregar manual.", "warning")
    }
  } catch (error) {
    console.error("Error accessing camera:", error)
    showToast("No se pudo acceder a la cámara", "error")
    closeScanModal()
  }
}

function stopBarcodeScanner() {
  if (app.stream) {
    app.stream.getTracks().forEach((track) => track.stop())
    app.stream = null
  }
}

async function detectBarcode() {
  if (!app.stream) return

  try {
    const video = document.getElementById("scannerVideo")

    const detect = async () => {
      if (!app.stream) return

      try {
        const barcodes = await window
          .BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "code_128", "code_39"] })
          .detect(video)
        if (barcodes.length > 0) {
          const code = barcodes[0].rawValue
          await handleBarcodeDetected(code)
          return
        }
      } catch (e) {
        // Continue scanning
      }

      requestAnimationFrame(detect)
    }

    detect()
  } catch (error) {
    console.error("Barcode detection error:", error)
  }
}

async function handleBarcodeDetected(code) {
  closeScanModal()

  // Check if product exists
  const existingProduct = await app.db.getProductByCode(code)

  if (existingProduct) {
    openAddToCartModal(existingProduct)
    showToast("Producto encontrado", "success")
  } else {
    showToast("Producto no encontrado. Regístralo.", "warning")
    openProductModalForNewProduct(code)
  }
}
