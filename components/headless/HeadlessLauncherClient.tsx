"use client";

import dynamic from "next/dynamic";

// the launcher reads localStorage, the cores and Web Workers: it is rendered only in the browser
const HeadlessLauncherClient = dynamic(() => import("@/components/headless/HeadlessLauncher"), {
  ssr: false,
  loading: () => <p>Loading…</p>,
});

export default HeadlessLauncherClient;
