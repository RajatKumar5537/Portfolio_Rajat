"use client";

import React, { useMemo, useState } from "react";
import { X, QrCode, Download, Copy, Check } from "lucide-react";
import { generateQrMatrix } from "@/lib/qrcode";

interface QrCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string;
  title: string;
  subtitle?: string;
}

export default function QrCodeModal({
  isOpen,
  onClose,
  url,
  title,
  subtitle,
}: QrCodeModalProps) {
  const [copied, setCopied] = useState(false);

  const matrix = useMemo(() => {
    if (!url) return [];
    return generateQrMatrix(url);
  }, [url]);

  if (!isOpen || matrix.length === 0) return null;

  const size = matrix.length;
  const quiet = 4;
  const total = size + quiet * 2;

  const handleDownloadPng = () => {
    const scale = 10;
    const canvas = document.createElement("canvas");
    canvas.width = total * scale;
    canvas.height = total * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#000000";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }

    const link = document.createElement("a");
    const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    link.download = `${safeName || "gym-routine"}-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl bg-[#0c0c16] light:bg-white border border-white/10 light:border-slate-200 shadow-2xl p-6 text-center space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-200 light:hover:text-slate-900 cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg bg-teal-500/15 text-teal-400 light:bg-teal-100 light:text-teal-800 border border-teal-500/30">
            <QrCode size={12} />
            Scan to View Routine
          </span>
          <h3 className="text-base font-black text-slate-100 light:text-slate-900 pt-1">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-400 light:text-slate-600">{subtitle}</p>
          )}
        </div>

        {/* High-contrast White QR Frame */}
        <div className="mx-auto w-fit max-w-full p-3 rounded-2xl bg-white shadow-lg border border-slate-200">
          <svg
            className="w-48 h-48 sm:w-56 sm:h-56"
            viewBox={`0 0 ${total} ${total}`}
            shapeRendering="crispEdges"
            aria-label={`QR Code for ${title}`}
          >
            <rect x={0} y={0} width={total} height={total} fill="#ffffff" />
            {matrix.map((row, r) =>
              row.map((cell, c) =>
                cell ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c + quiet}
                    y={r + quiet}
                    width={1}
                    height={1}
                    fill="#000000"
                  />
                ) : null
              )
            )}
          </svg>
        </div>

        <p className="text-[11px] text-slate-400 light:text-slate-600 leading-relaxed">
          Show this QR code to any gym member—no phone number needed.
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            style={{ color: "#ffffff" }}
            className="flex-1 py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-lg shadow-teal-500/20"
          >
            <Download size={13} />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 py-2.5 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] light:bg-slate-100 light:hover:bg-slate-200 border border-white/10 light:border-slate-300 text-slate-200 light:text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all"
          >
            {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
            <span>{copied ? "Copied!" : "Copy Link"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
