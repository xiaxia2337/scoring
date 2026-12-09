/**
 * Draco 解码器改为自托管（public/draco/）。
 * ---------------------------------------------------------------
 * drei 默认从 https://www.gstatic.com 拉 wasm 解码器，国内网络基本连不上，
 * 会让模型卡在加载页、3D 场景根本进不去。
 *
 * 注意：必须在任何模型组件之前执行——各个 model 文件末尾都有
 * `useGLTF.preload(...)`，它在模块求值时就发起加载并锁定了当时的 decoderPath。
 * 所以这个文件要在 main.jsx 里第一个 import。
 */
import { useGLTF } from "@react-three/drei";

useGLTF.setDecoderPath("/draco/");
