import { jsxDEV } from "react/jsx-dev-runtime";
import React from "react";
import { ShieldCheck, Blocks, Radio } from "lucide-react";
const HUD = ({ score, hash, isVerified, tick }) => /* @__PURE__ */ jsxDEV("div", { className: "flex justify-between items-start w-full relative z-10", children: [
  /* @__PURE__ */ jsxDEV("div", { className: "flex flex-col bg-black/40 backdrop-blur-md p-4 rounded-2xl border border-white/5", children: [
    /* @__PURE__ */ jsxDEV("div", { className: "text-[10px] font-bold text-emerald-500/80 uppercase tracking-widest mb-1", children: "Honesty Score" }, void 0, false, {
      fileName: "<stdin>",
      lineNumber: 9,
      columnNumber: 13
    }),
    /* @__PURE__ */ jsxDEV("div", { className: "text-5xl font-black text-white leading-none tracking-tighter drop-shadow-2xl tabular-nums", children: Math.floor(score) }, void 0, false, {
      fileName: "<stdin>",
      lineNumber: 10,
      columnNumber: 13
    })
  ] }, void 0, true, {
    fileName: "<stdin>",
    lineNumber: 8,
    columnNumber: 9
  }),
  /* @__PURE__ */ jsxDEV("div", { className: "flex flex-col items-end gap-2", children: [
    /* @__PURE__ */ jsxDEV("div", { className: "flex items-center gap-2 bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-full", children: [
      /* @__PURE__ */ jsxDEV("div", { className: `relative flex h-2 w-2`, children: [
        /* @__PURE__ */ jsxDEV("span", { className: `animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isVerified ? "bg-emerald-400" : "bg-amber-400"}` }, void 0, false, {
          fileName: "<stdin>",
          lineNumber: 19,
          columnNumber: 19
        }),
        /* @__PURE__ */ jsxDEV("span", { className: `relative inline-flex rounded-full h-2 w-2 ${isVerified ? "bg-emerald-500" : "bg-amber-500"}` }, void 0, false, {
          fileName: "<stdin>",
          lineNumber: 20,
          columnNumber: 19
        })
      ] }, void 0, true, {
        fileName: "<stdin>",
        lineNumber: 18,
        columnNumber: 17
      }),
      /* @__PURE__ */ jsxDEV("span", { className: `text-[10px] font-bold tracking-widest uppercase ${isVerified ? "text-emerald-400" : "text-amber-400"}`, children: "AI Oracle Live" }, void 0, false, {
        fileName: "<stdin>",
        lineNumber: 22,
        columnNumber: 17
      })
    ] }, void 0, true, {
      fileName: "<stdin>",
      lineNumber: 17,
      columnNumber: 13
    }),
    /* @__PURE__ */ jsxDEV("div", { className: "flex items-center gap-2 bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-full", children: [
      /* @__PURE__ */ jsxDEV(Blocks, { size: 10, className: "text-zinc-400" }, void 0, false, {
        fileName: "<stdin>",
        lineNumber: 28,
        columnNumber: 17
      }),
      /* @__PURE__ */ jsxDEV("span", { className: "text-[10px] font-bold text-zinc-400 tracking-widest uppercase", children: [
        "Block Height: ",
        tick
      ] }, void 0, true, {
        fileName: "<stdin>",
        lineNumber: 29,
        columnNumber: 17
      })
    ] }, void 0, true, {
      fileName: "<stdin>",
      lineNumber: 27,
      columnNumber: 13
    }),
    hash && /* @__PURE__ */ jsxDEV("div", { className: "hidden md:flex flex-col items-end mt-2", children: [
      /* @__PURE__ */ jsxDEV("div", { className: "text-[9px] font-bold text-zinc-600 uppercase tracking-wider mb-1", children: "Latest Merkle Root" }, void 0, false, {
        fileName: "<stdin>",
        lineNumber: 36,
        columnNumber: 21
      }),
      /* @__PURE__ */ jsxDEV("div", { className: "font-mono text-[9px] text-emerald-500/40 bg-black/60 px-2 py-1 rounded max-w-[150px] truncate border border-emerald-500/10", children: hash }, void 0, false, {
        fileName: "<stdin>",
        lineNumber: 37,
        columnNumber: 21
      })
    ] }, void 0, true, {
      fileName: "<stdin>",
      lineNumber: 35,
      columnNumber: 17
    })
  ] }, void 0, true, {
    fileName: "<stdin>",
    lineNumber: 16,
    columnNumber: 9
  })
] }, void 0, true, {
  fileName: "<stdin>",
  lineNumber: 5,
  columnNumber: 5
});
export {
  HUD
};
