/**
 * useVideoUpload Hook Tests
 */

import {renderHook, act, waitFor} from "@testing-library/react";
import {useVideoUpload} from "../useVideoUpload";
import {useToast} from "../useToast";

jest.mock("../useToast", () => ({
  useToast: jest.fn(),
}));

jest.mock("@/utils/videoThumbnail", () => ({
  generateVideoThumbnail: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/video-display-aspect", () => ({
  probeDisplayAspectFromFile: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/original-media-info", () => ({
  readOriginalMediaInfoFromBlob: jest.fn().mockResolvedValue(null),
}));

global.fetch = jest.fn();

const xhrMock = {
  open: jest.fn(),
  send: jest.fn(),
  abort: jest.fn(),
  setRequestHeader: jest.fn(),
  upload: {
    addEventListener: jest.fn(),
  },
  addEventListener: jest.fn(),
  status: 200,
};

window.XMLHttpRequest = jest.fn(() => xhrMock) as unknown as typeof XMLHttpRequest;

describe("useVideoUpload Hook", () => {
  const mockToast = {toast: jest.fn()};
  const mockFile = new File(["test"], "test-video.mp4", {type: "video/mp4"});

  beforeEach(() => {
    jest.clearAllMocks();

    (useToast as jest.Mock).mockReturnValue(mockToast);

    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url === "/api/videos/upload") {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              success: true,
              data: {
                uploadUrl: "https://test-bucket.wasabisys.com",
                fields: {key: "test-key"},
                key: "uploads/user-id/test-key",
              },
            }),
        });
      }
      if (url === "/api/videos/confirm") {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              success: true,
              data: {
                id: "video-1",
                key: "uploads/user-id/test-key",
                filename: "test-video.mp4",
                originalUrl: "https://test-bucket.wasabisys.com/uploads/user-id/test-key",
                thumbnailUrl: "/placeholder-thumbnail.jpg",
              },
            }),
        });
      }
      if (typeof url === "string" && url.includes("/normalize")) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({success: true}),
        });
      }
      return Promise.reject(new Error(`Unknown URL: ${url}`));
    });

    xhrMock.addEventListener.mockImplementation((event: string, callback: () => void) => {
      if (event === "load") {
        setTimeout(() => {
          xhrMock.status = 200;
          callback();
        }, 10);
      }
    });

    xhrMock.upload.addEventListener.mockImplementation(
      (event: string, callback: (e: {lengthComputable: boolean; loaded: number; total: number}) => void) => {
        if (event === "progress") {
          setTimeout(() => {
            callback({lengthComputable: true, loaded: 50, total: 100});
          }, 5);
          setTimeout(() => {
            callback({lengthComputable: true, loaded: 100, total: 100});
          }, 10);
        }
      }
    );
  });

  it("should initialize with empty uploads state", () => {
    const {result} = renderHook(() => useVideoUpload());

    expect(result.current.uploads).toEqual({});
  });

  it("should upload a video successfully", async () => {
    const {result} = renderHook(() => useVideoUpload());

    let uploadResult;
    await act(async () => {
      uploadResult = await result.current.uploadVideo(mockFile);
    });

    expect(global.fetch).toHaveBeenCalledWith("/api/videos/upload", expect.anything());
    expect(global.fetch).toHaveBeenCalledWith("/api/videos/confirm", expect.anything());

    expect(xhrMock.open).toHaveBeenCalledWith("POST", "https://test-bucket.wasabisys.com");
    expect(xhrMock.send).toHaveBeenCalled();

    const uploadId = Object.keys(result.current.uploads)[0];
    expect(result.current.uploads[uploadId]).toBeDefined();
    expect(result.current.uploads[uploadId].progress).toBe(100);
    expect(result.current.uploads[uploadId].uploading).toBe(false);

    expect(mockToast.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Upload complete",
        variant: "success",
      })
    );

    expect(uploadResult).toEqual({
      id: "video-1",
      key: "uploads/user-id/test-key",
      filename: "test-video.mp4",
      originalUrl: "https://test-bucket.wasabisys.com/uploads/user-id/test-key",
      thumbnailUrl: "/placeholder-thumbnail.jpg",
    });
  });

  it("should handle upload errors", async () => {
    (global.fetch as jest.Mock).mockImplementationOnce(() =>
      Promise.resolve({
        ok: false,
        json: () =>
          Promise.resolve({
            success: false,
            error: {message: "Failed to get upload URL"},
          }),
      })
    );

    const {result} = renderHook(() => useVideoUpload());

    let error;
    await act(async () => {
      try {
        await result.current.uploadVideo(mockFile);
      } catch (err) {
        error = err;
      }
    });

    expect(error).toBeDefined();

    expect(mockToast.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Upload failed",
        variant: "error",
      })
    );
  });

  it("should cancel an upload", async () => {
    (global.fetch as jest.Mock).mockImplementation(
      () =>
        new Promise(() => {
          /* hang until cancelled */
        })
    );

    const {result} = renderHook(() => useVideoUpload());

    act(() => {
      void result.current.uploadVideo(mockFile);
    });

    await waitFor(() => {
      expect(Object.keys(result.current.uploads).length).toBe(1);
    });

    const uploadId = Object.keys(result.current.uploads)[0];
    const abortSpy = jest.spyOn(AbortController.prototype, "abort");

    await act(async () => {
      result.current.cancelUpload(uploadId);
    });

    expect(abortSpy).toHaveBeenCalled();
    expect(result.current.uploads[uploadId].uploading).toBe(false);
    expect(result.current.uploads[uploadId].error).toBeDefined();

    expect(mockToast.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Upload cancelled",
        variant: "info",
      })
    );

    abortSpy.mockRestore();
  });

  it("should clear an upload from state", async () => {
    const {result} = renderHook(() => useVideoUpload());

    await act(async () => {
      await result.current.uploadVideo(mockFile);
    });

    const uploadId = Object.keys(result.current.uploads)[0];
    expect(uploadId).toBeDefined();

    await act(async () => {
      result.current.clearUpload(uploadId);
    });

    expect(result.current.uploads[uploadId]).toBeUndefined();
  });
});
