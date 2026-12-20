import { SkillsPageStoreProvider } from "./_store";
import { SkillsPageInner } from "./SkillsPageInner";

export const SkillsPage = () => {
  return (
    <SkillsPageStoreProvider>
      <SkillsPageInner />
    </SkillsPageStoreProvider>
  );
};
