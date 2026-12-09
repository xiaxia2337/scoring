/**
 * AI 对话与镜头调度
 * ---------------------------------------------------------------
 * 这里做两件事：
 *   1. 管理对话状态（消息、流式、错误）
 *   2. 把模型吐出来的 [[goto:场景]] 标记，变成真实的镜头移动
 *
 * 镜头移动的关键：相机位置由 scrollProgress（0~1）决定，而这个值来自
 * Lenis 的滚动进度。所以"带路"必须真的把页面滚过去，不能只改 state，
 * 否则 Lenis 下一次滚动事件会把进度覆盖回原处，镜头当场飞回去。
 */

import { create } from "zustand";
import { chat } from "../ai/provider";
import { getScene, SCENES } from "../ai/persona";
import { speak, stopSpeaking } from "../ai/tts";

let controller = null;
let seq = 0;

const newId = () => `m${Date.now()}_${seq++}`;

/** 语音开关，记住用户偏好 */
const VOICE_KEY = "xia-voice-enabled";
const loadVoicePref = () => {
  try {
    return localStorage.getItem(VOICE_KEY) !== "off";
  } catch {
    return true;
  }
};

const GREETING = `你好，我是小夏。这地方分四季，每一季讲一件事。想让我带你逛，或者直接问我点什么。`;

/** 把回答里没吐完的标记切掉，避免用户看到 [[goto: 这种半截字符 */
function stripMarker(text) {
  const i = text.indexOf("[[");
  return (i >= 0 ? text.slice(0, i) : text).trimEnd();
}

export const useAIStore = create((set, get) => ({
  /** 是否已经点过「进入」：封面阶段不显示对话面板 */
  hasEntered: false,
  isOpen: false,
  isStreaming: false,
  isNavigating: false,
  isTalking: false,
  voiceEnabled: loadVoicePref(),
  lenisInstance: null,
  /** 3D 热点下钻：当前打开的阶段 id */
  activeHotspot: null,
  /** 墙上点开的经历详情（null = 关闭） */
  activeWork: null,
  messages: [{ id: newId(), role: "assistant", content: GREETING }],

  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),

  /** 墙上纸卡 → 详情弹窗；传 null 关闭 */
  setActiveWork: (work) => set({ activeWork: work || null }),

  /** 封面点「进入」后调用：放行对话面板 */
  enter: () => set({ hasEntered: true, isOpen: true }),

  /** 打开某阶段的下钻面板，并让小夏开口介绍 */
  openHotspot: (sceneId) => {
    const scene = getScene(sceneId);
    if (!scene) return;
    set({ activeHotspot: sceneId, isOpen: true });
    get().narrate(scene.intro);
  },
  closeHotspot: () => set({ activeHotspot: null }),

  /** 语音开关切换（写 localStorage 记住） */
  toggleVoice: () =>
    set((s) => {
      const next = !s.voiceEnabled;
      try {
        localStorage.setItem(VOICE_KEY, next ? "on" : "off");
      } catch {
        /* 无痕模式等场景忽略 */
      }
      if (!next) stopSpeaking();
      return { voiceEnabled: next };
    }),

  /** 让小夏开口（受语音开关控制） */
  say: (text) => {
    if (!get().voiceEnabled || !text) {
      set({ isTalking: false });
      return;
    }
    speak(text, {
      onStart: () => set({ isTalking: true }),
      onEnd: () => set({ isTalking: false }),
    });
  },

  /** 由 Experience 注入 Lenis 实例 */
  setLenisInstance: (instance) => set({ lenisInstance: instance }),

  /**
   * 镜头移动到指定进度。
   * 关键：必须滚动真实的页面位置，而不是只改 state。
   * 否则 Lenis 下一次滚动事件会把进度覆盖回原处，镜头就飞回去了。
   */
  navigateTo: (target, duration = 2.2) => {
    const lenis = get().lenisInstance;
    if (!lenis) return false;

    const maxScroll =
      document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return false;

    set({ isNavigating: true });

    lenis.scrollTo(target * maxScroll, {
      duration,
      lock: true,
      force: true,
      easing: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
      onComplete: () => set({ isNavigating: false }),
    });

    return true;
  },

  /** 带路到某个场景 id */
  goToScene: (sceneId) => {
    const scene = getScene(sceneId);
    if (!scene) return false;
    return get().navigateTo(scene.progress);
  },

  /** 按用户文字猜场景（兜底用） */
  goToSceneByText: (text) => {
    const t = (text || "").toLowerCase();
    const hit = SCENES.find((s) =>
      s.triggers.some((kw) => t.includes(kw.toLowerCase())),
    );
    if (hit) {
      get().goToScene(hit.id);
      return true;
    }
    return false;
  },

  /** 发一条消息 */
  send: async (rawText) => {
    const text = (rawText || "").trim();
    if (!text || get().isStreaming) return;

    controller?.abort();
    controller = new AbortController();
    stopSpeaking(); // 新消息打断正在说的话

    const userMsg = { id: newId(), role: "user", content: text };
    const replyId = newId();
    const replyMsg = { id: replyId, role: "assistant", content: "" };

    set((s) => ({
      messages: [...s.messages, userMsg, replyMsg],
      isStreaming: true,
    }));

    const history = get()
      .messages.filter((m) => m.content)
      .map((m) => ({ role: m.role, content: m.content }));

    let full = "";

    const patch = (content) =>
      set((s) => ({
        messages: s.messages.map((m) =>
          m.id === replyId ? { ...m, content } : m,
        ),
      }));

    try {
      await chat(
        history,
        (delta) => {
          full += delta;
          patch(stripMarker(full));
        },
        controller.signal,
      );

      const goto = full.match(/\[\[goto:([a-zA-Z]+)\]\]/);
      if (goto) {
        const scene = getScene(goto[1]);
        if (scene) {
          get().navigateTo(scene.progress);
        }
      }

      if (!stripMarker(full)) {
        patch("……我有点走神了，你再说一遍？");
      }

      // 说完一整句，开口朗读
      const finalText = get().messages.find((m) => m.id === replyId)?.content;
      if (finalText) get().say(finalText);
    } catch (err) {
      if (err?.name === "AbortError") return;
      patch(`出了点问题：${err.message || "未知错误"}`);
    } finally {
      set({ isStreaming: false });
    }
  },

  /** 数字人主动说一句话（不走模型，用于到达某个阶段时的开场白） */
  narrate: (text) => {
    if (!text || get().isStreaming) return;
    set((s) => ({
      messages: [
        ...s.messages,
        { id: newId(), role: "assistant", content: text },
      ],
    }));
    get().say(text);
  },

  reset: () =>
    set({
      messages: [{ id: newId(), role: "assistant", content: GREETING }],
      isStreaming: false,
    }),
}));
