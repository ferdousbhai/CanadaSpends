"use client";

import { useRouter } from "next/navigation";
import { Trans } from "@lingui/react/macro";
import { ArrowLeft } from "lucide-react";

export default function BackButton() {
  const router = useRouter();

  return (
    <button
      onClick={() => router.back()}
      className="flex items-center text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
    >
      <ArrowLeft className="mr-1 h-4 w-4" />
      <Trans>Back to Results</Trans>
    </button>
  );
}
