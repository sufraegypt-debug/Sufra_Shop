"use client";

import React, { useEffect, useState, useCallback } from "react";

interface Ingredient {
  id: string;
  name: string;
  description: string | null;
  unit: string;
  stockQuantity: number;
  shelfLifeDays: number;
  imageUrl: string | null;
  isActive: boolean;
  productsCount: number;
  createdAt: string;
}

export default function AdminIngredientsPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalPages: 1, totalCount: 0 });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Image Upload State
  const [uploadingImage, setUploadingImage] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    unit: "g",
    stockQuantity: "1000",
    shelfLifeDays: "3",
    isActive: true,
  });

  const fetchIngredients = useCallback(async (page: number = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "10",
      });
      if (search) params.set("search", search);

      const res = await fetch(`/api/v1/admin/ingredients?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setIngredients(json.data);
        setPagination(json.pagination);
      } else {
        setError(json.message || "Failed to fetch ingredients.");
      }
    } catch (err: any) {
      setError(err.message || "Error loading ingredients.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchIngredients(1);
  }, [fetchIngredients]);

  const handleOpenCreateModal = () => {
    setEditingIngredient(null);
    setFormData({
      name: "",
      description: "",
      unit: "g",
      stockQuantity: "1000",
      shelfLifeDays: "3",
      isActive: true,
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (ing: Ingredient) => {
    setEditingIngredient(ing);
    setFormData({
      name: ing.name,
      description: ing.description || "",
      unit: ing.unit || "g",
      stockQuantity: ing.stockQuantity.toString(),
      shelfLifeDays: ing.shelfLifeDays.toString(),
      isActive: ing.isActive,
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSubmitIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);

    try {
      const payload = {
        name: formData.name,
        description: formData.description || undefined,
        unit: formData.unit,
        stockQuantity: parseFloat(formData.stockQuantity || "0"),
        shelfLifeDays: parseInt(formData.shelfLifeDays || "3", 10),
        isActive: formData.isActive,
      };

      const url = editingIngredient
        ? `/api/v1/admin/ingredients/${editingIngredient.id}`
        : "/api/v1/admin/ingredients";
      const method = editingIngredient ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to save ingredient.");
      }

      setIsModalOpen(false);
      fetchIngredients(pagination.page);
    } catch (err: any) {
      setModalError(err.message || "Error saving ingredient.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleIngredientImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editingIngredient) return;

    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (file.size > 5 * 1024 * 1024) {
      setModalError("File size exceeds 5MB limit.");
      return;
    }

    setUploadingImage(true);
    setModalError(null);

    const bodyData = new FormData();
    bodyData.append("file", file);

    try {
      const res = await fetch(`/api/v1/admin/ingredients/${editingIngredient.id}/image`, {
        method: "POST",
        body: bodyData,
      });

      const json = await res.json();
      if (json.success && json.data) {
        setEditingIngredient(json.data);
        fetchIngredients(pagination.page);
      } else {
        setModalError(json.message || "Failed to upload image.");
      }
    } catch (err) {
      setModalError("Error uploading image to Cloudinary.");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleDeleteIngredientImage = async () => {
    if (!editingIngredient) return;
    if (!confirm("Are you sure you want to delete this ingredient image from Cloudinary?")) return;

    setUploadingImage(true);
    setModalError(null);
    try {
      const res = await fetch(`/api/v1/admin/ingredients/${editingIngredient.id}/image`, {
        method: "DELETE",
      });

      const json = await res.json();
      if (json.success && json.data) {
        setEditingIngredient(json.data);
        fetchIngredients(pagination.page);
      } else {
        setModalError(json.message || "Failed to delete image.");
      }
    } catch (err) {
      setModalError("Error deleting image.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleToggleActive = async (ing: Ingredient) => {
    try {
      const res = await fetch(`/api/v1/admin/ingredients/${ing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !ing.isActive }),
      });
      const json = await res.json();
      if (json.success) {
        setIngredients((prev) =>
          prev.map((item) => (item.id === ing.id ? { ...item, isActive: !ing.isActive } : item))
        );
      }
    } catch (e) {
      alert("Failed to update status.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Ingredient Inventory</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage raw ingredient stock quantities, shelf lives, and photos</p>
        </div>
        <button
          onClick={handleOpenCreateModal}
          className="mt-4 sm:mt-0 inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-[#E52829] hover:bg-red-700 transition-colors"
        >
          + Add New Ingredient
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <input
          type="text"
          placeholder="Search ingredients..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#E52829] w-full sm:w-80"
        />
        <div className="text-xs text-gray-500 font-medium">Total Ingredients: {pagination.totalCount}</div>
      </div>

      {/* Ingredients Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-500">Loading ingredient inventory...</div>
        ) : error ? (
          <div className="p-8 text-center text-red-600">{error}</div>
        ) : ingredients.length === 0 ? (
          <div className="p-12 text-center text-gray-500">No ingredients found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600">
              <thead className="bg-gray-50 text-gray-700 text-xs font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Photo & Ingredient</th>
                  <th className="px-6 py-3.5">Stock Quantity</th>
                  <th className="px-6 py-3.5">Shelf Life</th>
                  <th className="px-6 py-3.5">Used In</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {ingredients.map((ing) => (
                  <tr key={ing.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden shrink-0">
                          {ing.imageUrl ? (
                            <img src={ing.imageUrl} alt={ing.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400 text-[10px] text-center">
                              No Pic
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900">{ing.name}</div>
                          {ing.description && (
                            <div className="text-xs text-gray-500 max-w-xs truncate">{ing.description}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-gray-900">
                      {ing.stockQuantity} <span className="text-gray-500 text-xs font-normal">{ing.unit}</span>
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-600">
                      ⏱️ {ing.shelfLifeDays} days
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-600">
                      {ing.productsCount} meal kit recipes
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleToggleActive(ing)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                          ing.isActive
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                        }`}
                      >
                        {ing.isActive ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleOpenEditModal(ing)}
                        className="text-xs font-semibold text-[#E52829] hover:underline"
                      >
                        Edit / Photo
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
            <span className="text-xs text-gray-500">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex space-x-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchIngredients(pagination.page - 1)}
                className="px-3 py-1.5 border border-gray-300 rounded text-xs font-medium text-gray-700 disabled:opacity-40 hover:bg-white"
              >
                Previous
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchIngredients(pagination.page + 1)}
                className="px-3 py-1.5 border border-gray-300 rounded text-xs font-medium text-gray-700 disabled:opacity-40 hover:bg-white"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 my-8 shadow-xl">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-lg font-bold text-gray-900">
                {editingIngredient ? "Edit Ingredient & Photo" : "Add New Ingredient"}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                ✕
              </button>
            </div>

            {modalError && (
              <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm border border-red-200">
                {modalError}
              </div>
            )}

            {/* Cloudinary Image Upload Section (When editing an existing ingredient) */}
            {editingIngredient && (
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 space-y-2">
                <label className="block text-xs font-bold text-gray-700 uppercase">Ingredient Photo (Cloudinary)</label>
                <div className="flex items-center space-x-3">
                  <div className="w-16 h-16 rounded-lg bg-gray-200 border border-gray-300 overflow-hidden shrink-0">
                    {editingIngredient.imageUrl ? (
                      <img src={editingIngredient.imageUrl} alt="Ingredient" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-[10px]">No Photo</div>
                    )}
                  </div>
                  <div className="flex flex-col space-y-1.5">
                    <label className="inline-flex items-center px-3 py-1.5 border border-gray-300 rounded-md text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 cursor-pointer shadow-xs transition-colors">
                      <span>{uploadingImage ? "Uploading..." : "📁 Upload Photo"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        onChange={handleIngredientImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                    {editingIngredient.imageUrl && (
                      <button
                        type="button"
                        onClick={handleDeleteIngredientImage}
                        disabled={uploadingImage}
                        className="text-[11px] font-semibold text-red-600 hover:underline text-left"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmitIngredient} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Ingredient Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                  placeholder="e.g. Fresh Tomatoes"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase">Stock Quantity *</label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    value={formData.stockQuantity}
                    onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase">Unit (g/ml/pcs/kg)</label>
                  <input
                    type="text"
                    required
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Shelf Life (Days)</label>
                <input
                  type="number"
                  value={formData.shelfLifeDays}
                  onChange={(e) => setFormData({ ...formData, shelfLifeDays: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Description</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                ></textarea>
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="ingActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="rounded text-[#E52829] focus:ring-[#E52829]"
                />
                <label htmlFor="ingActive" className="text-sm font-semibold text-gray-800 cursor-pointer">
                  Is Active In Stock
                </label>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-[#E52829] text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Ingredient"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
