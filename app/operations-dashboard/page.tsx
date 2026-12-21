"use client";

import { Suspense } from "react";
import Page from "@/pages/OperationsDashboard";

export default function RoutePage() {
  return (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  );
}
