"use client";

import { useContext } from "react";
import { getTabId, getTabPanelId, tabsContext } from "./Tabs";

interface Props extends React.PropsWithChildren {
  index: number;
}

export default function TabPanel({ index, children }: Props) {
  const { currentIndex, baseId } = useContext(tabsContext);
  const isActive = index === currentIndex;

  return (
    <>
      {isActive ? (
        <div
          role="tabpanel"
          id={getTabPanelId(baseId, index)}
          aria-labelledby={getTabId(baseId, index)}
          tabIndex={0}
          // anything scrolled into view (a focused field, an opened section) stops below the sticky
          // control bar and tab bar, and below --panel-sticky-height, set by a panel with its own
          // sticky header (the Scenario tab, while it has changes that are not applied)
          className="py-4 [&_*]:scroll-mt-[calc(var(--control-bar-height)+var(--tab-bar-height)+var(--panel-sticky-height,0px)+0.75rem)]"
        >
          {children}
        </div>
      ) : null}
    </>
  );
}
