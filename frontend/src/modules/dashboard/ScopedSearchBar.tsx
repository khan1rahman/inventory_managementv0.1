"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, Cpu, Search, Users as UsersIcon, X } from "lucide-react";
import { useDrawer } from "@/core/state/drawer-context";
import * as materialsApi from "@/modules/materials/api";
import * as productsApi from "@/modules/products/api";
import * as usersApi from "@/modules/users/api";
import * as dashboardApi from "./api";
import type { MaterialOut } from "@/modules/materials/types";
import type { ProductOut } from "@/modules/products/types";
import type { UserOut } from "@/modules/users/types";

type SearchScope = "items" | "products" | "users" | "all";

const PLACEHOLDERS: Record<SearchScope, string> = {
  items: "Search items by ID, name, description, category...",
  products: "Search products (e.g. DEVICE01 or name)...",
  users: "Search users / issuers by username or name...",
  all: "Search items, products, or users...",
};

export function ScopedSearchBar() {
  const router = useRouter();
  const { openDrawer } = useDrawer();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [scope, setScope] = useState<SearchScope>("items");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [items, setItems] = useState<MaterialOut[]>([]);
  const [products, setProducts] = useState<ProductOut[]>([]);
  const [users, setUsers] = useState<UserOut[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const timer = setTimeout(async () => {
      setLoading(true);
      setOpen(true);
      try {
        if (scope === "items") {
          const res = await materialsApi.fetchMaterials({ search: trimmed, limit: 15 });
          setItems(res);
          setProducts([]);
          setUsers([]);
        } else if (scope === "products") {
          const res = await productsApi.fetchProducts(trimmed);
          setProducts(res);
          setItems([]);
          setUsers([]);
        } else if (scope === "users") {
          const res = await usersApi.fetchUsers({ search: trimmed });
          setUsers(res);
          setItems([]);
          setProducts([]);
        } else {
          const res = await dashboardApi.fetchGlobalSearch(trimmed);
          setItems(res.materials);
          setProducts(res.products);
          setUsers(res.users);
        }
      } catch {
        setItems([]);
        setProducts([]);
        setUsers([]);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, scope]);

  const totalHits = items.length + products.length + users.length;

  return (
    <div ref={containerRef} className="relative flex-1 max-w-2xl">
      <div className="flex items-center rounded-xl border border-white/15 bg-[#0D1117]/80 focus-within:border-[#10B981] transition overflow-hidden">
        <select
          aria-label="Search target"
          value={scope}
          onChange={(e) => setScope(e.target.value as SearchScope)}
          className="bg-white/5 border-r border-white/10 px-3 py-2 text-xs font-semibold text-[#34D399] outline-none cursor-pointer"
        >
          <option value="items" className="bg-[#0D1117]">Items</option>
          <option value="products" className="bg-[#0D1117]">Products</option>
          <option value="users" className="bg-[#0D1117]">Users</option>
          <option value="all" className="bg-[#0D1117]">All</option>
        </select>

        <Search className="w-4 h-4 text-[#9CA3AF] ml-3 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => query.trim() && setOpen(true)}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (!val.trim()) {
              setItems([]);
              setProducts([]);
              setUsers([]);
              setOpen(false);
            }
          }}
          placeholder={PLACEHOLDERS[scope]}
          className="flex-1 bg-transparent px-3 py-2 text-xs text-[#F9FAFB] placeholder-[#6B7280] outline-none min-w-0"
        />

        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(false);
            }}
            className="px-2.5 text-[#9CA3AF] hover:text-[#F9FAFB] cursor-pointer"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="hidden sm:inline-block mr-2.5 px-1.5 py-0.5 rounded border border-white/10 text-[10px] font-mono text-[#9CA3AF]">
            Ctrl+K
          </span>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-2 glass-modal rounded-2xl p-2 z-50 max-h-96 overflow-y-auto space-y-2">
          {loading ? (
            <div className="p-3 text-xs text-[#9CA3AF]">Searching...</div>
          ) : totalHits === 0 ? (
            <div className="p-3 text-xs text-[#9CA3AF]">
              No matching records found for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            <>
              {items.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                    Materials ({items.length})
                  </div>
                  {items.map((m) => (
                    <button
                      key={m.item_id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        router.push(`/inventory?search=${encodeURIComponent(m.item_name)}`);
                      }}
                      className="glass-row-hover w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Box className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[#F9FAFB] font-medium truncate">
                            #{m.item_id} · {m.item_name}
                          </div>
                          <div className="text-[#9CA3AF] text-[11px] truncate">
                            {m.item_description || m.category}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`font-mono font-semibold shrink-0 ${
                          m.available_stock <= 0 ? "text-[#FB7185]" : "text-[#34D399]"
                        }`}
                      >
                        {m.available_stock} {m.unit}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {products.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                    Products ({products.length})
                  </div>
                  {products.map((p) => (
                    <button
                      key={p.product_id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        router.push(`/products?selected=${encodeURIComponent(p.product_id)}`);
                      }}
                      className="glass-row-hover w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Cpu className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[#F9FAFB] font-medium truncate">
                            {p.product_id} · {p.product_name}
                          </div>
                          <div className="text-[#9CA3AF] text-[11px] truncate">
                            {p.product_description || "No description"}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#9CA3AF] shrink-0">View BOMs -&gt;</span>
                    </button>
                  ))}
                </div>
              )}

              {users.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                    Users / Issuers ({users.length})
                  </div>
                  {users.map((u) => (
                    <button
                      key={u.user_id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        openDrawer({ type: "users", preselectUserId: u.user_id });
                      }}
                      className="glass-row-hover w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UsersIcon className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[#F9FAFB] font-medium truncate">
                            {u.username} {u.full_name ? `(${u.full_name})` : ""}
                          </div>
                          <div className="text-[#9CA3AF] text-[11px]">
                            Role: {u.role} · {u.is_active ? "Active" : "Inactive"}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#34D399] shrink-0">Inspect -&gt;</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
