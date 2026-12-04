"use client";

import React, { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { GlassDrawer } from "@/components/ui/GlassDrawer";
import * as txApi from "./api";
import type { TransactionReceiptOut } from "./types";

export function ReceiptDrawer({
  open,
  transactionId,
  onClose,
}: {
  open: boolean;
  transactionId: number | null;
  onClose: () => void;
}) {
  const [receipt, setReceipt] = useState<TransactionReceiptOut | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !transactionId) return;
    let active = true;
    txApi
      .fetchTransactionReceipt(transactionId)
      .then((res) => {
        if (active) setReceipt(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, transactionId]);

  return (
    <GlassDrawer
      open={open}
      onClose={onClose}
      title="Material Issue Receipt"
      subtitle="Printable Slip"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-snap px-4 py-2 rounded-xl border border-white/15 text-xs text-[#D1D5DB] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={!receipt}
            onClick={() => window.print()}
            className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-40"
          >
            <Printer className="w-4 h-4" /> Print Receipt
          </button>
        </div>
      }
    >
      {loading || !receipt ? (
        <p className="text-xs text-[#9CA3AF]">Loading receipt...</p>
      ) : (
        <div className="print-receipt-area rounded-2xl bg-white text-[#111827] p-6 space-y-4 shadow-2xl text-xs">
          <div className="border-b border-gray-200 pb-3 flex items-start justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                ElectroStock Inventory
              </div>
              <h3 className="text-lg font-bold text-gray-900 mt-0.5">
                {receipt.transaction_type === "OUT" ? "Material Issue Slip" : "Material Receipt Slip"}
              </h3>
            </div>
            <div className="text-right font-mono">
              <div className="font-bold text-gray-900">{receipt.receipt_number}</div>
              <div className="text-gray-500">{receipt.transaction_date}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3 rounded-xl border border-gray-200">
            <div>
              <div className="text-gray-500">User / Issuer</div>
              <div className="font-semibold text-gray-900">
                {receipt.issuer_id} {receipt.issuer_name ? `(${receipt.issuer_name})` : ""}
              </div>
            </div>
            <div>
              <div className="text-gray-500">Purpose</div>
              <div className="font-semibold text-gray-900 uppercase">{receipt.purpose || "—"}</div>
            </div>
          </div>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2">Item ID</th>
                <th className="py-2">Item &amp; Desc</th>
                <th className="py-2 text-right">Qty</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-100">
                <td className="py-2.5 font-mono font-semibold">#{receipt.item_id}</td>
                <td className="py-2.5">
                  <div className="font-semibold text-gray-900">{receipt.item_name}</div>
                  <div className="text-gray-500">
                    {receipt.item_description || `${receipt.category} / ${receipt.subcategory || "-"}`}
                  </div>
                </td>
                <td className="py-2.5 text-right font-mono font-bold text-gray-900">
                  {receipt.quantity} {receipt.unit}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="flex items-center justify-between pt-2 text-gray-600">
            <span>Remaining Stock Balance:</span>
            <span className="font-mono font-bold text-gray-900">
              {receipt.balance_after} {receipt.unit}
            </span>
          </div>
          {receipt.remarks && (
            <div className="text-gray-600 border-t border-gray-200 pt-2">
              <span className="font-semibold">Remarks:</span> {receipt.remarks}
            </div>
          )}
        </div>
      )}
    </GlassDrawer>
  );
}
