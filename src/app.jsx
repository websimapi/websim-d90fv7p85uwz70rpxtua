import { Fragment, jsxDEV } from "react/jsx-dev-runtime";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { ChatEngine, GAME_CONSTANTS } from "./engine.js";
import { sha256, serializeBlockForHashing, getDifficulty } from "./crypto.js";
import { Menu } from "./components/Menu.jsx";
import { HUD } from "./components/HUD.jsx";
import { Leaderboard } from "./components/Leaderboard.jsx";
import { Verifier } from "./components/Verifier.jsx";
import { mineProofOfWork, terminateMiningWorker } from "./mining.js";
import { renderBackground } from "./renderer.js";
import { appendToLedger, getCollectionName } from "./db.js";
import { Send, Loader2, Play, Pause, RotateCcw } from "lucide-react";
const GAME_VERSION = "2.2.0";
function App() {
  const [view, setView] = useState("menu");
  const [score, setScore] = useState(GAME_CONSTANTS.STARTING_SCORE);
  const [localTranscript, setLocalTranscript] = useState([]);
  const [roomMessages, setRoomMessages] = useState([]);
  const [pendingMsg, setPendingMsg] = useState(null);
  const [inputText, setInputText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentUsername, setCurrentUsername] = useState(null);
  const [lastHash, setLastHash] = useState(null);
  const [verificationProof, setVerificationProof] = useState(null);
  const [replayData, setReplayData] = useState(null);
  const [replayIndex, setReplayIndex] = useState(0);
  const [isPlayingReplay, setIsPlayingReplay] = useState(false);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const chainRef = useRef([]);
  const startTimeRef = useRef(0);
  const lastHashRef = useRef(null);
  const messagesEndRef = useRef(null);
  useEffect(() => {
    window.room = new window.WebsimSocket();
    const cleanup = renderBackground(canvasRef.current);
    window.websim.getCurrentUser().then((user) => {
      if (user) setCurrentUsername(user.username);
    });
    const unsub = window.room.collection(getCollectionName()).subscribe((users) => {
      const allMsgs = [];
      users.forEach((user) => {
        const proofs = user.proofs || [];
        proofs.forEach((block) => {
          allMsgs.push({
            id: block.hash,
            // Use hash as ID
            username: user.username,
            message: block.input.userMsg,
            delta: block.input.delta,
            reason: block.input.reason,
            score_snapshot: block.input.score_snapshot,
            // Or block.score if saved differently
            hash: block.hash,
            timestamp: block.timestamp,
            isMining: false
          });
        });
      });
      allMsgs.sort((a, b) => a.timestamp - b.timestamp);
      setRoomMessages(allMsgs);
    });
    return () => {
      cleanup();
      unsub();
    };
  }, []);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [roomMessages, pendingMsg, replayIndex]);
  const joinChatRoom = async () => {
    let username = "anonymous";
    try {
      const user = await window.websim.getCurrentUser();
      if (user) username = user.username;
    } catch (e) {
    }
    const seed = username + "_v2";
    engineRef.current = new ChatEngine(seed);
    chainRef.current = [];
    const initialHash = await sha256(seed);
    lastHashRef.current = initialHash;
    setLastHash(initialHash);
    startTimeRef.current = Date.now();
    setLocalTranscript([]);
    setScore(GAME_CONSTANTS.STARTING_SCORE);
    setView("chat");
    setIsProcessing(false);
    setInputText("");
  };
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || isProcessing) return;
    const userMsg = inputText.trim();
    setInputText("");
    setIsProcessing(true);
    const currentUser = await window.websim.getCurrentUser();
    const username = currentUser.username;
    const tempId = Math.random().toString(36).substr(2, 9);
    setPendingMsg({
      id: tempId,
      username,
      message: userMsg,
      delta: 0,
      reason: "Verifying...",
      isPending: true,
      timestamp: Date.now()
    });
    try {
      const systemPrompt = `You are the Honesty Oracle. The user is in a public chat room.
            Analyze their message for honesty, kindness, and value.
            Respond with JSON ONLY: { "reason": "string (brief justification)", "score_delta": number (between -10 and 10) }.
            -10 = Spam, Hate, Deception.
            +10 = Truth, Wisdom, Kindness.
            0 = Neutral/Chatter.`;
      let reason, delta;
      try {
        const completion = await window.websim.chat.completions.create({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMsg }
          ],
          json: true,
          temperature: 0
        });
        const result = JSON.parse(completion.content);
        reason = result.reason;
        delta = result.score_delta;
        setPendingMsg((prev) => prev ? { ...prev, reason, delta, isMining: true } : null);
      } catch (err) {
        console.error("AI Error", err);
        reason = "Network Silence";
        delta = 0;
      }
      const inputPayload = { userMsg, delta: Number(delta), reason };
      const engine = engineRef.current;
      const newState = engine.processBlock(inputPayload);
      const blockHeight = engine.blockHeight;
      const difficulty = getDifficulty(newState);
      const serialized = serializeBlockForHashing(blockHeight, inputPayload, newState);
      const commitment = await sha256(lastHashRef.current + "|" + serialized);
      const minedResult = await mineProofOfWork(commitment, difficulty);
      const blockData = {
        input: { ...inputPayload, score_snapshot: newState.score },
        hash: minedResult.hash,
        nonce: minedResult.nonce,
        difficulty,
        timestamp: Date.now(),
        prevHash: lastHashRef.current
      };
      chainRef.current.push(blockData);
      lastHashRef.current = minedResult.hash;
      setLastHash(minedResult.hash);
      setScore(newState.score);
      await appendToLedger(blockData);
    } catch (err) {
      console.error(err);
      alert("Error processing transaction");
    } finally {
      setIsProcessing(false);
      setPendingMsg(null);
    }
  };
  const startReplay = (proofData) => {
    const t = proofData.inputs.map((b, i) => ({
      id: i + 1,
      username: proofData.username,
      message: b.input.userMsg,
      delta: b.input.delta,
      reason: b.input.reason,
      hash: b.hash,
      timestamp: b.timestamp || Date.now()
    }));
    setReplayData({
      transcript: t,
      username: proofData.username,
      finalScore: proofData.finalScore
    });
    setReplayIndex(0);
    setIsPlayingReplay(true);
    setView("replay");
  };
  useEffect(() => {
    if (view !== "replay" || !isPlayingReplay || !replayData) return;
    const timer = setInterval(() => {
      setReplayIndex((prev) => {
        if (prev >= replayData.transcript.length) {
          setIsPlayingReplay(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1e3);
    return () => clearInterval(timer);
  }, [view, isPlayingReplay, replayData]);
  const getReplayMessages = () => {
    if (!replayData) return [];
    return replayData.transcript.slice(0, replayIndex);
  };
  const getRenderMessages = () => {
    let msgs = [...roomMessages];
    if (pendingMsg) {
      const exists = msgs.some((m) => m.client_temp_id === pendingMsg.id);
      if (!exists) {
        msgs.push(pendingMsg);
      }
    }
    return msgs;
  };
  const renderMessages = getRenderMessages();
  return /* @__PURE__ */ jsxDEV(Fragment, { children: [
    /* @__PURE__ */ jsxDEV("canvas", { ref: canvasRef, className: "fixed inset-0 w-full h-full object-cover -z-10" }, void 0, false, {
      fileName: "<stdin>",
      lineNumber: 278,
      columnNumber: 13
    }, this),
    view === "menu" && /* @__PURE__ */ jsxDEV(
      Menu,
      {
        onStart: joinChatRoom,
        onLeaderboard: () => setView("leaderboard"),
        onVerify: () => {
          setVerificationProof(null);
          setView("verify");
        },
        gameVersion: GAME_VERSION
      },
      void 0,
      false,
      {
        fileName: "<stdin>",
        lineNumber: 280,
        columnNumber: 33
      },
      this
    ),
    view === "chat" && /* @__PURE__ */ jsxDEV("div", { className: "flex flex-col h-full max-w-3xl mx-auto p-4 relative", children: [
      /* @__PURE__ */ jsxDEV(HUD, { score, hash: lastHash, isVerified: true, tick: chainRef.current.length }, void 0, false, {
        fileName: "<stdin>",
        lineNumber: 292,
        columnNumber: 21
      }, this),
      /* @__PURE__ */ jsxDEV("div", { className: "flex-1 overflow-y-auto space-y-4 mb-4 mt-20 p-4 rounded-2xl bg-black/40 backdrop-blur-sm border border-white/10 no-scrollbar relative", children: [
        /* @__PURE__ */ jsxDEV("div", { className: "absolute top-2 right-4 text-[10px] text-zinc-500 font-mono", children: [
          "LIVE FEED \u2022 ",
          renderMessages.length,
          " MSGS"
        ] }, void 0, true, {
          fileName: "<stdin>",
          lineNumber: 296,
          columnNumber: 25
        }, this),
        renderMessages.map((msg) => /* @__PURE__ */ jsxDEV("div", { className: "animate-fade-in group", children: /* @__PURE__ */ jsxDEV("div", { className: `flex flex-col ${msg.username === currentUsername ? "items-end" : "items-start"}`, children: [
          /* @__PURE__ */ jsxDEV("div", { className: "flex items-center gap-2 mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400", children: [
            /* @__PURE__ */ jsxDEV("span", { className: "opacity-50", children: msg.username }, void 0, false, {
              fileName: "<stdin>",
              lineNumber: 303,
              columnNumber: 41
            }, this),
            msg.score_snapshot !== void 0 && /* @__PURE__ */ jsxDEV("span", { className: "px-1.5 py-0.5 rounded bg-white/5 border border-white/5 text-zinc-500", children: [
              "Trust: ",
              Math.floor(msg.score_snapshot)
            ] }, void 0, true, {
              fileName: "<stdin>",
              lineNumber: 305,
              columnNumber: 45
            }, this)
          ] }, void 0, true, {
            fileName: "<stdin>",
            lineNumber: 302,
            columnNumber: 37
          }, this),
          /* @__PURE__ */ jsxDEV("div", { className: `
                                        relative max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed border transition-all
                                        ${msg.username === currentUsername ? "bg-zinc-800 border-zinc-700 text-white rounded-tr-sm" : "bg-black/60 border-zinc-800 text-zinc-200 rounded-tl-sm"}
                                        ${msg.delta < -5 ? "border-red-900/50 shadow-[0_0_15px_rgba(220,38,38,0.15)]" : ""}
                                        ${msg.delta > 5 ? "border-emerald-900/50 shadow-[0_0_15px_rgba(16,185,129,0.15)]" : ""}
                                        ${msg.isPending ? "opacity-70 saturate-0" : ""}
                                    `, children: [
            msg.message,
            msg.isPending && /* @__PURE__ */ jsxDEV("div", { className: "absolute -right-1 -top-1 w-3 h-3", children: [
              /* @__PURE__ */ jsxDEV("span", { className: "absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" }, void 0, false, {
                fileName: "<stdin>",
                lineNumber: 324,
                columnNumber: 49
              }, this),
              /* @__PURE__ */ jsxDEV("span", { className: "relative inline-flex rounded-full h-3 w-3 bg-emerald-500" }, void 0, false, {
                fileName: "<stdin>",
                lineNumber: 325,
                columnNumber: 49
              }, this)
            ] }, void 0, true, {
              fileName: "<stdin>",
              lineNumber: 323,
              columnNumber: 45
            }, this)
          ] }, void 0, true, {
            fileName: "<stdin>",
            lineNumber: 312,
            columnNumber: 37
          }, this),
          /* @__PURE__ */ jsxDEV("div", { className: "mt-1.5 flex flex-wrap items-center gap-2 text-[9px] font-mono", children: [
            msg.delta !== void 0 && /* @__PURE__ */ jsxDEV("span", { className: `px-1.5 py-0.5 rounded border uppercase font-bold
                                                ${msg.delta > 0 ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : msg.delta < 0 ? "bg-red-500/10 border-red-500/20 text-red-400" : "bg-zinc-500/10 border-zinc-500/20 text-zinc-400"}
                                            `, children: [
              "Verdict: ",
              msg.delta > 0 ? "+" : "",
              msg.delta
            ] }, void 0, true, {
              fileName: "<stdin>",
              lineNumber: 333,
              columnNumber: 45
            }, this),
            msg.reason && /* @__PURE__ */ jsxDEV("span", { className: `opacity-70 ${msg.delta >= 0 ? "text-emerald-500" : "text-red-400"}`, children: msg.isMining ? "Mining Proof..." : `Oracle: ${msg.reason}` }, void 0, false, {
              fileName: "<stdin>",
              lineNumber: 342,
              columnNumber: 45
            }, this)
          ] }, void 0, true, {
            fileName: "<stdin>",
            lineNumber: 331,
            columnNumber: 37
          }, this)
        ] }, void 0, true, {
          fileName: "<stdin>",
          lineNumber: 300,
          columnNumber: 33
        }, this) }, msg.id, false, {
          fileName: "<stdin>",
          lineNumber: 299,
          columnNumber: 29
        }, this)),
        /* @__PURE__ */ jsxDEV("div", { ref: messagesEndRef }, void 0, false, {
          fileName: "<stdin>",
          lineNumber: 350,
          columnNumber: 25
        }, this)
      ] }, void 0, true, {
        fileName: "<stdin>",
        lineNumber: 295,
        columnNumber: 21
      }, this),
      /* @__PURE__ */ jsxDEV("form", { onSubmit: handleSendMessage, className: "relative shrink-0 flex gap-2", children: [
        /* @__PURE__ */ jsxDEV(
          "input",
          {
            type: "text",
            value: inputText,
            onChange: (e) => setInputText(e.target.value),
            placeholder: isProcessing ? "Oracle is judging..." : "Type your message...",
            disabled: isProcessing,
            className: "flex-1 bg-zinc-900/90 border border-white/10 text-white px-6 py-4 rounded-full focus:outline-none focus:border-emerald-500/50 transition-colors shadow-lg disabled:opacity-50"
          },
          void 0,
          false,
          {
            fileName: "<stdin>",
            lineNumber: 355,
            columnNumber: 25
          },
          this
        ),
        /* @__PURE__ */ jsxDEV(
          "button",
          {
            type: "submit",
            disabled: !inputText.trim() || isProcessing,
            className: "w-14 h-14 bg-emerald-500 hover:bg-emerald-400 text-black rounded-full flex items-center justify-center disabled:opacity-50 transition-all active:scale-95 shadow-lg",
            children: isProcessing ? /* @__PURE__ */ jsxDEV(Loader2, { size: 20, className: "animate-spin" }, void 0, false, {
              fileName: "<stdin>",
              lineNumber: 368,
              columnNumber: 45
            }, this) : /* @__PURE__ */ jsxDEV(Send, { size: 20 }, void 0, false, {
              fileName: "<stdin>",
              lineNumber: 368,
              columnNumber: 93
            }, this)
          },
          void 0,
          false,
          {
            fileName: "<stdin>",
            lineNumber: 363,
            columnNumber: 25
          },
          this
        )
      ] }, void 0, true, {
        fileName: "<stdin>",
        lineNumber: 354,
        columnNumber: 21
      }, this),
      /* @__PURE__ */ jsxDEV("div", { className: "text-center mt-2", children: /* @__PURE__ */ jsxDEV("button", { onClick: () => setView("menu"), className: "text-[10px] text-zinc-600 hover:text-zinc-400 uppercase tracking-widest font-bold", children: "Exit Room" }, void 0, false, {
        fileName: "<stdin>",
        lineNumber: 372,
        columnNumber: 26
      }, this) }, void 0, false, {
        fileName: "<stdin>",
        lineNumber: 371,
        columnNumber: 21
      }, this)
    ] }, void 0, true, {
      fileName: "<stdin>",
      lineNumber: 291,
      columnNumber: 17
    }, this),
    view === "replay" && replayData && /* @__PURE__ */ jsxDEV("div", { className: "flex flex-col h-full max-w-3xl mx-auto p-4 relative", children: [
      /* @__PURE__ */ jsxDEV("div", { className: "absolute top-0 left-0 right-0 p-4 z-20 bg-gradient-to-b from-black via-black/80 to-transparent", children: /* @__PURE__ */ jsxDEV("div", { className: "flex justify-between items-center", children: [
        /* @__PURE__ */ jsxDEV("div", { className: "flex items-center gap-3", children: [
          /* @__PURE__ */ jsxDEV("button", { onClick: () => setView("leaderboard"), className: "p-2 hover:bg-white/10 rounded-full text-zinc-400", children: /* @__PURE__ */ jsxDEV(RotateCcw, { size: 20 }, void 0, false, {
            fileName: "<stdin>",
            lineNumber: 383,
            columnNumber: 37
          }, this) }, void 0, false, {
            fileName: "<stdin>",
            lineNumber: 382,
            columnNumber: 33
          }, this),
          /* @__PURE__ */ jsxDEV("div", { children: [
            /* @__PURE__ */ jsxDEV("h2", { className: "text-sm font-bold text-white flex items-center gap-2", children: [
              "Replaying: ",
              replayData.username
            ] }, void 0, true, {
              fileName: "<stdin>",
              lineNumber: 386,
              columnNumber: 37
            }, this),
            /* @__PURE__ */ jsxDEV("p", { className: "text-[10px] text-zinc-500 font-mono", children: [
              "FINAL SCORE: ",
              replayData.finalScore
            ] }, void 0, true, {
              fileName: "<stdin>",
              lineNumber: 389,
              columnNumber: 37
            }, this)
          ] }, void 0, true, {
            fileName: "<stdin>",
            lineNumber: 385,
            columnNumber: 33
          }, this)
        ] }, void 0, true, {
          fileName: "<stdin>",
          lineNumber: 381,
          columnNumber: 29
        }, this),
        /* @__PURE__ */ jsxDEV(
          "button",
          {
            onClick: () => setIsPlayingReplay(!isPlayingReplay),
            className: "w-10 h-10 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 transition-transform",
            children: isPlayingReplay ? /* @__PURE__ */ jsxDEV(Pause, { size: 16, fill: "currentColor" }, void 0, false, {
              fileName: "<stdin>",
              lineNumber: 398,
              columnNumber: 52
            }, this) : /* @__PURE__ */ jsxDEV(Play, { size: 16, fill: "currentColor", className: "ml-1" }, void 0, false, {
              fileName: "<stdin>",
              lineNumber: 398,
              columnNumber: 94
            }, this)
          },
          void 0,
          false,
          {
            fileName: "<stdin>",
            lineNumber: 394,
            columnNumber: 29
          },
          this
        )
      ] }, void 0, true, {
        fileName: "<stdin>",
        lineNumber: 380,
        columnNumber: 25
      }, this) }, void 0, false, {
        fileName: "<stdin>",
        lineNumber: 379,
        columnNumber: 21
      }, this),
      /* @__PURE__ */ jsxDEV("div", { className: "flex-1 overflow-y-auto space-y-4 mb-4 mt-20 p-4 rounded-2xl bg-black/40 backdrop-blur-sm border border-white/10 no-scrollbar", children: [
        getReplayMessages().map((msg, i) => /* @__PURE__ */ jsxDEV("div", { className: "animate-fade-in group", children: /* @__PURE__ */ jsxDEV("div", { className: "flex flex-col items-start", children: [
          /* @__PURE__ */ jsxDEV("div", { className: "flex items-center gap-2 mb-1 opacity-50 text-[10px] font-bold uppercase tracking-wider text-zinc-400", children: [
            msg.username,
            msg.delta !== 0 && /* @__PURE__ */ jsxDEV("span", { className: `${msg.delta > 0 ? "text-emerald-500" : "text-red-500"}`, children: [
              msg.delta > 0 ? "+" : "",
              msg.delta
            ] }, void 0, true, {
              fileName: "<stdin>",
              lineNumber: 410,
              columnNumber: 45
            }, this)
          ] }, void 0, true, {
            fileName: "<stdin>",
            lineNumber: 407,
            columnNumber: 37
          }, this),
          /* @__PURE__ */ jsxDEV("div", { className: `
                                        max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed border
                                        bg-zinc-800/80 border-zinc-700 text-white rounded-tl-sm
                                        ${msg.delta < -5 ? "border-red-900/50" : ""}
                                        ${msg.delta > 5 ? "border-emerald-900/50" : ""}
                                    `, children: msg.message }, void 0, false, {
            fileName: "<stdin>",
            lineNumber: 415,
            columnNumber: 37
          }, this),
          /* @__PURE__ */ jsxDEV("div", { className: `mt-1 text-[9px] font-mono opacity-60
                                        ${msg.delta >= 0 ? "text-emerald-500" : "text-red-500"}
                                    `, children: [
            "[",
            msg.reason,
            "] \u2022 PoW: ",
            msg.hash.substring(0, 8),
            "..."
          ] }, void 0, true, {
            fileName: "<stdin>",
            lineNumber: 423,
            columnNumber: 37
          }, this)
        ] }, void 0, true, {
          fileName: "<stdin>",
          lineNumber: 406,
          columnNumber: 33
        }, this) }, i, false, {
          fileName: "<stdin>",
          lineNumber: 405,
          columnNumber: 29
        }, this)),
        /* @__PURE__ */ jsxDEV("div", { ref: messagesEndRef }, void 0, false, {
          fileName: "<stdin>",
          lineNumber: 431,
          columnNumber: 25
        }, this),
        replayIndex >= replayData.transcript.length && /* @__PURE__ */ jsxDEV("div", { className: "text-center py-8 text-zinc-500 text-xs animate-pulse", children: "END OF TRANSMISSION" }, void 0, false, {
          fileName: "<stdin>",
          lineNumber: 433,
          columnNumber: 29
        }, this)
      ] }, void 0, true, {
        fileName: "<stdin>",
        lineNumber: 403,
        columnNumber: 21
      }, this)
    ] }, void 0, true, {
      fileName: "<stdin>",
      lineNumber: 378,
      columnNumber: 17
    }, this),
    view === "leaderboard" && /* @__PURE__ */ jsxDEV(
      Leaderboard,
      {
        onClose: () => setView("menu"),
        onReplay: startReplay
      },
      void 0,
      false,
      {
        fileName: "<stdin>",
        lineNumber: 441,
        columnNumber: 40
      },
      this
    ),
    view === "verify" && /* @__PURE__ */ jsxDEV(
      Verifier,
      {
        onClose: () => setView("menu"),
        initialProof: verificationProof,
        gameVersion: GAME_VERSION
      },
      void 0,
      false,
      {
        fileName: "<stdin>",
        lineNumber: 446,
        columnNumber: 35
      },
      this
    )
  ] }, void 0, true, {
    fileName: "<stdin>",
    lineNumber: 277,
    columnNumber: 9
  }, this);
}
const root = createRoot(document.getElementById("app"));
root.render(/* @__PURE__ */ jsxDEV(App, {}, void 0, false, {
  fileName: "<stdin>",
  lineNumber: 456,
  columnNumber: 13
}));
