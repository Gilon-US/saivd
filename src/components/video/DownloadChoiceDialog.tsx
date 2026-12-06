"use client";

import {Button} from "@/components/ui/button";
import {XIcon} from "lucide-react";

type DownloadChoiceDialogProps = {
  isOpen: boolean;
  filename: string;
  versionLabel: string;
  isPreparing?: boolean;
  onClose: () => void;
  onStandard: () => void;
  onBlurred: () => void;
};

export function DownloadChoiceDialog({
  isOpen,
  filename,
  versionLabel,
  isPreparing = false,
  onClose,
  onStandard,
  onBlurred,
}: DownloadChoiceDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-semibold">Download video</h2>
          <Button variant="ghost" size="icon" onClick={onClose} disabled={isPreparing} aria-label="Close">
            <XIcon className="h-5 w-5" />
          </Button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-gray-700 dark:text-gray-200">
            <strong>&ldquo;{filename}&rdquo;</strong>
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {versionLabel}. Choose a standard file or a blurred encrypted .saivd file.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={onClose} disabled={isPreparing}>
              Cancel
            </Button>
            <Button variant="outline" onClick={onStandard} disabled={isPreparing}>
              {isPreparing ? "Preparing…" : "Standard"}
            </Button>
            <Button onClick={onBlurred} disabled={isPreparing}>
              {isPreparing ? "Preparing…" : "Blurred encrypted"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
