"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Layers, Maximize2, Minimize2, Plus, Trash2 } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassModal } from "@/components/ui/GlassModal";
import { useDrawer } from "@/core/state/drawer-context";
import { useAuth } from "@/modules/auth/auth-context";
import { useToast } from "@/core/state/toast-context";
import { MaterialComboInput } from "@/modules/materials/MaterialComboInput";
import * as productsApi from "./api";
import * as bomApi from "@/modules/bom/api";
import * as materialsApi from "@/modules/materials/api";
import type { ProductOut } from "./types";
import type { BomGroupSummary, BomOut } from "@/modules/bom/types";
import type { MaterialOut } from "@/modules/materials/types";

interface BomDraftRow {
  key: number;
  item_id: number | null;
  item_quantity: string;
}

export function ProductsBomsPage() {
  const searchParams = useSearchParams();
  const initialSelectedProduct = searchParams.get("selected") || "";

  const { openDrawer, refreshTick, triggerRefresh } = useDrawer();
  const { user, hasPermission } = useAuth();
  const { pushToast } = useToast();

  const [products, setProducts] = useState<ProductOut[]>([]);
  const [materials, setMaterials] = useState<MaterialOut[]>([]);
  const [bomGroups, setBomGroups] = useState<BomGroupSummary[]>([]);
  const [showAllBoms, setShowAllBoms] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState<string>(initialSelectedProduct);
  const [selectedBomGroup, setSelectedBomGroup] = useState<{
    product_id: string;
    bom_name: string;
  } | null>(null);
  const [bomRows, setBomRows] = useState<BomOut[]>([]);
  const [productsExpanded, setProductsExpanded] = useState(false);

  // Create Product modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [newProdName, setNewProdName] = useState("");
  const [newProdDesc, setNewProdDesc] = useState("");
  const [savingProd, setSavingProd] = useState(false);

  // Create BOM modal (scalable multi-row + type/dropdown material selector)
  const [bomModalOpen, setBomModalOpen] = useState(false);
  const [bomModalProdId, setBomModalProdId] = useState("");
  const [bomModalName, setBomModalName] = useState("BOM1");
  const [bomDraftRows, setBomDraftRows] = useState<BomDraftRow[]>([
    { key: 1, item_id: null, item_quantity: "1" },
  ]);
  const [savingBom, setSavingBom] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([productsApi.fetchProducts(), materialsApi.fetchMaterials({ limit: 1000 })])
      .then(([prods, mats]) => {
        if (!active) return;
        setProducts(prods);
        setMaterials(mats);
        if (initialSelectedProduct) {
          setSelectedProductId(initialSelectedProduct);
        } else if (prods.length > 0) {
          setSelectedProductId((prev) => prev || prods[0].product_id);
        }
      })
      .catch((err) => {
        if (active) pushToast("red", "Failed to load products", err instanceof Error ? err.message : "Error");
      });
    return () => {
      active = false;
    };
  }, [initialSelectedProduct, pushToast, refreshTick]);

  useEffect(() => {
    let active = true;
    const req = showAllBoms
      ? bomApi.fetchAllBomGroups()
      : selectedProductId
        ? bomApi.fetchProductBoms(selectedProductId)
        : Promise.resolve([] as BomGroupSummary[]);
    req
      .then((groups) => {
        if (active) setBomGroups(groups);
      })
      .catch(() => {
        if (active) setBomGroups([]);
      });
    return () => {
      active = false;
    };
  }, [selectedProductId, showAllBoms, refreshTick]);

  useEffect(() => {
    let active = true;
    const req = selectedBomGroup
      ? bomApi.fetchProductBomRows(selectedBomGroup.product_id, selectedBomGroup.bom_name)
      : Promise.resolve([] as BomOut[]);
    req
      .then((rows) => {
        if (active) setBomRows(rows);
      })
      .catch(() => {
        if (active) setBomRows([]);
      });
    return () => {
      active = false;
    };
  }, [selectedBomGroup, refreshTick]);

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setSavingProd(true);
    try {
      const created = await productsApi.createProduct({
        product_name: newProdName,
        product_description: newProdDesc || null,
      });
      pushToast("mint", `Created ${created.product_id}: ${created.product_name}`);
      setProdModalOpen(false);
      setNewProdName("");
      setNewProdDesc("");
      setSelectedProductId(created.product_id);
      setShowAllBoms(false);
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Could not create product", err instanceof Error ? err.message : "Error");
    } finally {
      setSavingProd(false);
    }
  }

  async function handleDeleteProduct(productId: string) {
    try {
      await productsApi.deleteProduct(productId);
      pushToast("mint", `Deleted ${productId}`);
      if (selectedProductId === productId) {
        setSelectedProductId("");
        setSelectedBomGroup(null);
      }
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Delete blocked", err instanceof Error ? err.message : "Error");
    }
  }

  async function handleCreateBomBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!bomModalProdId) {
      pushToast("red", "Select a product");
      return;
    }
    const valid = bomDraftRows.filter((r) => r.item_id && Number(r.item_quantity) > 0);
    if (valid.length === 0) {
      pushToast("red", "Select at least one material and positive quantity");
      return;
    }
    setSavingBom(true);
    try {
      const created = await bomApi.createBomBatch({
        product_id: bomModalProdId,
        bom_name: bomModalName,
        created_by: user?.username || "admin",
        items: valid.map((r) => ({
          item_id: Number(r.item_id),
          item_quantity: Number(r.item_quantity),
        })),
      });
      pushToast("mint", `Created ${bomModalName} for ${bomModalProdId} (${created.length} items)`);
      setBomModalOpen(false);
      setBomDraftRows([{ key: Date.now(), item_id: null, item_quantity: "1" }]);
      setSelectedProductId(bomModalProdId);
      setShowAllBoms(false);
      setSelectedBomGroup({
        product_id: bomModalProdId,
        bom_name: created[0]?.bom_name || bomModalName.toLowerCase(),
      });
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Create BOM failed", err instanceof Error ? err.message : "Error");
    } finally {
      setSavingBom(false);
    }
  }

  async function handleUpdateBomQty(bomId: number, qtyStr: string) {
    const qty = Number(qtyStr);
    if (!qty || qty <= 0) return;
    try {
      await bomApi.updateBomRow(bomId, { item_quantity: qty });
      pushToast("mint", "Updated BOM quantity");
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Update failed", err instanceof Error ? err.message : "Error");
    }
  }

  async function handleDeleteBomRow(bomId: number) {
    try {
      await bomApi.deleteBomRow(bomId);
      pushToast("mint", "Removed BOM row");
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Delete failed", err instanceof Error ? err.message : "Error");
    }
  }

  const bomCreator = bomRows[0]?.created_by || "admin";

  return (
    <div className="space-y-4">
      {/* Header Actions */}
      <GlassCard hoverable={false} className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F9FAFB]">Products &amp; Multi-BOMs</h1>
          <p className="text-xs text-[#9CA3AF]">
            Click a product to inspect its BOM versions (BOM1, BOM2...), or create a new BOM from inventory materials
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowAllBoms((v) => !v)}
            className={`btn-snap px-3.5 py-2 rounded-xl border font-semibold flex items-center gap-1.5 cursor-pointer ${
              showAllBoms
                ? "border-[#10B981] bg-[#10B981]/20 text-[#34D399]"
                : "border-white/15 bg-white/5 text-[#D1D5DB]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" /> {showAllBoms ? "Showing All BOMs" : "All BOMs"}
          </button>

          <button
            type="button"
            disabled={!hasPermission("products:create")}
            onClick={() => setProdModalOpen(true)}
            className="btn-snap px-3.5 py-2 rounded-xl border border-[#10B981]/45 bg-[#10B981]/15 text-[#34D399] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" /> Create New Product
          </button>

          <button
            type="button"
            disabled={!hasPermission("bom:create")}
            onClick={() => {
              setBomModalProdId(selectedProductId || products[0]?.product_id || "");
              const nextIdx = bomGroups.filter((g) => g.product_id === selectedProductId).length + 1;
              setBomModalName(`BOM${nextIdx}`);
              setBomModalOpen(true);
            }}
            className="btn-snap px-3.5 py-2 rounded-xl bg-[#10B981] text-[#0D1117] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" /> Create New BOM
          </button>
        </div>
      </GlassCard>

      {/* [1] PRODUCTS TABLE (Max 5 visible rows default + scalable in/out) */}
      <GlassCard hoverable={false} className="p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#F9FAFB]">
            Products ({products.length}) — Click a product to view its BOMs
          </span>
          <button
            type="button"
            onClick={() => setProductsExpanded((v) => !v)}
            className="btn-snap px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 text-[#D1D5DB] flex items-center gap-1 cursor-pointer"
          >
            {productsExpanded ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" /> Scale In (5 Rows)
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" /> Scale Out
              </>
            )}
          </button>
        </div>

        <div className="rounded-xl border border-white/10 overflow-hidden transition-all">
          <div className={`${productsExpanded ? "max-h-[420px]" : "max-h-[236px]"} overflow-auto transition-all`}>
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#141922] text-[#9CA3AF] border-b border-white/10">
                <tr>
                  <th className="px-3 py-2.5">Product ID</th>
                  <th className="px-3 py-2.5">Product Name</th>
                  <th className="px-3 py-2.5">Description</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-[#9CA3AF]">
                      No products created yet. Click &ldquo;Create New Product&rdquo;.
                    </td>
                  </tr>
                ) : (
                  products.map((p) => {
                    const active = p.product_id === selectedProductId && !showAllBoms;
                    return (
                      <tr
                        key={p.product_id}
                        onClick={() => {
                          setShowAllBoms(false);
                          setSelectedProductId(p.product_id);
                          setSelectedBomGroup(null);
                        }}
                        className={`glass-row-hover cursor-pointer ${
                          active ? "bg-[#10B981]/15" : ""
                        }`}
                      >
                        <td className="px-3 py-2.5 font-mono font-bold text-[#34D399]">
                          {p.product_id}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[#F9FAFB]">{p.product_name}</td>
                        <td className="px-3 py-2.5 text-[#D1D5DB]">
                          {p.product_description || "—"}
                        </td>
                        <td
                          className="px-3 py-2.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={!hasPermission("products:delete")}
                            onClick={() => handleDeleteProduct(p.product_id)}
                            className="p-1 text-[#FB7185] disabled:opacity-30 cursor-pointer"
                            title="Delete product (blocked if BOM exists)"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </GlassCard>

      {/* [2] BOMS LIST BELOW PRODUCTS */}
      <GlassCard hoverable={false} className="p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#F9FAFB]">
            {showAllBoms
              ? `All Product BOMs (${bomGroups.length})`
              : `BOMs for ${selectedProductId || "Selected Product"} (${bomGroups.length})`}
          </span>
          <span className="text-[#9CA3AF]">Click any BOM to open its components table</span>
        </div>

        {bomGroups.length === 0 ? (
          <div className="text-xs text-[#9CA3AF] py-3">
            No BOMs found. Click &ldquo;Create New BOM&rdquo; to build one.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {bomGroups.map((g) => {
              const selected =
                selectedBomGroup?.product_id === g.product_id &&
                selectedBomGroup?.bom_name === g.bom_name;
              return (
                <button
                  key={`${g.product_id}-${g.bom_name}`}
                  type="button"
                  onClick={() =>
                    setSelectedBomGroup({ product_id: g.product_id, bom_name: g.bom_name })
                  }
                  className={`glass-card glass-card-hover text-left rounded-xl p-3.5 space-y-1 cursor-pointer ${
                    selected ? "border-[#10B981] border-l-[#10B981]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#F9FAFB] uppercase">
                      {g.product_id} · {g.bom_name}
                    </span>
                    <span className="font-mono text-[#34D399]">{g.item_count} items</span>
                  </div>
                  <div className="text-[#D1D5DB]">
                    BOM Created By: <strong className="text-[#F9FAFB]">{g.created_by}</strong>
                  </div>
                  <div className="text-[11px] font-mono text-[#9CA3AF]">
                    Updated: {g.last_updated_on}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* [3] SELECTED BOM COMPONENTS TABLE */}
      {selectedBomGroup && (
        <GlassCard hoverable={false} className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <h2 className="text-sm font-bold text-[#F9FAFB] uppercase">
                {selectedBomGroup.product_id} — {selectedBomGroup.bom_name}
              </h2>
              <p className="text-[#9CA3AF]">
                BOM Created By: <strong className="text-[#34D399]">{bomCreator}</strong> · Inherited from
                Inventory Master
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#141922] text-[#9CA3AF] border-b border-white/10">
                <tr>
                  <th className="px-3 py-2.5">Item ID</th>
                  <th className="px-3 py-2.5">Item Name &amp; Desc</th>
                  <th className="px-3 py-2.5">Category / Sub</th>
                  <th className="px-3 py-2.5">Supplier</th>
                  <th className="px-3 py-2.5 text-right">Stock</th>
                  <th className="px-3 py-2.5">BOM Qty</th>
                  <th className="px-3 py-2.5 text-right">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {bomRows.map((row) => (
                  <tr key={row.bom_id} className="glass-row-hover">
                    <td className="px-3 py-2 font-mono text-[#34D399]">#{row.item_id}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-[#F9FAFB]">{row.item_name}</div>
                      <div className="text-[11px] text-[#9CA3AF]">{row.item_description || "—"}</div>
                    </td>
                    <td className="px-3 py-2 text-[#D1D5DB]">
                      {row.category || "—"}
                      {row.subcategory ? ` / ${row.subcategory}` : ""}
                    </td>
                    <td className="px-3 py-2 text-[#D1D5DB]">{row.supplier || "—"}</td>
                    <td className="px-3 py-2 text-right font-mono text-[#D1D5DB]">
                      {row.available_stock} {row.unit || ""}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0.001"
                        step="any"
                        disabled={!hasPermission("bom:update")}
                        defaultValue={row.item_quantity ?? ""}
                        onBlur={(e) => {
                          if (e.target.value && Number(e.target.value) !== row.item_quantity) {
                            handleUpdateBomQty(row.bom_id, e.target.value);
                          }
                        }}
                        className="w-20 px-2 py-1 rounded-lg border border-white/15 bg-[#0D1117]/80 font-mono text-[#F9FAFB] disabled:opacity-50"
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        disabled={!hasPermission("bom:delete")}
                        onClick={() => handleDeleteBomRow(row.bom_id)}
                        className="p-1 text-[#FB7185] disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* Modal: Create New Product */}
      <GlassModal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title="Create New Product"
        subtitle="Sequential DEVICE ID"
      >
        <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
          <div>
            <label className="block text-[#9CA3AF] mb-1">Product Name *</label>
            <input
              required
              value={newProdName}
              onChange={(e) => setNewProdName(e.target.value)}
              placeholder="e.g. smart power controller"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB]"
            />
          </div>
          <div>
            <label className="block text-[#9CA3AF] mb-1">Product Description</label>
            <input
              value={newProdDesc}
              onChange={(e) => setNewProdDesc(e.target.value)}
              placeholder="e.g. 24v industrial controller board"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setProdModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-white/15 text-[#D1D5DB] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProd}
              className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] font-bold cursor-pointer disabled:opacity-50"
            >
              {savingProd ? "Creating..." : "Create Product"}
            </button>
          </div>
        </form>
      </GlassModal>

      {/* Modal: Create New BOM (Scalable Multi-Row + Combo Type/Dropdown Selector) */}
      <GlassModal
        open={bomModalOpen}
        onClose={() => setBomModalOpen(false)}
        title="Create New BOM"
        subtitle={`BOM Created By: ${user?.username || "admin"}`}
        maxWidthClass="max-w-4xl"
      >
        <form onSubmit={handleCreateBomBatch} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[#9CA3AF] mb-1">Product *</label>
              <select
                required
                value={bomModalProdId}
                onChange={(e) => setBomModalProdId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[#F9FAFB]"
              >
                <option value="">-- Select Product --</option>
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>
                    {p.product_id} · {p.product_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[#9CA3AF] mb-1">BOM Name / Revision *</label>
              <input
                required
                value={bomModalName}
                onChange={(e) => setBomModalName(e.target.value)}
                placeholder="e.g. BOM1 or BOM2"
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[#F9FAFB]"
              />
            </div>
            <div>
              <label className="block text-[#9CA3AF] mb-1">BOM Created By (User ID)</label>
              <input
                readOnly
                value={user?.username || "admin"}
                className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 font-mono text-[#34D399]"
              />
            </div>
          </div>

          <div className="rounded-xl border border-white/10 overflow-visible">
            <div className="max-h-72 overflow-y-auto overflow-x-visible p-2 space-y-2">
              {bomDraftRows.map((row, idx) => {
                const mat = materials.find((m) => m.item_id === row.item_id) || null;
                return (
                  <div
                    key={row.key}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-center p-2 rounded-xl border border-white/10 bg-white/[0.03]"
                  >
                    <div className="lg:col-span-1 font-mono text-[#9CA3AF]">#{idx + 1}</div>
                    <div className="lg:col-span-4">
                      <MaterialComboInput
                        materials={materials}
                        valueItemId={row.item_id}
                        onRequestAddMaterial={() =>
                          openDrawer({
                            type: "add-material",
                            onCreated: (newItemId) =>
                              setBomDraftRows((prev) =>
                                prev.map((r) =>
                                  r.key === row.key ? { ...r, item_id: newItemId } : r
                                )
                              ),
                          })
                        }
                        onSelect={(selected) =>
                          setBomDraftRows((prev) =>
                            prev.map((r) =>
                              r.key === row.key ? { ...r, item_id: selected.item_id } : r
                            )
                          )
                        }
                      />
                    </div>
                    <div className="lg:col-span-3 text-[#D1D5DB] truncate">
                      {mat ? `${mat.category} · ${mat.item_description || mat.item_name}` : "Select existing material"}
                    </div>
                    <div className="lg:col-span-1 font-mono text-[#9CA3AF]">
                      {mat ? `${mat.available_stock} ${mat.unit}` : "—"}
                    </div>
                    <div className="lg:col-span-2">
                      <input
                        type="number"
                        min="0.001"
                        step="any"
                        required
                        value={row.item_quantity}
                        onChange={(e) =>
                          setBomDraftRows((prev) =>
                            prev.map((r) =>
                              r.key === row.key ? { ...r, item_quantity: e.target.value } : r
                            )
                          )
                        }
                        placeholder="BOM Qty"
                        className="w-full px-2.5 py-1.5 rounded-xl border border-white/15 bg-[#0D1117]/80 font-mono text-[#F9FAFB]"
                      />
                    </div>
                    <div className="lg:col-span-1 text-right">
                      <button
                        type="button"
                        disabled={bomDraftRows.length <= 1}
                        onClick={() =>
                          setBomDraftRows((prev) => prev.filter((r) => r.key !== row.key))
                        }
                        className="p-1 text-[#FB7185] disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() =>
                setBomDraftRows((prev) => [
                  ...prev,
                  { key: Date.now() + prev.length, item_id: null, item_quantity: "1" },
                ])
              }
              className="btn-snap px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 text-[#34D399] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Row
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBomModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-white/15 text-[#D1D5DB] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBom}
                className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] font-bold cursor-pointer disabled:opacity-50"
              >
                {savingBom ? "Saving..." : "Save & Create BOM"}
              </button>
            </div>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}
