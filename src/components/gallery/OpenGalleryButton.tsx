"use client";

import {useState} from "react";
import {Button} from "@/components/ui/button";

export function OpenGalleryButton() {
  const [message, setMessage] = useState<string | null>(null);
  const viewer = (process.env.NEXT_PUBLIC_SAIVD_VIEWER_URL || "").replace(/\/$/, "");

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        onClick={async () => {
          setMessage(null);
          if (!viewer) {
            setMessage("The gallery address is not configured");
            return;
          }
          const tab = window.open("about:blank", "_blank");
          const response = await fetch("/api/gallery/pass", {method: "POST", credentials: "include"});
          const body = await response.json().catch(() => ({}));
          if (!response.ok || !body?.data?.pass || !tab) {
            tab?.close();
            setMessage(body?.error?.message || "The gallery could not be opened");
            return;
          }
          const form = tab.document.createElement("form");
          form.method = "POST";
          form.action = `${viewer}/api/auth/creator-pass`;
          const input = tab.document.createElement("input");
          input.type = "hidden";
          input.name = "pass";
          input.value = body.data.pass;
          form.appendChild(input);
          tab.document.body.appendChild(form);
          form.submit();
        }}>
        Open my gallery
      </Button>
      {message ? <p className="text-xs text-red-600">{message}</p> : null}
    </div>
  );
}
