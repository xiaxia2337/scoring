import React, { useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCurveProgressStore } from "../../store/useCurveProgressStore";
import { useAIStore } from "../../store/useAIStore";
import { SCENES } from "../../ai/persona";

/**
 * 场景互动热点
 * ---------------------------------------------------------------
 * 每个季节阶段在相机路径旁挂一个"纸星星"热点，点击后弹出该阶段的
 * 下钻面板（阶段介绍 + 作品清单）。热点会轻微浮动，悬停时放大。
 */

const HOTSPOT_COLOR = "#e0603f";

function Hotspot({ scene, curve }) {
  const groupRef = useRef();
  const coreRef = useRef();
  const [hovered, setHovered] = useState(false);
  const openHotspot = useAIStore((s) => s.openHotspot);

  // 相机在 progress 处的位置，向旁边偏移，别挡在镜头正前
  const progress = scene.progress;
  const pos = curve.getPointAt(((progress % 1) + 1) % 1);
  const tangent = curve.getTangentAt(((progress % 1) + 1) % 1);
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
  const position = pos
    .clone()
    .add(side.multiplyScalar(2.0))
    .add(new THREE.Vector3(0, 1.15, 0));

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.position.y = position.y + Math.sin(t * 1.6 + progress * 9) * 0.12;
    groupRef.current.rotation.y = t * 0.9;
    const s = hovered ? 1.35 : 1;
    coreRef.current?.scale.setScalar(THREE.MathUtils.lerp(coreRef.current.scale.x, s, 0.18));
  });

  return (
    <group
      ref={groupRef}
      position={[position.x, position.y, position.z]}
      onClick={(e) => {
        e.stopPropagation();
        openHotspot(scene.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      {/* 星形热点核 */}
      <mesh ref={coreRef}>
        <octahedronGeometry args={[0.16, 0]} />
        <meshBasicMaterial color={HOTSPOT_COLOR} />
      </mesh>
      {/* 外圈光环 */}
      <mesh>
        <torusGeometry args={[0.3, 0.02, 8, 32]} />
        <meshBasicMaterial color={HOTSPOT_COLOR} transparent opacity={0.55} />
      </mesh>
      {/* 热点标签牌（纸片） */}
      <mesh position={[0, 0.42, 0]}>
        <planeGeometry args={[0.9, 0.3]} />
        <meshBasicMaterial color="#fffdf8" transparent opacity={0.94} />
      </mesh>
    </group>
  );
}

const SceneHotspots = () => {
  const curves = useCurveProgressStore((s) => s.curves);
  if (!curves?.cameraPathCurve) return null;
  return (
    <>
      {SCENES.map((scene) => (
        <Hotspot key={scene.id} scene={scene} curve={curves.cameraPathCurve} />
      ))}
    </>
  );
};

export default SceneHotspots;
