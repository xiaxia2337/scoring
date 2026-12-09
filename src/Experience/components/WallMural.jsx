import React, { useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { SCENES } from "../../ai/persona";
import { MURAL_HOTSPOTS } from "../../ai/muralHotspots";
import { useAIStore } from "../../store/useAIStore";

/**
 * 墙面经历壁画
 * ---------------------------------------------------------------
 * 不再用平面卡片贴在墙前（那样会有厚度、投影和视差，看着像悬空），
 * 而是复制一份墙面自身的三角形，把壁画纹理按 (theta, y) 重新贴上去：
 *   · 几何与墙完全一致 → 曲面、折角、镂空都对得上，不会穿帮；
 *   · 沿半径内收 30cm → 两层作用：避免与墙 z-fighting，并且让壁画盖住原场景墙上
 *     那块浮出墙面的 "About Me" 纸胶带（它比墙面凸出约 20cm，2cm 内收压不住，
 *     会横穿年份数字）；只在卡纸上露出的那枚红色图钉反而像"把卡片钉在墙上"。
 *   · 贴图只有卡片区域有不透明像素，其余 alpha=0 直接丢弃。
 *
 * 点击：用命中点的 uv 反查 MURAL_HOTSPOTS，模块卡打开经历详情，章节卡飞过去。
 */

const Y_TOP = 7.5;
const Y_BOT = 0.3;
const R_INSET = 0.3;
const HALF = Math.PI / 4; // 每季占 90°

const SEASONS = {
  winter: {
    url: "/models/Scene_1_Winter-transformed.glb",
    nodes: ["Scene_1_Winter_1_Baked"],
    center: (315 * Math.PI) / 180,
    tex: "/images/mural/winter.webp",
  },
  spring: {
    url: "/models/Scene_2_Spring-transformed.glb",
    nodes: ["Scene_2_Spring_1_Baked"],
    center: (45 * Math.PI) / 180,
    tex: "/images/mural/spring.webp",
  },
  summer: {
    url: "/models/Scene_3_Summer-transformed.glb",
    nodes: ["Scene_3_Summer_3"],
    center: (135 * Math.PI) / 180,
    tex: "/images/mural/summer.webp",
  },
  fall: {
    url: "/models/Scene_4_Fall-transformed.glb",
    nodes: ["Scene_4_Fall_1_Baked"],
    center: (225 * Math.PI) / 180,
    tex: "/images/mural/fall.webp",
  },
};

/** 复制墙面三角形并写入壁画 UV */
const buildMuralGeometry = (nodes, names, center) => {
  const pos = [];
  const uv = [];
  const v = new THREE.Vector3();
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  const localUV = (p) => {
    const r = Math.hypot(p.x, p.z);
    const theta = Math.atan2(p.z, p.x);
    let d = Math.atan2(Math.sin(theta - center), Math.cos(theta - center));
    return [(d + HALF) / (2 * HALF), (p.y - Y_BOT) / (Y_TOP - Y_BOT), r];
  };

  names.forEach((name) => {
    const obj = nodes[name];
    if (!obj || !obj.geometry) return;
    obj.updateMatrix();
    const g = obj.geometry;
    const P = g.attributes.position;
    const idx = g.index ? g.index.array : null;
    const count = idx ? idx.length : P.count;

    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx[i + k] : i + k;
        v.fromBufferAttribute(P, vi).applyMatrix4(obj.matrix);
        tri[k].copy(v);
      }
      const cy = (tri[0].y + tri[1].y + tri[2].y) / 3;
      const cr = Math.hypot(
        (tri[0].x + tri[1].x + tri[2].x) / 3,
        (tri[0].z + tri[1].z + tri[2].z) / 3,
      );
      // 只留竖墙片：法线接近水平、离房间中轴足够远
      if (cr < 9 || cy < -0.6 || cy > 7.2) continue;

      for (let k = 0; k < 3; k++) {
        const p = tri[k];
        const [u, vv, r] = localUV(p);
        const s = (r - R_INSET) / r;
        pos.push(p.x * s, p.y, p.z * s);
        uv.push(u, vv);
      }
    }
  });

  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
};

const SEASON_LIST = SCENES.reduce((m, s) => ({ ...m, [s.id]: s }), {});

const SeasonMural = ({ id }) => {
  const cfg = SEASONS[id];
  const { nodes } = useGLTF(cfg.url);
  const texture = useLoader(THREE.TextureLoader, cfg.tex);
  const setActiveWork = useAIStore((s) => s.setActiveWork);
  const navigateTo = useAIStore((s) => s.navigateTo);
  const cursorRef = useRef(false);

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  const geo = useMemo(
    () => buildMuralGeometry(nodes, cfg.nodes, cfg.center),
    [nodes, cfg.nodes, cfg.center],
  );

  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        alphaTest: 0.08,
        depthWrite: true,
        toneMapped: false,
      }),
    [texture],
  );

  /** uv -> 命中的卡片 */
  const pick = (u, v) => {
    const list = MURAL_HOTSPOTS[id] || [];
    return (
      list.find(
        (h) => u >= h.u[0] && u <= h.u[1] && v >= h.v[0] && v <= h.v[1],
      ) || null
    );
  };

  const setCursor = (on) => {
    if (cursorRef.current === on) return;
    cursorRef.current = on;
    document.body.style.cursor = on ? "pointer" : "";
  };

  if (!geo) return null;

  return (
    <mesh
      geometry={geo}
      material={material}
      onPointerMove={(e) => {
        setCursor(!!pick(e.uv.x, e.uv.y));
      }}
      onPointerOut={() => setCursor(false)}
      onClick={(e) => {
        const hit = pick(e.uv.x, e.uv.y);
        if (!hit) return;
        e.stopPropagation();
        if (hit.kind === "chapter") {
          const scene = SEASON_LIST[id];
          if (scene) navigateTo(scene.progress);
        } else {
          const work = SEASON_LIST[id]?.works?.[hit.index];
          if (work) setActiveWork({ ...work, sceneId: id });
        }
      }}
    />
  );
};

const WallMural = () => (
  <group>
    {Object.keys(SEASONS).map((id) => (
      <SeasonMural key={id} id={id} />
    ))}
  </group>
);

export default WallMural;
