"use client";

import React, { Suspense } from "react";
import { CustomerGoogleAuthView } from "@/app/login/page";

export default function CustomerRegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7F2]" />}>
      <CustomerGoogleAuthView mode="register" />
    </Suspense>
  );
}
