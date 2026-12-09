import { useEffect } from "react";
import "./App.css";
import Experience from "./Experience/Experience";
import Border from "./components/Border/Border";
import ZoomSlider from "./components/ZoomSlider/ZoomSlider";
import LoadingScreen from "./components/LoadingScreen/LoadingScreen";
import InfoPanel from "./components/InfoPanel/InfoPanel";
import InfoButton from "./components/Buttons/InfoButton/InfoButton";
import AIAssistant from "./components/AIAssistant/AIAssistant";
import { useExperienceStore } from "./store/useExperienceStore";

function App() {
  const isInfoPanelOpen = useExperienceStore((state) => state.isInfoPanelOpen);

  /**
   * 信息面板打开时，整个画布缩到左侧，给右侧文字让位。
   * 用 body class + CSS 过渡实现：比 GSAP 操作 canvas 内联样式可靠，
   * 不会被 R3F 的 style 同步冲掉。
   */
  useEffect(() => {
    document.body.classList.toggle("info-open", isInfoPanelOpen);
    return () => document.body.classList.remove("info-open");
  }, [isInfoPanelOpen]);

  return (
    <>
      <LoadingScreen />
      <InfoPanel />
      <InfoButton />
      <ZoomSlider />
      <Border />
      <Experience />
      <AIAssistant />
    </>
  );
}

export default App;
