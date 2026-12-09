import React, { useEffect, useRef, useState } from "react";
import "./AIAssistant.css";
import { useAIStore } from "../../store/useAIStore";
import { useCurveProgressStore } from "../../store/useCurveProgressStore";
import { useExperienceStore } from "../../store/useExperienceStore";
import { PERSONA, SCENES, getSceneByProgress } from "../../ai/persona";

const QUICK_ASKS = ["你做过什么？", "你会些什么？", "带我去看看"];

/** 面板尺寸记忆 */
const SIZE_KEY = "xia-panel-size-v2";
const DEFAULT_SIZE = { w: 420, h: 620 };
const loadSize = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(SIZE_KEY) || "null");
    if (raw && raw.w >= 360 && raw.h >= 400) return raw;
  } catch {
    /* 无痕模式等场景忽略 */
  }
  return DEFAULT_SIZE;
};

const AIAssistant = () => {
  const hasEntered = useAIStore((s) => s.hasEntered);
  const isOpen = useAIStore((s) => s.isOpen);
  const toggle = useAIStore((s) => s.toggle);
  const close = useAIStore((s) => s.close);
  const messages = useAIStore((s) => s.messages);
  const isStreaming = useAIStore((s) => s.isStreaming);
  const isTalking = useAIStore((s) => s.isTalking);
  const voiceEnabled = useAIStore((s) => s.voiceEnabled);
  const toggleVoice = useAIStore((s) => s.toggleVoice);
  const isNavigating = useAIStore((s) => s.isNavigating);
  const send = useAIStore((s) => s.send);
  const goToScene = useAIStore((s) => s.goToScene);
  const activeHotspot = useAIStore((s) => s.activeHotspot);
  const closeHotspot = useAIStore((s) => s.closeHotspot);
  const progress = useCurveProgressStore((s) => s.scrollProgress);
  /** 信息面板打开时让出整块画面，避免互相遮挡 */
  const isInfoPanelOpen = useExperienceStore((s) => s.isInfoPanelOpen);

  const [draft, setDraft] = useState("");
  /** 详情弹窗与 3D 墙面共用同一份状态：墙上点纸卡也能直接弹详情 */
  const activeWork = useAIStore((s) => s.activeWork);
  const setActiveWork = useAIStore((s) => s.setActiveWork);
  const [size, setSize] = useState(loadSize);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const narrate = useAIStore((s) => s.narrate);
  const lastSceneRef = useRef(null);
  const narratedAtRef = useRef(0);

  /**
   * 拖拽左上角调整面板大小。
   * 面板锚定右下角，所以往左上拖 = 变大，符合直觉。
   */
  const startResize = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startW = size.w;
    const startH = size.h;

    const onMove = (ev) => {
      const maxW = Math.min(820, window.innerWidth - 48);
      const maxH = window.innerHeight - 48;
      const w = Math.min(maxW, Math.max(320, startW - (ev.clientX - startX)));
      const h = Math.min(maxH, Math.max(360, startH - (ev.clientY - startY)));
      setSize({ w, h });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      setSize((s) => {
        try {
          localStorage.setItem(SIZE_KEY, JSON.stringify(s));
        } catch {
          /* ignore */
        }
        return s;
      });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const scene = getSceneByProgress(progress);
  const hotspotScene = activeHotspot
    ? SCENES.find((s) => s.id === activeHotspot)
    : null;

  /** 是否开口状态（流式生成中，或语音正在朗读） */
  const speaking = isStreaming || isTalking;

  /**
   * 到达新阶段时的主动讲解：
   * 导航结束（或用户自己滚过去）后，小夏主动说该阶段的开场白。
   * 不走模型，本地直接说，响应零延迟。
   */
  useEffect(() => {
    if (!isOpen || isNavigating || isStreaming) return;
    const id = scene.id;
    if (lastSceneRef.current === id) return;
    const isFirst = lastSceneRef.current === null;
    lastSceneRef.current = id;
    if (isFirst) return; // 打开面板的瞬间不主动讲，避免和问候语叠加
    const now = Date.now();
    if (now - narratedAtRef.current < 5000) return;
    const s = SCENES.find((x) => x.id === id);
    if (s?.arrivalLine) {
      narratedAtRef.current = now;
      narrate(s.arrivalLine);
    }
  }, [isOpen, isNavigating, isStreaming, scene.id, narrate]);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const submit = (text) => {
    const value = (text ?? draft).trim();
    if (!value) return;
    send(value);
    setDraft("");
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  // 封面阶段不渲染任何对话 UI，点「进入」后才出现；信息面板打开时暂时让位
  if (!hasEntered || isInfoPanelOpen) return null;

  return (
    <div className="ai-root">
      {isOpen && (
        <div
          className="ai-panel"
          style={{ width: `${size.w}px`, height: `${size.h}px` }}
        >
          <button
            className="ai-resize"
            onPointerDown={startResize}
            onMouseDown={startResize}
            aria-label="调整面板大小"
            title="拖动调整大小"
          />
          <div className="ai-head">
            <img
              className="ai-head-avatar"
              src={
                speaking
                  ? "/images/head_male_smile.webp"
                  : "/images/head_male.webp"
              }
              alt={PERSONA.name}
            />
            <div className="ai-head-text">
              <div className="ai-head-name">{PERSONA.name}</div>
              <div className="ai-head-sub">
                {isNavigating
                  ? `正在带你过去… ${Math.round(progress * 100)}%`
                  : `在「${scene.label}·${scene.chapter}」 · ${Math.round(
                      progress * 100,
                    )}%`}
              </div>
            </div>
            <button
              className={`ai-voice ${voiceEnabled ? "is-on" : ""}`}
              onClick={toggleVoice}
              aria-label={voiceEnabled ? "关闭语音" : "开启语音"}
              title={voiceEnabled ? "小夏会说话（点击关闭）" : "语音已关闭（点击开启）"}
            >
              {voiceEnabled ? "🔊" : "🔇"}
            </button>
            <button className="ai-close" onClick={close} aria-label="收起">
              ×
            </button>
          </div>

          {/* 时间线导航：四个阶段，点击带路 */}
          <div className="ai-timeline">
            <div className="ai-timeline-track" />
            {SCENES.map((s) => (
              <button
                key={s.id}
                className={`ai-tl-node ${s.id === scene.id ? "is-active" : ""}`}
                onClick={() => goToScene(s.id)}
                title={`${s.label}·${s.chapter} — ${s.summary}`}
              >
                <span className="ai-tl-dot" />
                <span className="ai-tl-label">{s.label}</span>
                <span className="ai-tl-period">{s.period}</span>
              </button>
            ))}
          </div>

          {/* 当前阶段的作品卡片 */}
          <div className="ai-works">
            {scene.works.map((w) => (
              <button
                key={w.id}
                className="ai-work-card"
                onClick={() => setActiveWork(w)}
              >
                <span className="ai-work-year">{w.year}</span>
                <span className="ai-work-title">{w.title}</span>
                <span className="ai-work-oneliner">{w.oneLiner}</span>
              </button>
            ))}
          </div>

          <div className="ai-list" ref={listRef}>
            {messages.map((m) => (
              <div key={m.id} className={`ai-msg ai-msg--${m.role}`}>
                {m.content ? (
                  <span>{m.content}</span>
                ) : (
                  <span className="ai-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </div>
            ))}
          </div>

          {messages.length <= 1 && (
            <div className="ai-quick">
              {QUICK_ASKS.map((q) => (
                <button key={q} onClick={() => submit(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}

          <div className="ai-input-row">
            <input
              ref={inputRef}
              className="ai-input"
              value={draft}
              placeholder="问点什么，或者让我带你走"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={isStreaming}
            />
            <button
              className="ai-send"
              onClick={() => submit()}
              disabled={isStreaming || !draft.trim()}
            >
              发送
            </button>
          </div>
        </div>
      )}

      {/* 热点下钻面板：点 3D 场景里的纸星星后弹出 */}
      {hotspotScene && (
        <div className="ai-work-modal" onClick={closeHotspot}>
          <div
            className="ai-work-modal-card ai-hotspot-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ai-work-modal-year">
              {hotspotScene.period} · {hotspotScene.chapter}
            </div>
            <div className="ai-work-modal-title">{hotspotScene.label}</div>
            <div className="ai-hotspot-intro">{hotspotScene.intro}</div>
            <div className="ai-hotspot-works">
              {hotspotScene.works.map((w) => (
                <button
                  key={w.id}
                  className="ai-hotspot-work"
                  onClick={() => {
                    setActiveWork(w);
                    closeHotspot();
                  }}
                >
                  <span className="ai-work-year">{w.year}</span>
                  <span className="ai-hotspot-work-title">{w.title}</span>
                  <span className="ai-work-oneliner">{w.oneLiner}</span>
                </button>
              ))}
            </div>
            <div className="ai-work-modal-actions">
              <button
                className="ai-work-modal-goto"
                onClick={() => {
                  goToScene(hotspotScene.id);
                  closeHotspot();
                }}
              >
                带我去这个时期
              </button>
              <button
                className="ai-work-modal-close"
                onClick={closeHotspot}
              >
                关上
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 作品详情弹窗 */}
      {activeWork && (
        <div className="ai-work-modal" onClick={() => setActiveWork(null)}>
          <div
            className="ai-work-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ai-work-modal-year">{activeWork.year}</div>
            <div className="ai-work-modal-title">{activeWork.title}</div>

            {activeWork.problem ? (
              <div className="ai-work-modal-body">
                <div className="ai-work-row">
                  <span className="ai-work-row-key">当时的问题</span>
                  <p className="ai-work-row-text">{activeWork.problem}</p>
                </div>
                <div className="ai-work-row">
                  <span className="ai-work-row-key">做了什么</span>
                  <p className="ai-work-row-text">{activeWork.action}</p>
                </div>
                <div className="ai-work-row ai-work-row--result">
                  <span className="ai-work-row-key">结果</span>
                  <p className="ai-work-row-text">{activeWork.result}</p>
                </div>
                <div className="ai-work-row ai-work-row--learn">
                  <span className="ai-work-row-key">沉淀</span>
                  <p className="ai-work-row-text">{activeWork.learn}</p>
                </div>
              </div>
            ) : (
              <div className="ai-work-modal-detail">{activeWork.detail}</div>
            )}
            <div className="ai-work-modal-tags">
              {activeWork.tags.map((t) => (
                <span key={t} className="ai-work-tag">
                  {t}
                </span>
              ))}
            </div>
            <div className="ai-work-modal-actions">
              <button
                className="ai-work-modal-goto"
                onClick={() => {
                  const s = SCENES.find((x) =>
                    x.works.some((w) => w.id === activeWork.id),
                  );
                  if (s) goToScene(s.id);
                  setActiveWork(null);
                }}
              >
                带我去那个时期
              </button>
              <button
                className="ai-work-modal-goto ai-work-modal-goto--ghost"
                onClick={() => {
                  send(`详细讲讲「${activeWork.title}」`);
                  setActiveWork(null);
                }}
              >
                让小夏讲这件
              </button>
              <button
                className="ai-work-modal-close"
                onClick={() => setActiveWork(null)}
              >
                关上
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        className={`ai-fab ${isOpen ? "is-open" : ""} ${
          speaking ? "is-talking" : ""
        }`}
        onClick={toggle}
        aria-label={isOpen ? "收起对话" : "和小夏聊聊"}
      >
        <img src="/images/head_male.webp" alt="" />
        {!isOpen && <span className="ai-fab-dot" />}
      </button>
    </div>
  );
};

export default AIAssistant;
