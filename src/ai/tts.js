/**
 * 语音合成（TTS）
 * ---------------------------------------------------------------
 * 用浏览器内置的 Web Speech API，零成本、零依赖、离线可用。
 * Windows 上会自动选微软的中文自然语音（如 Xiaoxiao）。
 *
 * 后续可升级为智谱 GLM 语音（服务端 TTS），音质更好，
 * 替换本文件的 speak() 实现即可，调用方不用改。
 */

let cachedVoice = null;

/** 挑一个中文语音，优先自然语音（Microsoft / Xiaoxiao） */
function pickVoice() {
  if (cachedVoice) return cachedVoice;
  const voices = window.speechSynthesis?.getVoices() || [];
  const zh = voices.filter(
    (v) => v.lang?.toLowerCase().startsWith("zh") || /chinese|中文|xiaoxiao|yunxia|yunjian/i.test(v.name),
  );
  cachedVoice =
    zh.find((v) => /xiaoxiao|yunxia|natural|neural/i.test(v.name)) ||
    zh.find((v) => v.lang === "zh-CN") ||
    zh[0] ||
    null;
  return cachedVoice;
}

// 部分浏览器语音列表是异步加载的，提前触发一次
if (typeof window !== "undefined" && window.speechSynthesis) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoice = null;
    pickVoice();
  };
}

/** 当前是否支持语音 */
export const isTTSSupported = () =>
  typeof window !== "undefined" && "speechSynthesis" in window;

/** 是否正在说话 */
export const isSpeaking = () =>
  isTTSSupported() && window.speechSynthesis.speaking;

/**
 * 朗读一段文字
 * @param {string} text 要朗读的内容
 * @param {{ onEnd?: () => void, onStart?: () => void }} callbacks
 */
export function speak(text, callbacks = {}) {
  if (!isTTSSupported() || !text) return false;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang || "zh-CN";
  utterance.rate = 1.06;
  utterance.pitch = 1.0;
  utterance.volume = 1;

  if (callbacks.onStart) utterance.onstart = callbacks.onStart;
  const done = () => callbacks.onEnd?.();
  utterance.onend = done;
  utterance.onerror = done;

  window.speechSynthesis.speak(utterance);
  return true;
}

/** 停止朗读 */
export function stopSpeaking() {
  if (!isTTSSupported()) return;
  window.speechSynthesis.cancel();
}
