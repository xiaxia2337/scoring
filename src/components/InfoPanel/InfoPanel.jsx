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
          <span className="info-eyebrow">ABOUT · {seasonNames[season]}</span>
          <h2 className="info-box-title">关于这个作品集</h2>

          <p className="info-intro">
            这是一份以四季为轴的交互式履历。2023 年冬到 2026
            年秋，每一季对应一段数字化建设经历——从系统运维、需求承接，到权限治理与流程重构。
          </p>

          <p className="info-intro">
            右下角是小夏。可以直接向她提问，她会一边回答，一边把镜头带到对应的时间段；也可以点击上方的季节节点，或场景里的纸星星，查看具体项目。
          </p>

          <div className="info-divider" />

          <ul className="info-list">
            <li>
              <span className="info-list-key">场景</span>
              Blender 建模 + Three.js 实时渲染，相机沿曲线随滚动推进
            </li>
            <li>
              <span className="info-list-key">对话</span>
              大模型流式生成，输出结构化指令驱动镜头与讲解
            </li>
            <li>
              <span className="info-list-key">边界</span>
              只讲已有经历，不确定的内容会明确说"记不清"，不做推测性补充
            </li>
          </ul>

          <p className="info-note">
            建议使用桌面端浏览，体验更完整。
          </p>
        </div>
      </div>
    </div>
  );
};

export default InfoPanel;
