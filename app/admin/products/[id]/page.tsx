"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminReAuthModal from "@/app/_Components/AdminReAuthModal";

interface Category {
  id: string;
  name: string;
}

interface ProductImage {
  id: string;
  imageUrl: string;
  cloudinaryPublicId: string | null;
  isPrimary: boolean;
  displayOrder: number;
}

interface IngredientOption {
  id: string;
  name: string;
  unit: string;
  stockQuantity: number;
}

interface ProductIngredient {
  id: string;
  ingredientId: string;
  ingredientName: string;
  ingredientStock: number;
  quantity: number;
  unit: string;
  isRequired: boolean;
}

interface ProductDetail {
  id: string;
  categoryId: string;
  category: Category;
  name: string;
  slug: string;
  description: string | null;
  shortDescription: string | null;
  basePrice: number;
  discountType: string;
  discountValue: number;
  discountedPrice: number;
  imageUrl: string | null;
  prepTime: number;
  servingsDefault: number;
  isFeatured: boolean;
  isActive: boolean;
  recipeVideoUrl: string | null;
  images: ProductImage[];
  ingredients: ProductIngredient[];
}

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allIngredients, setAllIngredients] = useState<IngredientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"details" | "gallery" | "ingredients">("details");

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    categoryId: "",
    basePrice: 0,
    discountType: "NONE",
    discountValue: 0,
    prepTime: 35,
    servingsDefault: 2,
    isFeatured: false,
    isActive: true,
    recipeVideoUrl: "",
    description: "",
    shortDescription: "",
  });

  // Image Upload State
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);

  // Attach Ingredient State
  const [selectedIngredientId, setSelectedIngredientId] = useState("");
  const [ingredientQuantity, setIngredientQuantity] = useState("100");
  const [ingredientUnit, setIngredientUnit] = useState("g");
  const [ingredientIsRequired, setIngredientIsRequired] = useState(true);
  const [attachingIngredient, setAttachingIngredient] = useState(false);

  // Destructive Re-auth State
  const [isReAuthOpen, setIsReAuthOpen] = useState(false);
  const [reAuthLoading, setReAuthLoading] = useState(false);
  const [reAuthError, setReAuthError] = useState<string | null>(null);

  const handleConfirmDeleteProduct = async (password: string) => {
    setReAuthLoading(true);
    setReAuthError(null);
    try {
      const res = await fetch(`/api/v1/admin/products/${id}`, {
        method: "DELETE",
        headers: {
          "x-admin-password": password,
        },
      });

      const json = await res.json();
      if (json.success) {
        setIsReAuthOpen(false);
        router.push("/admin/products");
      } else {
        setReAuthError(json.message || "Re-authentication failed.");
      }
    } catch (err: any) {
      setReAuthError(err.message || "Failed to execute product deactivation.");
    } finally {
      setReAuthLoading(false);
    }
  };

  const fetchProduct = async () => {
    try {
      const res = await fetch(`/api/v1/admin/products/${id}`);
      const json = await res.json();
      if (json.success && json.data) {
        setProduct(json.data);
        setFormData({
          name: json.data.name || "",
          categoryId: json.data.categoryId || "",
          basePrice: json.data.basePrice || 0,
          discountType: json.data.discountType || "NONE",
          discountValue: json.data.discountValue || 0,
          prepTime: json.data.prepTime || 35,
          servingsDefault: json.data.servingsDefault || 2,
          isFeatured: json.data.isFeatured || false,
          isActive: json.data.isActive || true,
          recipeVideoUrl: json.data.recipeVideoUrl || "",
          description: json.data.description || "",
          shortDescription: json.data.shortDescription || "",
        });
      } else {
        setError(json.message || "Failed to load product details.");
      }
    } catch (err: any) {
      setError(err.message || "Network error.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategoriesAndIngredients = async () => {
    try {
      const [catRes, ingRes] = await Promise.all([
        fetch("/api/v1/categories"),
        fetch("/api/v1/admin/ingredients?limit=100"),
      ]);
      const catJson = await catRes.json();
      const ingJson = await ingRes.json();

      if (catJson.success) setCategories(catJson.data);
      if (ingJson.success) setAllIngredients(ingJson.data);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchProduct();
    fetchCategoriesAndIngredients();
  }, [id]);

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.success) {
        alert("Product details updated successfully!");
        fetchProduct();
      } else {
        alert(json.message || "Failed to update product.");
      }
    } catch (err: any) {
      alert("Error saving changes.");
    } finally {
      setSaving(false);
    }
  };

  // Image Gallery Handlers
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (file.size > 5 * 1024 * 1024) {
      setImageUploadError("File size exceeds 5MB limit.");
      return;
    }

    setUploadingImage(true);
    setImageUploadError(null);

    const bodyData = new FormData();
    bodyData.append("file", file);
    if (!product?.images || product.images.length === 0) {
      bodyData.append("isPrimary", "true");
    }

    try {
      const res = await fetch(`/api/v1/admin/products/${id}/images`, {
        method: "POST",
        body: bodyData,
      });

      const json = await res.json();
      if (json.success) {
        fetchProduct();
      } else {
        setImageUploadError(json.message || "Upload failed.");
      }
    } catch (err: any) {
      setImageUploadError("Failed to upload image to Cloudinary.");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleSetPrimaryImage = async (imageId: string) => {
    try {
      const res = await fetch(`/api/v1/admin/products/${id}/images/${imageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPrimary: true }),
      });
      const json = await res.json();
      if (json.success) {
        fetchProduct();
      }
    } catch (err) {
      alert("Failed to set primary image.");
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!confirm("Are you sure you want to delete this image? It will be destroyed in Cloudinary.")) return;
    try {
      const res = await fetch(`/api/v1/admin/products/${id}/images/${imageId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        fetchProduct();
      } else {
        alert(json.message || "Failed to delete image.");
      }
    } catch (err) {
      alert("Error deleting image.");
    }
  };

  // Ingredient Attachment Handlers
  const handleAttachIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIngredientId) return;

    setAttachingIngredient(true);
    try {
      const res = await fetch(`/api/v1/admin/products/${id}/ingredients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredientId: selectedIngredientId,
          quantity: parseFloat(ingredientQuantity),
          unit: ingredientUnit,
          isRequired: ingredientIsRequired,
        }),
      });
      const json = await res.json();
      if (json.success) {
        fetchProduct();
        setSelectedIngredientId("");
      } else {
        alert(json.message || "Failed to attach ingredient.");
      }
    } catch (err) {
      alert("Error attaching ingredient.");
    } finally {
      setAttachingIngredient(false);
    }
  };

  const handleToggleIngredientRequired = async (productIngredientId: string, currentIsRequired: boolean) => {
    try {
      const res = await fetch(`/api/v1/admin/products/${id}/ingredients/${productIngredientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRequired: !currentIsRequired }),
      });
      const json = await res.json();
      if (json.success) {
        fetchProduct();
      } else {
        alert(json.message || "Failed to update requirement setting.");
      }
    } catch (e) {
      alert("Error updating ingredient requirement.");
    }
  };

  const handleRemoveIngredient = async (productIngredientId: string) => {
    if (!confirm("Remove this ingredient from product?")) return;
    try {
      const res = await fetch(`/api/v1/admin/products/${id}/ingredients/${productIngredientId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (json.success) {
        fetchProduct();
      }
    } catch (e) {
      alert("Failed to remove ingredient.");
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500 font-medium">Loading product configuration...</div>;
  }

  if (error || !product) {
    return (
      <div className="bg-red-50 p-6 rounded-xl border border-red-200 text-red-700">
        <h3 className="font-bold">Error</h3>
        <p className="text-sm mt-1">{error || "Product not found."}</p>
        <Link href="/admin/products" className="inline-block mt-4 text-xs font-bold underline">
          ← Back to Products List
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-200 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <Link href="/admin/products" className="text-xs font-semibold text-[#E52829] hover:underline">
              ← Products List
            </Link>
            <span className="text-gray-400">/</span>
            <span className="text-xs font-mono text-gray-500">{product.slug}</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">{product.name}</h1>
        </div>

        <div className="mt-4 sm:mt-0 flex items-center space-x-3">
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              product.isActive ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600"
            }`}
          >
            {product.isActive ? "Active" : "Inactive"}
          </span>

          <button
            onClick={() => setIsReAuthOpen(true)}
            className="px-3 py-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
          >
            🗑️ Deactivate Product
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 space-x-8">
        <button
          onClick={() => setActiveTab("details")}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "details"
              ? "border-[#E52829] text-[#E52829]"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          📝 General Details
        </button>
        <button
          onClick={() => setActiveTab("gallery")}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "gallery"
              ? "border-[#E52829] text-[#E52829]"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          🖼️ Cloudinary Gallery ({product.images.length})
        </button>
        <button
          onClick={() => setActiveTab("ingredients")}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "ingredients"
              ? "border-[#E52829] text-[#E52829]"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          🥗 Ingredients & Stock ({product.ingredients.length})
        </button>
      </div>

      {/* TAB 1: GENERAL DETAILS */}
      {activeTab === "details" && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs max-w-3xl">
          <form onSubmit={handleUpdateProduct} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase">Product Name</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase">Category</label>
              <select
                value={formData.categoryId}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Base Price (EGP)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formData.basePrice}
                  onChange={(e) => setFormData({ ...formData, basePrice: parseFloat(e.target.value) || 0 })}
                  className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Discount Type</label>
                <select
                  value={formData.discountType}
                  onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900"
                >
                  <option value="NONE">None</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount (EGP)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Discount Value</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.discountValue}
                  onChange={(e) => setFormData({ ...formData, discountValue: parseFloat(e.target.value) || 0 })}
                  className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Prep Time (Mins)</label>
                <input
                  type="number"
                  value={formData.prepTime}
                  onChange={(e) => setFormData({ ...formData, prepTime: parseInt(e.target.value) || 35 })}
                  className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Servings</label>
                <input
                  type="number"
                  value={formData.servingsDefault}
                  onChange={(e) => setFormData({ ...formData, servingsDefault: parseInt(e.target.value) || 2 })}
                  className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase">Recipe Video URL</label>
              <input
                type="url"
                value={formData.recipeVideoUrl}
                onChange={(e) => setFormData({ ...formData, recipeVideoUrl: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900"
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase">Description</label>
              <textarea
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="mt-1 w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900"
              ></textarea>
            </div>

            <div className="flex items-center space-x-6 pt-2">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="rounded text-[#E52829] focus:ring-[#E52829] w-4 h-4"
                />
                <span className="text-sm font-semibold text-gray-900">Is Active</span>
              </label>

              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isFeatured}
                  onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                  className="rounded text-[#E52829] focus:ring-[#E52829] w-4 h-4"
                />
                <span className="text-sm font-semibold text-gray-900">Is Featured</span>
              </label>
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-[#E52829] text-white font-semibold text-sm rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {saving ? "Saving Changes..." : "Save Product Details"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: CLOUDINARY IMAGE GALLERY */}
      {activeTab === "gallery" && (
        <div className="space-y-6 max-w-4xl">
          {/* Upload Box */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-xs">
            <h3 className="text-base font-bold text-gray-900 mb-1">Upload New Cloudinary Image</h3>
            <p className="text-xs text-gray-500 mb-4">
              Images are uploaded directly to Cloudinary CDN via authenticated backend. Allowed formats: JPEG, PNG, WebP (max 5MB).
            </p>

            {imageUploadError && (
              <div className="mb-4 bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-xs">
                {imageUploadError}
              </div>
            )}

            <div className="flex items-center space-x-4">
              <label className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 cursor-pointer shadow-xs transition-colors">
                <span>📁 Select Image File</span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                  className="hidden"
                />
              </label>
              {uploadingImage && (
                <span className="text-sm text-[#E52829] font-medium animate-pulse">
                  Uploading to Cloudinary CDN...
                </span>
              )}
            </div>
          </div>

          {/* Gallery Grid */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-xs">
            <h3 className="text-base font-bold text-gray-900 mb-4">Product Images ({product.images.length})</h3>

            {product.images.length === 0 ? (
              <div className="text-center py-8 text-gray-400 text-sm">
                No Cloudinary images uploaded yet. Upload your first product photo above!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {product.images.map((img) => (
                  <div
                    key={img.id}
                    className={`relative group bg-gray-50 rounded-xl overflow-hidden border ${
                      img.isPrimary ? "border-2 border-[#E52829] shadow-md" : "border-gray-200"
                    }`}
                  >
                    <div className="aspect-square relative overflow-hidden bg-gray-100">
                      <img src={img.imageUrl} alt="Product" className="w-full h-full object-cover" />
                      {img.isPrimary && (
                        <div className="absolute top-2 left-2 bg-[#E52829] text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded shadow-sm">
                          Primary Image
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-white border-t border-gray-100 flex items-center justify-between text-xs">
                      {!img.isPrimary ? (
                        <button
                          onClick={() => handleSetPrimaryImage(img.id)}
                          className="text-[#E52829] font-semibold hover:underline"
                        >
                          Make Primary
                        </button>
                      ) : (
                        <span className="text-gray-400 font-medium">Default Cover</span>
                      )}

                      <button
                        onClick={() => handleDeleteImage(img.id)}
                        className="text-red-600 font-semibold hover:text-red-800 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: INGREDIENTS PAIRING */}
      {activeTab === "ingredients" && (
        <div className="space-y-6 max-w-4xl">
          {/* Attach Form */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-xs">
            <h3 className="text-base font-bold text-gray-900 mb-3">Attach Ingredient to Meal Kit</h3>
            <form onSubmit={handleAttachIngredient} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-gray-700 uppercase">Select Ingredient</label>
                <select
                  required
                  value={selectedIngredientId}
                  onChange={(e) => setSelectedIngredientId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white"
                >
                  <option value="">-- Choose Stock Ingredient --</option>
                  {allIngredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.stockQuantity} {i.unit} in stock)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Qty / Recipe</label>
                <div className="flex mt-1">
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={ingredientQuantity}
                    onChange={(e) => setIngredientQuantity(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-l-lg text-sm text-gray-900"
                  />
                  <input
                    type="text"
                    value={ingredientUnit}
                    onChange={(e) => setIngredientUnit(e.target.value)}
                    className="w-14 px-2 py-2 border border-l-0 border-gray-300 rounded-r-lg text-sm text-gray-600 bg-gray-50 text-center font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center pb-2">
                <label className="flex items-center space-x-2 cursor-pointer text-xs font-bold text-gray-700 uppercase">
                  <input
                    type="checkbox"
                    checked={ingredientIsRequired}
                    onChange={(e) => setIngredientIsRequired(e.target.checked)}
                    className="rounded text-[#E52829] focus:ring-[#E52829] w-4 h-4"
                  />
                  <span>Mandatory</span>
                </label>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={attachingIngredient || !selectedIngredientId}
                  className="w-full py-2 bg-[#E52829] text-white font-semibold text-sm rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  {attachingIngredient ? "Attaching..." : "+ Add to Recipe"}
                </button>
              </div>
            </form>
          </div>

          {/* List of Attached Ingredients */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-base font-bold text-gray-900">Current Recipe Ingredients</h3>
            </div>
            {product.ingredients.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-sm">
                No ingredients attached to this product yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm text-gray-600">
                <thead className="bg-gray-50 text-xs font-semibold text-gray-700 uppercase">
                  <tr>
                    <th className="px-6 py-3">Ingredient</th>
                    <th className="px-6 py-3">Recipe Quantity</th>
                    <th className="px-6 py-3">Current Stock</th>
                    <th className="px-6 py-3">Requirement</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {product.ingredients.map((pi) => (
                    <tr key={pi.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 font-semibold text-gray-900">{pi.ingredientName}</td>
                      <td className="px-6 py-4 font-mono font-medium">
                        {pi.quantity} {pi.unit}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`text-xs font-bold ${
                            pi.ingredientStock < pi.quantity ? "text-red-600" : "text-emerald-600"
                          }`}
                        >
                          {pi.ingredientStock} {pi.unit}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={() => handleToggleIngredientRequired(pi.id, pi.isRequired)}
                          className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-all hover:scale-105 shadow-xs ${
                            pi.isRequired
                              ? "bg-amber-100 text-amber-900 hover:bg-amber-200 border border-amber-300"
                              : "bg-emerald-100 text-emerald-900 hover:bg-emerald-200 border border-emerald-300"
                          }`}
                          title="Click to toggle Mandatory vs Removable state"
                        >
                          {pi.isRequired ? "🔒 Mandatory" : "✂️ Removable (Optional)"}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleRemoveIngredient(pi.id)}
                          className="text-red-600 hover:text-red-800 font-semibold text-xs"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Admin Re-Authentication Modal for Destructive Actions */}
      <AdminReAuthModal
        isOpen={isReAuthOpen}
        title="Deactivate Product"
        actionDescription={`Are you sure you want to deactivate "${product.name}"? This will hide the product from the public menu kit store. Confirm your admin password to execute.`}
        onConfirm={handleConfirmDeleteProduct}
        onClose={() => setIsReAuthOpen(false)}
        loading={reAuthLoading}
        error={reAuthError}
      />
    </div>
  );
}
