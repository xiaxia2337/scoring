import { useExperienceStore } from "../../../store/useExperienceStore";
import { useAIStore } from "../../../store/useAIStore";
import "./InfoButton.css";

const InfoButton = () => {
  const hasEntered = useAIStore((state) => state.hasEntered);
  const isInfoPanelOpen = useExperienceStore((state) => state.isInfoPanelOpen);
  const setIsInfoPanelOpen = useExperienceStore(
    (state) => state.setIsInfoPanelOpen,
  );

  // 封面阶段不显示，进入后才出现
  if (!hasEntered) return null;

  return (
    <button
      id="info-button"
      onClick={() => setIsInfoPanelOpen(!isInfoPanelOpen)}
    >
      {isInfoPanelOpen ? "关闭" : "信息"}
    </button>
  );
};

export default InfoButton;
