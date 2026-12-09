import React from "react";
import "./InfoPanel.css";
import { useCurveProgressStore } from "../../store/useCurveProgressStore";
import { useAIStore } from "../../store/useAIStore";

const progressMoveRanges = {
  winter: { start: 0, end: 0.235 },
  spring: { start: 0.235, end: 0.49 },
  summer: { start: 0.49, end: 0.74 },
  fall: { start: 0.74, end: 1 },
};

const seasonImages = {
  winter: "/images/blue.webp",
  spring: "/images/green.webp",
  summer: "/images/orange.webp",
  fall: "/images/red.webp",
};

const seasonNames = {
  winter: "2023 · 冬",
  spring: "2024 · 春",
  summer: "2025 · 夏",
  fall: "2026 · 秋",
};

const getSeason = (scrollProgress) => {
  for (const [season, range] of Object.entries(progressMoveRanges)) {
    if (scrollProgress >= range.start && scrollProgress <= range.end) {
      return season;
    }
  }
  return "winter";
};

const InfoPanel = () => {
  const scrollProgress = useCurveProgressStore((state) => state.scrollProgress);
  const hasEntered = useAIStore((state) => state.hasEntered);
  const season = getSeason(scrollProgress);

  // 封面阶段不渲染，避免压在封面上
  if (!hasEntered) return null;

  return (
    <div
      className="info-panel"
      style={{ backgroundImage: `url(${seasonImages[season]})` }}
    >
      <div className="info-box">
        <div className="info-box-content">
          <span className="info-eyebrow">PORTFOLIO · {seasonNames[season]}</span>
          <h2 className="info-box-title">夏先生 · 数字化推进</h2>

          <p className="info-claim">
            把说不清的业务问题，做成可度量、可运维的系统。
          </p>

          <div className="info-kpis">
            <div>
              <b>19,000+</b>
              <span>零件主数据统一入库</span>
            </div>
            <div>
              <b>97.5%</b>
              <span>库存服务率</span>
            </div>
            <div>
              <b>6 套</b>
              <span>系统运维矩阵</span>
            </div>
            <div>
              <b>3 层</b>
              <span>采用率／效率／价值</span>
            </div>
          </div>

          <div className="info-divider" />

          <ul className="info-list">
            <li>
              <span className="info-list-key">运维</span>
              三套系统并行到六套系统矩阵，故障、需求、权限三条线全部台账化
            </li>
            <li>
              <span className="info-list-key">数据</span>
              从排队等报表，到 FINEBI／ABI 自助分析，指标一次定义、多处复用
            </li>
            <li>
              <span className="info-list-key">AI</span>
              没有前端基础也能端到端交付——这个 3D 站点就是自研产物
            </li>
          </ul>

          <p className="info-note">
            滚动看四季 · 点纸星星看项目 · 或直接问小夏
          </p>
        </div>
      </div>
    </div>
  );
};

export default InfoPanel;
