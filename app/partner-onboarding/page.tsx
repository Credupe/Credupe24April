"use client";

import { Suspense } from "react";
import Page from "@/pages/PartnerOnboarding";

export default function RoutePage() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  );
}
