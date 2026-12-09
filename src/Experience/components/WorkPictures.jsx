import React, { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { TextureLoader } from "three";
import * as THREE from "three";
import { ALL_WORKS, SCENES } from "../../ai/persona";
import { useAIStore } from "../../store/useAIStore";

/**
 * 经历模块墙
 * ---------------------------------------------------------------
 * 四个季节 = 四段履历，每段在墙上钉一组纸卡：
 *   · 一张章节卡（年份 + 章节名 + 一句话）
 *   · 若干模块卡（每个模块 = 一件真实做过的事）
 * 卡片贴图由 .preview/build_wall_cards.py 用真实中文字体渲染，
 * 底色即该季墙面主色，贴在弧形墙上四角不露边。
 *
 * 交互：点模块卡 → 打开该经历详情；点章节卡 → 镜头飞过去
 */

const CARD_RADIUS = 10.72; // 墙面半径 11，略微内收避免 z-fighting

const HEAD_ASPECT = 1128 / 744;
const MODULE_ASPECT = 904 / 574;

/** 每季墙上钉什么 */
const WALL_GROUPS = [
  {
    sceneId: "winter",
    angle: Math.PI / 4,
    head: "/images/wall/winter_head.webp",
    modules: [
      { id: "w-fob-price", image: "/images/wall/winter_1.webp" },
      { id: "w-order-loop", image: "/images/wall/winter_2.webp" },
      { id: "w-turn-it", image: "/images/wall/winter_3.webp" },
    ],
  },
  {
    sceneId: "spring",
    angle: Math.PI / 4 + (Math.PI * 2) / 4,
    head: "/images/wall/spring_head.webp",
    modules: [
      { id: "s-3sys", image: "/images/wall/spring_1.webp" },
      { id: "s-demand", image: "/images/wall/spring_2.webp" },
      { id: "s-permission", image: "/images/wall/spring_3.webp" },
    ],
  },
  {
    sceneId: "summer",
    angle: Math.PI / 4 + (Math.PI * 2) / 2,
    head: "/images/wall/summer_head.webp",
    modules: [
      { id: "sum-visual", image: "/images/wall/summer_1.webp" },
      { id: "sum-inventory", image: "/images/wall/summer_2.webp" },
      { id: "sum-asset", image: "/images/wall/summer_3.webp" },
    ],
  },
  {
    sceneId: "fall",
    angle: Math.PI / 4 + (Math.PI * 2) * 0.75,
    head: "/images/wall/fall_head.webp",
    modules: [
      { id: "f-transfer", image: "/images/wall/fall_1.webp" },
      { id: "f-budget2", image: "/images/wall/fall_2.webp" },
      { id: "f-domestic", image: "/images/wall/fall_3.webp" },
      { id: "f-6sys", image: "/images/wall/fall_4.webp" },
      { id: "f-ai", image: "/images/wall/fall_5.webp" },
    ],
  },
];

/** 墙面排布参数（按场景实际包围盒定：墙面上沿约 y=7.5，下沿到地面） */
const LAYOUT = {
  headY: 6.05, // 章节卡 4.82 ~ 7.29
  row1Y: 3.72, // 第一排 2.85 ~ 4.60
  row2Y: 1.72, // 第二排 0.85 ~ 2.60
  headWidth: 3.75,
  moduleWidth: 2.75,
  gapRad: 0.365, // 同行相邻卡的角度间距
};

const Card = ({ image, width, height, angle, y, onClick }) => {
  const texture = useLoader(TextureLoader, image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const x = Math.sin(angle) * CARD_RADIUS;
  const z = Math.cos(angle) * CARD_RADIUS;

  return (
    <mesh
      position={[x, y, z]}
      rotation={[0, angle + Math.PI, 0]}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
      }}
    >
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
};

const WorkPictures = () => {
  const setActiveWork = useAIStore((s) => s.setActiveWork);
  const navigateTo = useAIStore((s) => s.navigateTo);

  const worksById = useMemo(
    () => Object.fromEntries(ALL_WORKS.map((w) => [w.id, w])),
    [],
  );
  const sceneById = useMemo(
    () => Object.fromEntries(SCENES.map((s) => [s.id, s])),
    [],
  );

  /** 一行 n 张卡时的角度偏移 */
  const rowAngles = (count) => {
    if (count === 1) return [0];
    if (count === 2) return [-LAYOUT.gapRad / 2, LAYOUT.gapRad / 2];
    return [-LAYOUT.gapRad, 0, LAYOUT.gapRad];
  };

  return (
    <group>
      {WALL_GROUPS.map((g) => {
        const headH = LAYOUT.headWidth / HEAD_ASPECT;
        const modW = LAYOUT.moduleWidth;
        const modH = modW / MODULE_ASPECT;

        // 每行最多 3 张，多的换到第二行
        const firstRow = g.modules.slice(0, 3);
        const secondRow = g.modules.slice(3);

        return (
          <group key={g.sceneId}>
            <Card
              image={g.head}
              width={LAYOUT.headWidth}
              height={headH}
              angle={g.angle}
              y={LAYOUT.headY}
              onClick={() => {
                const scene = sceneById[g.sceneId];
                if (scene) navigateTo(scene.progress);
              }}
            />

            {firstRow.map((m, i) => (
              <Card
                key={m.id}
                image={m.image}
                width={modW}
                height={modH}
                angle={g.angle + rowAngles(firstRow.length)[i]}
                y={LAYOUT.row1Y}
                onClick={() => setActiveWork(worksById[m.id] || null)}
              />
            ))}

            {secondRow.map((m, i) => (
              <Card
                key={m.id}
                image={m.image}
                width={modW}
                height={modH}
                angle={g.angle + rowAngles(secondRow.length)[i]}
                y={LAYOUT.row2Y}
                onClick={() => setActiveWork(worksById[m.id] || null)}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
};

export default WorkPictures;
