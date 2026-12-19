"use client";

import {useState} from "react";
import {Button} from "@/components/ui/button";

export function DescriptionEditor({
  kind,
  id,
  value,
  onSaved,
}: {
  kind: "video" | "image";
  id: string;
  value: string | null | undefined;
  onSaved?: (description: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value || "");
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="mt-2">
      {value ? <p className="whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">{value}</p> : null}
      <Button type="button" variant="outline" onClick={() => { setText(value || ""); setOpen(true); }}>
        Edit description
      </Button>
      {open ? (
        <div className="mt-2 space-y-2">
          <label className="block text-sm">
            Description
            <textarea
              className="mt-1 w-full rounded border px-2 py-1"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <Button
            type="button"
            onClick={async () => {
              setError(null);
              const response = await fetch("/api/media/description", {
                method: "PATCH",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({kind, id, description: text}),
              });
              const body = await response.json().catch(() => ({}));
              if (!response.ok) {
                setError(body?.error?.message || "Could not save description");
                return;
              }
              setOpen(false);
              onSaved?.(body?.data?.description ?? null);
            }}>
            Save description
          </Button>
        </div>
      ) : null}
    </div>
  );
}
