const { createApp, computed, onMounted, reactive, ref } = Vue;

createApp({
  setup() {
    const DEFAULT_API_BASE = "http://127.0.0.1:8000/api";
    const apiBaseInput = ref(localStorage.getItem("product_api_base") || DEFAULT_API_BASE);
    const apiBase = ref(apiBaseInput.value);

    const products = ref([]);
    const categories = ref([]);
    const activeView = ref("products");
    const loading = ref(false);
    const saving = ref(false);
    const deletingId = ref(null);
    const message = ref("");
    const error = ref("");

    const filters = reactive({
      search: "",
      categoryId: "all",
    });

    const form = reactive({
      id: null,
      category_id: "",
      name: "",
      price: "",
      stock: "",
      is_active: true,
      imageFile: null,
      imagePreview: "",
    });

    const categoryForm = reactive({
      id: null,
      name: "",
      description: "",
      is_active: true,
    });

    const editingCategoryId = ref(null);

    const stats = computed(() => {
      const list = products.value;
      return {
        totalProducts: list.length,
        activeProducts: list.filter((item) => item.is_active).length,
        categories: categories.value.length,
        totalStock: list.reduce((sum, item) => sum + Number(item.stock || 0), 0),
      };
    });

    const filteredProducts = computed(() => {
      const query = filters.search.trim().toLowerCase();

      return products.value.filter((product) => {
        const categoryName = product.category?.name || "";
        const matchesQuery =
          !query ||
          product.name.toLowerCase().includes(query) ||
          categoryName.toLowerCase().includes(query);
        const matchesCategory =
          filters.categoryId === "all" ||
          String(product.category_id) === String(filters.categoryId);

        return matchesQuery && matchesCategory;
      });
    });

    const lowStockProducts = computed(() =>
      [...products.value]
        .filter((item) => Number(item.stock || 0) <= 5)
        .slice(0, 4)
    );

    const recentProducts = computed(() =>
      [...products.value].slice().sort((a, b) => b.id - a.id).slice(0, 5)
    );

    const sortedProducts = computed(() =>
      [...products.value].slice().sort((a, b) => Number(b.id) - Number(a.id))
    );

    const categorySummaries = computed(() =>
      categories.value.map((category) => {
        const categoryProducts = products.value.filter(
          (product) => String(product.category_id) === String(category.id)
        );

        return {
          ...category,
          productCount: categoryProducts.length,
          stockCount: categoryProducts.reduce(
            (sum, item) => sum + Number(item.stock || 0),
            0
          ),
        };
      })
    );

    const sortedCategories = computed(() =>
      [...categories.value].slice().sort((a, b) => Number(b.id) - Number(a.id))
    );

    const productPanelTitle = computed(() =>
      form.id ? "Edit product" : "Create product"
    );

    const productSubmitText = computed(() =>
      form.id ? "Update product" : "Create product"
    );

    const categoryPanelTitle = computed(() =>
      editingCategoryId.value ? "Edit category" : "Create category"
    );

    const categorySubmitText = computed(() =>
      editingCategoryId.value ? "Update category" : "Create category"
    );

    function setNotice(kind, text) {
      message.value = kind === "success" ? text : "";
      error.value = kind === "error" ? text : "";
    }

    function clearNotice() {
      message.value = "";
      error.value = "";
    }

    function formatCurrency(value) {
      const number = Number(value || 0);
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
      }).format(number);
    }

    function resetForm() {
      form.id = null;
      form.category_id = categories.value[0] ? String(categories.value[0].id) : "";
      form.name = "";
      form.price = "";
      form.stock = "";
      form.is_active = true;
      form.imageFile = null;
      form.imagePreview = "";
    }

    function resetCategoryForm() {
      editingCategoryId.value = null;
      categoryForm.name = "";
      categoryForm.description = "";
      categoryForm.is_active = true;
    }

    function startNewProduct() {
      activeView.value = "products";
      resetForm();
      clearNotice();
    }

    function startNewCategory() {
      activeView.value = "categories";
      resetCategoryForm();
      clearNotice();
    }

    function setView(view) {
      activeView.value = view;
      clearNotice();
    }

    function clearImage() {
      form.imageFile = null;
      form.imagePreview = form.id ? products.value.find((item) => item.id === form.id)?.image_url || "" : "";
    }

    function handleImage(event) {
      const file = event.target.files?.[0] || null;
      form.imageFile = file;

      if (!file) {
        clearImage();
        return;
      }

      if (form.imagePreview && form.imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(form.imagePreview);
      }

      form.imagePreview = URL.createObjectURL(file);
    }

    async function requestJson(url, options = {}) {
      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          ...(options.headers || {}),
        },
        ...options,
      });

      let data = {};
      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        const apiMessage = data.message || `Request failed with status ${response.status}`;
        const validationErrors = data.errors
          ? Object.values(data.errors).flat().join(" ")
          : "";
        throw new Error(validationErrors ? `${apiMessage} ${validationErrors}` : apiMessage);
      }

      return data;
    }

    async function loadCategories() {
      const data = await requestJson(`${apiBase.value}/categories`);
      categories.value = Array.isArray(data.data) ? data.data : [];
      if (!form.category_id && categories.value[0]) {
        form.category_id = String(categories.value[0].id);
      }
    }

    async function loadProducts() {
      const data = await requestJson(`${apiBase.value}/products`);
      products.value = Array.isArray(data.data) ? data.data : [];
    }

    async function reloadAll() {
      loading.value = true;
      clearNotice();

      try {
        await Promise.all([loadCategories(), loadProducts()]);
      } catch (err) {
        setNotice("error", err.message || "Failed to load data.");
      } finally {
        loading.value = false;
      }
    }

    function applyApiBase() {
      const value = apiBaseInput.value.trim().replace(/\/$/, "");
      if (!value) {
        setNotice("error", "API base URL cannot be empty.");
        return;
      }

      apiBase.value = value;
      localStorage.setItem("product_api_base", value);
      reloadAll();
    }

    function editProduct(product) {
      clearNotice();
      form.id = product.id;
      form.category_id = String(product.category_id);
      form.name = product.name;
      form.price = product.price;
      form.stock = product.stock;
      form.is_active = !!product.is_active;
      form.imageFile = null;
      form.imagePreview = product.image_url || "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function editCategory(category) {
      clearNotice();
      editingCategoryId.value = category.id;
      categoryForm.name = category.name || "";
      categoryForm.description = category.description || "";
      categoryForm.is_active = Boolean(category.is_active);
      activeView.value = "categories";
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function buildFormData() {
      const payload = new FormData();
      payload.append("category_id", String(form.category_id));
      payload.append("name", form.name);
      payload.append("price", String(form.price));
      payload.append("stock", String(form.stock));
      payload.append("is_active", form.is_active ? "1" : "0");

      if (form.imageFile) {
        payload.append("image", form.imageFile);
      }

      return payload;
    }

    async function submitProduct() {
      saving.value = true;
      clearNotice();

      try {
        const formData = buildFormData();
        const endpoint = form.id
          ? `${apiBase.value}/products/${form.id}`
          : `${apiBase.value}/products`;

        if (form.id) {
          formData.append("_method", "PUT");
        }

        await requestJson(endpoint, {
          method: "POST",
          body: formData,
        });

        setNotice("success", form.id ? "Product updated successfully." : "Product created successfully.");
        resetForm();
        await loadProducts();
      } catch (err) {
        setNotice("error", err.message || "Could not save the product.");
      } finally {
        saving.value = false;
      }
    }

    async function submitCategory() {
      saving.value = true;
      clearNotice();

      const payload = {
        name: categoryForm.name,
        description: categoryForm.description,
        is_active: categoryForm.is_active,
      };

      try {
        const endpoint = editingCategoryId.value
          ? `${apiBase.value}/categories/${editingCategoryId.value}`
          : `${apiBase.value}/categories`;

        const method = editingCategoryId.value ? "PUT" : "POST";

        await requestJson(endpoint, {
          method,
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });

        setNotice(
          "success",
          editingCategoryId.value ? "Category updated successfully." : "Category created successfully."
        );
        resetCategoryForm();
        await loadCategories();
      } catch (err) {
        setNotice("error", err.message || "Could not save the category.");
      } finally {
        saving.value = false;
      }
    }

    async function deleteProduct(product) {
      const confirmed = window.confirm(`Delete ${product.name}? This cannot be undone.`);
      if (!confirmed) return;

      deletingId.value = product.id;
      clearNotice();

      try {
        await requestJson(`${apiBase.value}/products/${product.id}`, {
          method: "DELETE",
        });
        setNotice("success", "Product deleted successfully.");
        await loadProducts();
      } catch (err) {
        setNotice("error", err.message || "Could not delete the product.");
      } finally {
        deletingId.value = null;
      }
    }

    async function deleteCategory(category) {
      const confirmed = window.confirm(`Delete ${category.name}? This cannot be undone.`);
      if (!confirmed) return;

      deletingId.value = category.id;
      clearNotice();

      try {
        await requestJson(`${apiBase.value}/categories/${category.id}`, {
          method: "DELETE",
        });
        setNotice("success", "Category deleted successfully.");

        if (editingCategoryId.value === category.id) {
          resetCategoryForm();
        }

        await Promise.all([loadCategories(), loadProducts()]);
      } catch (err) {
        setNotice("error", err.message || "Could not delete the category.");
      } finally {
        deletingId.value = null;
      }
    }

    onMounted(() => {
      resetForm();
      reloadAll();
    });

    return {
      apiBaseInput,
      apiBase,
      products,
      categories,
      activeView,
      loading,
      saving,
      deletingId,
      message,
      error,
      filters,
      form,
      categoryForm,
      editingCategoryId,
      stats,
      filteredProducts,
      sortedProducts,
      sortedCategories,
      lowStockProducts,
      recentProducts,
      categorySummaries,
      productPanelTitle,
      productSubmitText,
      categoryPanelTitle,
      categorySubmitText,
      formatCurrency,
      reloadAll,
      applyApiBase,
      startNewProduct,
      startNewCategory,
      setView,
      resetForm,
      resetCategoryForm,
      handleImage,
      clearImage,
      editProduct,
      editCategory,
      submitProduct,
      submitCategory,
      deleteProduct,
      deleteCategory,
    };
  },
}).mount("#app");
