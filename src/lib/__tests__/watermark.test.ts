/**
 * Watermarking Service Client Tests
 *
 * axios.create runs when the watermark module loads, so the axios mock
 * must be in place before that import.
 */

jest.mock("axios", () => {
  const actual = jest.requireActual("axios") as typeof import("axios");
  const instance = {
    post: jest.fn(),
    get: jest.fn(),
  };
  return {
    __esModule: true,
    default: {
      create: jest.fn(() => instance),
      isAxiosError: actual.isAxiosError,
    },
    isAxiosError: actual.isAxiosError,
    __mockAxiosInstance: instance,
  };
});

jest.mock("exponential-backoff", () => ({
  backOff: jest.fn((fn: () => unknown) => fn()),
}));

import axios, {AxiosError} from "axios";
import {
  requestWatermarking,
  checkWatermarkingStatus,
  generateCallbackUrl,
  parseWatermarkingError,
} from "../watermark";

const mockAxiosInstance = (
  jest.requireMock("axios") as {
    __mockAxiosInstance: {post: jest.Mock; get: jest.Mock};
  }
).__mockAxiosInstance;

function axiosError(partial: {
  message?: string;
  response?: {status: number; data: {message?: string}};
  request?: unknown;
}): AxiosError {
  const error = new Error(partial.message ?? "axios error") as AxiosError;
  error.isAxiosError = true;
  error.toJSON = () => ({});
  error.name = "AxiosError";
  if (partial.response) {
    error.response = partial.response as AxiosError["response"];
  }
  if (partial.request) {
    error.request = partial.request;
  }
  return error;
}

describe("Watermarking Service Client", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      WATERMARK_SERVICE_URL: "https://api.watermarking-service.com",
      WATERMARK_SERVICE_API_KEY: "test-api-key",
      NEXT_PUBLIC_APP_URL: "https://example.com",
    };
    mockAxiosInstance.post.mockReset();
    mockAxiosInstance.get.mockReset();
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  describe("requestWatermarking", () => {
    it("should successfully request watermarking", async () => {
      mockAxiosInstance.post.mockResolvedValueOnce({
        data: {
          jobId: "test-job-id",
          estimatedProcessingTime: 60,
        },
      });

      const result = await requestWatermarking(
        "https://example.com/video.mp4",
        "https://example.com/callback",
        {position: "center", opacity: 0.7}
      );

      expect(mockAxiosInstance.post).toHaveBeenCalledWith("/watermark", {
        videoUrl: "https://example.com/video.mp4",
        callbackUrl: "https://example.com/callback",
        options: {
          position: "center",
          opacity: 0.7,
          scale: 0.3,
        },
      });

      expect(result).toEqual({
        jobId: "test-job-id",
        estimatedProcessingTime: 60,
      });
    });

    it("should throw error for missing video URL", async () => {
      await expect(requestWatermarking("", "https://example.com/callback")).rejects.toThrow(
        "Video URL is required"
      );
    });

    it("should throw error for missing callback URL", async () => {
      await expect(requestWatermarking("https://example.com/video.mp4", "")).rejects.toThrow(
        "Callback URL is required"
      );
    });

    it("should handle authentication errors", async () => {
      mockAxiosInstance.post.mockRejectedValueOnce(
        axiosError({
          response: {
            status: 401,
            data: {message: "Invalid API key"},
          },
        })
      );

      await expect(
        requestWatermarking("https://example.com/video.mp4", "https://example.com/callback")
      ).rejects.toThrow("Authentication failed: Invalid API key");
    });

    it("should handle network errors", async () => {
      mockAxiosInstance.post.mockRejectedValueOnce(
        axiosError({
          request: {},
          message: "Network Error",
        })
      );

      await expect(
        requestWatermarking("https://example.com/video.mp4", "https://example.com/callback")
      ).rejects.toThrow("No response from watermarking service");
    });
  });

  describe("checkWatermarkingStatus", () => {
    it("should throw because the status helper is deprecated", async () => {
      await expect(checkWatermarkingStatus("test-job-id")).rejects.toThrow(
        "checkWatermarkingStatus is deprecated"
      );
    });

    it("should throw error for missing job ID", async () => {
      await expect(checkWatermarkingStatus("")).rejects.toThrow("checkWatermarkingStatus is deprecated");
    });

    it("should handle job not found errors", async () => {
      await expect(checkWatermarkingStatus("invalid-job-id")).rejects.toThrow(
        "checkWatermarkingStatus is deprecated"
      );
    });
  });

  describe("generateCallbackUrl", () => {
    it("should generate correct callback URL for new webhook endpoint", () => {
      const result = generateCallbackUrl("test-token");
      expect(result).toBe("https://example.com/api/webhooks/watermark-complete");
    });

    it("should ignore token (deprecated param)", () => {
      const result = generateCallbackUrl("any-token");
      expect(result).toBe("https://example.com/api/webhooks/watermark-complete");
    });

    it("should use default URL if environment variable is not set", () => {
      delete process.env.NEXT_PUBLIC_APP_URL;
      const result = generateCallbackUrl("test-token");
      expect(result).toBe("http://localhost:3000/api/webhooks/watermark-complete");
    });
  });

  describe("parseWatermarkingError", () => {
    it("should parse axios error with response", () => {
      const error = axiosError({
        response: {
          status: 500,
          data: {message: "Internal server error"},
        },
      });

      const result = parseWatermarkingError(error);
      expect(result).toBe("Watermarking service error (500): Internal server error");
    });

    it("should parse axios error with request but no response", () => {
      const error = axiosError({
        request: {},
        message: "Network Error",
      });

      const result = parseWatermarkingError(error);
      expect(result).toBe("No response from watermarking service");
    });

    it("should parse axios error with neither request nor response", () => {
      const error = axiosError({
        message: "Request setup error",
      });

      const result = parseWatermarkingError(error);
      expect(result).toBe("Request error: Request setup error");
    });

    it("should parse regular Error object", () => {
      const error = new Error("Test error");
      const result = parseWatermarkingError(error);
      expect(result).toBe("Test error");
    });

    it("should handle unknown error types", () => {
      const result = parseWatermarkingError(123);
      expect(result).toBe("Unknown error");
    });
  });
});

// Keep the axios import used so TypeScript retains the mocked module shape.
void axios;
