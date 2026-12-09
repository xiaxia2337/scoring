import React, { useRef, useState, useEffect } from "react";
import { useProgress } from "@react-three/drei";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import "./LoadingScreen.css";
import { useExperienceStore } from "../../store/useExperienceStore";
import { useAIStore } from "../../store/useAIStore";

const COVER_BG = "/images/cover_papercraft.webp";

const LoadingScreen = () => {
  const { progress, active } = useProgress();
  const [maxProgress, setMaxProgress] = useState(0);
  const [coverIn, setCoverIn] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [gone, setGone] = useState(false);

  const setIsExperienceReady = useExperienceStore(
    (state) => state.setIsExperienceReady,
  );
  const enter = useAIStore((state) => state.enter);

  const coverRef = useRef(null);
  const tlRef = useRef(null);
  const trRef = useRef(null);
  const blRef = useRef(null);
  const brRef = useRef(null);

  /** 背景图提前解码，避免封面出现时闪一下白 */
  useEffect(() => {
    const img = new Image();
    img.src = COVER_BG;
  }, []);

  useEffect(() => {
    if (active && progress === 100) return;
    setMaxProgress((prev) => (progress > prev ? progress : prev));
  }, [progress, active]);

  const isLoaded = maxProgress === 100;

  /** 资源加载完成后，封面纸片从下方升起，盖住四色象限 */
  useEffect(() => {
    if (!isLoaded || revealed) return;
    const t = setTimeout(() => setCoverIn(true), 260);
    return () => clearTimeout(t);
  }, [isLoaded, revealed]);

  useGSAP(() => {
    if (!revealed) return;

    setIsExperienceReady(true);
    // 进入后才允许对话面板出现
    setTimeout(() => enter(), 900);

    const delay = 0.32;

    gsap.to(tlRef.current, {
      top: "-100%",
      left: "-100%",
      duration: 1,
      delay,
      ease: "power2.inOut",
    });
    gsap.to(trRef.current, {
      top: "-100%",
      right: "-100%",
      duration: 1,
      delay,
      ease: "power2.inOut",
    });
    gsap.to(blRef.current, {
      bottom: "-100%",
      left: "-100%",
      duration: 1,
      delay,
      ease: "power2.inOut",
    });
    gsap.to(brRef.current, {
      bottom: "-100%",
      right: "-100%",
      duration: 1,
      delay,
      ease: "power2.inOut",
      onComplete: () => setGone(true),
    });
  }, [revealed]);

  /** 兜底：动画被打断时也要把遮罩摘掉，避免封面卡在屏幕上 */
  useEffect(() => {
    if (!revealed) return;
    const t = setTimeout(() => setGone(true), 2600);
    return () => clearTimeout(t);
  }, [revealed]);

  if (gone) return null;

  return (
    <>
      <div className="loading-screen">
        <div ref={tlRef} className="quadrant quadrant--tl" />
        <div ref={trRef} className="quadrant quadrant--tr" />
        <div ref={blRef} className="quadrant quadrant--bl" />
        <div ref={brRef} className="quadrant quadrant--br" />

        {/* ---------- 加载进度（封面出现前） ---------- */}
        {!coverIn && (
          <>
            <div className="loading-bar-container">
              <div
                className="loading-bar-fill"
                style={{ width: `${maxProgress}%` }}
              />
              <div
                className="loading-bar-indicator"
                style={{
                  left: `${maxProgress}%`,
                  transform: "translate(-65px, -50%)",
                  backgroundImage: 'url("/images/head_male.webp")',
                }}
              />
            </div>
            <h1 className="title">小夏的纸艺世界</h1>
            <div className="loading-hint">
              {maxProgress < 100
                ? `正在铺纸… ${Math.floor(maxProgress)}%`
                : "准备就绪"}
            </div>
          </>
        )}

        {/* ---------- 封面 ---------- */}
        {coverIn && (
          <div
            ref={coverRef}
            className={`cover ${revealed ? "is-leaving" : ""}`}
            style={{ backgroundImage: `url("${COVER_BG}")` }}
          >
            <div className="cover-veil" />

            <div className="cover-inner">
              <div className="cover-avatar-wrap">
                <div className="cover-avatar-ring">
                  <img
                    className="cover-avatar"
                    src="/images/head_male.webp"
                    alt="小夏"
                  />
                </div>
                <span className="cover-avatar-tag">小夏 · 数字人</span>
              </div>

              <div className="cover-text">
                <span className="cover-eyebrow">
                  夏先生 · DIGITAL PORTFOLIO 2023 — 2026
                </span>
                <h1 className="cover-title">
                  数字化<span className="cover-title-accent">四年</span>
                </h1>
                <p className="cover-claim">
                  把说不清的业务问题，做成可度量、可运维的系统。
                </p>
                <p className="cover-kpis">
                  <span>
                    <b>19,000+</b> 零件主数据
                  </span>
                  <span>
                    <b>97.5%</b> 库存服务率
                  </span>
                  <span>
                    <b>6 套</b> 系统运维
                  </span>
                  <span>
                    <b>3 层</b> 指标体系
                  </span>
                </p>
                <p className="cover-desc">
                  四季对应四年：业务入场 → 系统运维 → 数据治理 → AI 与变革。
                  <br />
                  可以自己走，也可以让小夏带你看。
                </p>

                <div className="cover-actions">
                  {isLoaded ? (
                    <button
                      className="cover-enter"
                      onClick={() => setRevealed(true)}
                    >
                      进入作品集
                      <span className="cover-enter-arrow">→</span>
                    </button>
                  ) : (
                    <div className="cover-loading">
                      <span className="cover-loading-bar">
                        <i style={{ width: `${maxProgress}%` }} />
                      </span>
                      <span className="cover-loading-text">
                        {Math.floor(maxProgress)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id="torn" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.065"
              numOctaves="4"
              seed="2"
            />
            <feDisplacementMap
              in="SourceGraphic"
              scale="12"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
    </>
  );
};

export default LoadingScreen;
