"use client";

export function OpenGalleryButton() {
  return (
    <button
      type="button"
      onClick={async () => {
        const tab = window.open("about:blank", "_blank");
        const response = await fetch("/api/gallery/pass", {method: "POST", credentials: "include"});
        const body = await response.json().catch(() => ({}));
        if (!response.ok || !body?.data?.pass || !tab) {
          tab?.close();
          return;
        }
        const form = tab.document.createElement("form");
        form.method = "POST";
        form.action = "http://127.0.0.1:3101/api/auth/creator-pass";
        const input = tab.document.createElement("input");
        input.type = "hidden";
        input.name = "pass";
        input.value = body.data.pass;
        form.appendChild(input);
        tab.document.body.appendChild(form);
        form.submit();
      }}>
      Open my gallery
    </button>
  );
}
