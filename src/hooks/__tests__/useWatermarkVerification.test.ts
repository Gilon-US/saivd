import {act, renderHook, waitFor} from "@testing-library/react";
import {useWatermarkVerification} from "../useWatermarkVerification";

jest.mock("../../lib/wasm-watermark-verification-client", () => ({
  getFrameYFromWasm: jest.fn(),
  getFrameYuvFromWasm: jest.fn(),
  getWasmVideoTrackInfo: jest.fn(),
  ensureWasmVerificationSession: jest.fn(),
  disposeWasmVerificationSession: jest.fn(),
  prewarmWasmVerificationSession: jest.fn(),
  scheduleDisposeWasmVerificationSession: jest.fn(),
}));

jest.mock("../../lib/watermark-verification", () => ({
  decodeNumericUserIdDiagnosticsFromLuma: jest.fn(),
  decodeAndVerifyFrameFromLuma: jest.fn(),
  fetchPublicKeyPem: jest.fn(),
  importPublicKeyFromPem: jest.fn(),
}));

jest.mock("../../lib/watermark-v3", () => ({
  readFrameV3: jest.fn(),
  isV3Reading: (r: {userIdUv: number | null} | null) => r !== null && r.userIdUv !== null,
  verifyV3Signature: jest.fn(),
}));

import {
  ensureWasmVerificationSession,
  getFrameYFromWasm,
  getFrameYuvFromWasm,
  getWasmVideoTrackInfo,
  prewarmWasmVerificationSession,
} from "../../lib/wasm-watermark-verification-client";
import {
  decodeNumericUserIdDiagnosticsFromLuma,
  fetchPublicKeyPem,
  importPublicKeyFromPem,
} from "../../lib/watermark-verification";
import {readFrameV3, verifyV3Signature} from "../../lib/watermark-v3";
import {clearCreatorExistsCache} from "../../lib/creator-exists";

const mockedGetFrameYuvFromWasm = getFrameYuvFromWasm as jest.MockedFunction<typeof getFrameYuvFromWasm>;
const mockedReadFrameV3 = readFrameV3 as jest.MockedFunction<typeof readFrameV3>;
const mockedVerifyV3Signature = verifyV3Signature as jest.MockedFunction<typeof verifyV3Signature>;
const mockedImportPublicKeyFromPem = importPublicKeyFromPem as jest.MockedFunction<typeof importPublicKeyFromPem>;
const mockedEnsureWasmVerificationSession =
  ensureWasmVerificationSession as jest.MockedFunction<typeof ensureWasmVerificationSession>;
const mockedPrewarmWasmVerificationSession =
  prewarmWasmVerificationSession as jest.MockedFunction<typeof prewarmWasmVerificationSession>;
const mockedDecodeDiagnostics = decodeNumericUserIdDiagnosticsFromLuma as jest.MockedFunction<
  typeof decodeNumericUserIdDiagnosticsFromLuma
>;
const mockedFetchPublicKeyPem = fetchPublicKeyPem as jest.MockedFunction<typeof fetchPublicKeyPem>;

function mockFrameCaptureSuccess() {
  mockedGetFrameYuvFromWasm.mockResolvedValue({
    y: new Uint8Array(16),
    u: new Uint8Array(4),
    v: new Uint8Array(4),
    width: 4,
    height: 4,
  });
}

async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("useWatermarkVerification bootstrap 3-frame consensus", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearCreatorExistsCache();
    mockedPrewarmWasmVerificationSession.mockResolvedValue();
    mockedEnsureWasmVerificationSession.mockResolvedValue({
      nbSamples: 100,
      width: 4,
      height: 4,
      keyframes: [{index: 0, time: 0}],
    });
    mockFrameCaptureSuccess();
    mockedReadFrameV3.mockReturnValue(null); // not a v3 frame: the v2 path runs
    mockedFetchPublicKeyPem.mockResolvedValue("-----BEGIN PUBLIC KEY-----\nx\n-----END PUBLIC KEY-----");
    mockedImportPublicKeyFromPem.mockResolvedValue({} as CryptoKey);
  });

  it("verifies when at least two frames vote same numericUserId", async () => {
    mockedDecodeDiagnostics
      .mockReturnValueOnce({
        numericUserId: 123456789,
        bestScore: 3,
        bestShift: 0,
        repsUsed: 4,
        rightSideLength: 60,
        validDigits: true,
      })
      .mockReturnValueOnce({
        numericUserId: 123456789,
        bestScore: 1,
        bestShift: 0,
        repsUsed: 4,
        rightSideLength: 60,
        validDigits: true,
      })
      .mockReturnValueOnce({
        numericUserId: 987654321,
        bestScore: 0,
        bestShift: 0,
        repsUsed: 4,
        rightSideLength: 60,
        validDigits: true,
      });

    const onVerificationComplete = jest.fn();
    const videoRef = {current: null} as React.RefObject<HTMLVideoElement | null>;
    const {result} = renderHook(() =>
      useWatermarkVerification(videoRef, "https://example.com/video.mp4", {
        enabled: true,
        onVerificationComplete,
      })
    );

    await flushAsync();

    expect(result.current.status).toBe("verified");
    expect(result.current.verifiedUserId).toBe("123456789");
    expect(onVerificationComplete).toHaveBeenCalledWith("verified", "123456789");
  });

  it("verifies single-vote winner only when strong confidence threshold is met", async () => {
    mockedDecodeDiagnostics
      .mockReturnValueOnce({
        numericUserId: 111111111,
        bestScore: 2,
        bestShift: 0,
        repsUsed: 4,
        rightSideLength: 60,
        validDigits: true,
      })
      .mockReturnValueOnce({
        numericUserId: 222222222,
        bestScore: 0,
        bestShift: 0,
        repsUsed: 4,
        rightSideLength: 60,
        validDigits: true,
      })
      .mockReturnValueOnce({
        numericUserId: 333333333,
        bestScore: 4,
        bestShift: 0,
        repsUsed: 4,
        rightSideLength: 60,
        validDigits: true,
      });

    const onVerificationComplete = jest.fn();
    const videoRef = {current: null} as React.RefObject<HTMLVideoElement | null>;
    const {result} = renderHook(() =>
      useWatermarkVerification(videoRef, "https://example.com/video.mp4", {
        enabled: true,
        onVerificationComplete,
      })
    );

    await flushAsync();

    expect(result.current.status).toBe("verified");
    expect(result.current.verifiedUserId).toBe("222222222");
    expect(onVerificationComplete).toHaveBeenCalledWith("verified", "222222222");
  });

  it("fails when no consensus and no strong single-frame candidate", async () => {
    mockedDecodeDiagnostics
      .mockReturnValueOnce({
        numericUserId: 444444444,
        bestScore: 1,
        bestShift: 0,
        repsUsed: 4,
        rightSideLength: 60,
        validDigits: true,
      })
      .mockReturnValueOnce({
        numericUserId: null,
        bestScore: Number.POSITIVE_INFINITY,
        bestShift: 0,
        repsUsed: 0,
        rightSideLength: 0,
        validDigits: false,
      })
      .mockReturnValueOnce({
        numericUserId: null,
        bestScore: Number.POSITIVE_INFINITY,
        bestShift: 0,
        repsUsed: 0,
        rightSideLength: 0,
        validDigits: false,
      });

    const onVerificationComplete = jest.fn();
    const videoRef = {current: null} as React.RefObject<HTMLVideoElement | null>;
    const {result} = renderHook(() =>
      useWatermarkVerification(videoRef, "https://example.com/video.mp4", {
        enabled: true,
        onVerificationComplete,
      })
    );

    await flushAsync();

    expect(result.current.status).toBe("failed");
    expect(result.current.verifiedUserId).toBeNull();
    expect(onVerificationComplete).toHaveBeenCalledWith("failed", null);
  });

  it("starts verification again when the playback URL changes", async () => {
    mockedDecodeDiagnostics.mockReturnValue({
      numericUserId: 123456789,
      bestScore: 3,
      bestShift: 0,
      repsUsed: 4,
      rightSideLength: 60,
      validDigits: true,
    });

    const phases: string[] = [];
    const videoRef = {current: null} as React.RefObject<HTMLVideoElement | null>;
    const {rerender} = renderHook(
      ({url}: {url: string}) =>
        useWatermarkVerification(videoRef, url, {
          enabled: true,
          onVerificationProgress: (progress) => {
            phases.push(progress.phase);
          },
        }),
      {initialProps: {url: "https://example.com/a.mp4"}},
    );

    await flushAsync();
    rerender({url: "https://example.com/b.mp4"});
    await flushAsync();

    expect(mockedEnsureWasmVerificationSession).toHaveBeenCalledWith("https://example.com/b.mp4");
    const secondPrewarm = phases.lastIndexOf("prewarm");
    expect(phases.slice(secondPrewarm + 1)).toEqual(expect.arrayContaining(["session_init"]));
  });

  it("fails when the watermark cannot be read (no owner fallback)", async () => {
    mockedDecodeDiagnostics.mockReturnValue({
      numericUserId: null,
      bestScore: Number.POSITIVE_INFINITY,
      bestShift: 0,
      repsUsed: 0,
      rightSideLength: 0,
      validDigits: false,
    });

    const onVerificationComplete = jest.fn();
    const videoRef = {current: null} as React.RefObject<HTMLVideoElement | null>;
    const {result} = renderHook(() =>
      useWatermarkVerification(videoRef, "https://example.com/video.mp4", {
        enabled: true,
        onVerificationComplete,
      })
    );

    await flushAsync();

    expect(result.current.status).toBe("failed");
    expect(result.current.verdict?.reason).toBe("not_authentic");
    expect(onVerificationComplete).toHaveBeenCalledWith("failed", null);
  });
});

describe("useWatermarkVerification v3 bootstrap", () => {
  const v3Reading = {
    layout: {} as never,
    userId: 123456789,
    userIdY: 123456789,
    userIdUv: 123456789,
    signature: new Uint8Array(256),
    codewords: new Uint8Array(288),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    clearCreatorExistsCache();
    mockedPrewarmWasmVerificationSession.mockResolvedValue();
    mockedEnsureWasmVerificationSession.mockResolvedValue({
      nbSamples: 151,
      width: 854,
      height: 480,
      keyframes: [{index: 0, time: 0}],
    });
    mockFrameCaptureSuccess();
    mockedFetchPublicKeyPem.mockResolvedValue("-----BEGIN PUBLIC KEY-----\nx\n-----END PUBLIC KEY-----");
    mockedImportPublicKeyFromPem.mockResolvedValue({} as CryptoKey);
  });

  it("uses the U/V user id, reports v3, and signs over the sample count", async () => {
    mockedReadFrameV3.mockReturnValue(v3Reading);
    mockedVerifyV3Signature.mockResolvedValue(true);
    const onVerificationComplete = jest.fn();
    const videoRef = {current: null} as React.RefObject<HTMLVideoElement | null>;
    const {result} = renderHook(() =>
      useWatermarkVerification(videoRef, "https://example.com/v3.mp4", {enabled: true, onVerificationComplete})
    );

    await flushAsync();
    await flushAsync();

    expect(result.current.status).toBe("verified");
    expect(result.current.watermarkFormat).toBe("v3");
    expect(result.current.verifiedUserId).toBe("123456789");
    expect(onVerificationComplete).toHaveBeenCalledWith("verified", "123456789");
    expect(mockedVerifyV3Signature).toHaveBeenCalledWith(expect.anything(), v3Reading.signature, 151, 123456789);
    expect(mockedDecodeDiagnostics).not.toHaveBeenCalled();
  });

  it("fails when the bootstrap-frame signature does not verify", async () => {
    mockedReadFrameV3.mockReturnValue(v3Reading);
    mockedVerifyV3Signature.mockResolvedValue(false);
    const videoRef = {current: null} as React.RefObject<HTMLVideoElement | null>;
    const {result} = renderHook(() =>
      useWatermarkVerification(videoRef, "https://example.com/v3b.mp4", {enabled: true})
    );

    await flushAsync();
    await flushAsync();

    expect(result.current.status).toBe("failed");
    expect(result.current.verdict?.reason).toBe("modified_copy");
  });
});

describe("useWatermarkVerification keyframe queue sampling", () => {
  /** Every frame a keyframe (every-frame watermarking, N=1): 60 frames at 30 fps. */
  const DENSE_KEYFRAMES = Array.from({length: 60}, (_, i) => ({index: i, time: i / 30}));

  function fakeVideoRef() {
    const video = {
      paused: false,
      ended: false,
      seeking: false,
      readyState: 4,
      currentTime: 0,
      pause: jest.fn(),
      play: jest.fn().mockResolvedValue(undefined),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      requestVideoFrameCallback: jest.fn(() => 1),
      cancelVideoFrameCallback: jest.fn(),
    };
    const present = (t: number) => {
      video.currentTime = t;
      const cb = (video.requestVideoFrameCallback as jest.Mock).mock.calls.at(-1)?.[0];
      if (typeof cb === "function") cb(0, {mediaTime: t});
    };
    return {
      video,
      present,
      ref: {current: video as unknown as HTMLVideoElement} as React.RefObject<HTMLVideoElement | null>,
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    clearCreatorExistsCache();
    mockedPrewarmWasmVerificationSession.mockResolvedValue();
    const info = {nbSamples: 60, width: 854, height: 480, keyframes: DENSE_KEYFRAMES};
    mockedEnsureWasmVerificationSession.mockResolvedValue(info);
    (getWasmVideoTrackInfo as jest.Mock).mockResolvedValue(info);
    mockFrameCaptureSuccess();
    mockedFetchPublicKeyPem.mockResolvedValue("-----BEGIN PUBLIC KEY-----\nx\n-----END PUBLIC KEY-----");
    mockedImportPublicKeyFromPem.mockResolvedValue({} as CryptoKey);
    mockedVerifyV3Signature.mockResolvedValue(true);
  });

  it("v3: checks one random keyframe per 0.5 s window when every frame is a keyframe", async () => {
    mockedReadFrameV3.mockReturnValue({
      layout: {} as never,
      userId: 123456789,
      userIdY: 123456789,
      userIdUv: 123456789,
      signature: new Uint8Array(256),
      codewords: new Uint8Array(288),
    });
    const {ref, video} = fakeVideoRef();
    const {result} = renderHook(() =>
      useWatermarkVerification(ref, "https://example.com/v3-dense.mp4", {enabled: true})
    );
    // bootstrap decodes frame 0; the queue then checks frames 1..59 (t < 2 s) = windows 0..3
    await waitFor(() => expect(mockedGetFrameYuvFromWasm).toHaveBeenCalledTimes(5));
    for (let i = 0; i < 5; i++) await flushAsync();
    const ongoing = mockedGetFrameYuvFromWasm.mock.calls.map(([, i]) => i).slice(1);
    expect(ongoing).toHaveLength(4);
    expect(ongoing.map((i) => Math.floor(i / 15))).toEqual([0, 1, 2, 3]);
    expect(result.current.status).toBe("verified");
    expect(result.current.watermarkFormat).toBe("v3");
    expect(video.pause).not.toHaveBeenCalled();
  });

  it("v2: still checks every keyframe", async () => {
    mockedReadFrameV3.mockReturnValue(null);
    mockedDecodeDiagnostics.mockReturnValue({
      numericUserId: 123456789,
      bestScore: 0,
      bestShift: 0,
      repsUsed: 4,
      rightSideLength: 60,
      validDigits: true,
    });
    (getFrameYFromWasm as jest.Mock).mockResolvedValue({yPlane: new Uint8Array(16), width: 4, height: 4});
    const {ref} = fakeVideoRef();
    const {result} = renderHook(() =>
      useWatermarkVerification(ref, "https://example.com/v2-dense.mp4", {enabled: true})
    );
    await waitFor(() => expect(getFrameYFromWasm).toHaveBeenCalledWith("https://example.com/v2-dense.mp4", 59));
    await flushAsync();
    const checked = (getFrameYFromWasm as jest.Mock).mock.calls.map(([, i]) => i);
    expect(checked).toEqual(Array.from({length: 59}, (_, i) => i + 1));
    expect(result.current.watermarkFormat).toBe("v2");
  });

  const v3DenseReading = {
    layout: {} as never,
    userId: 123456789,
    userIdY: 123456789,
    userIdUv: 123456789,
    signature: new Uint8Array(256),
    codewords: new Uint8Array(288),
  };

  const yuvOk = {
    y: new Uint8Array(16),
    u: new Uint8Array(4),
    v: new Uint8Array(4),
    width: 4,
    height: 4,
  };

  it("Stage 5b (a): V3 recovers after undecodable keyframes then verifies", async () => {
    mockedReadFrameV3.mockReturnValue(v3DenseReading);
    let decodeFailsLeft = 3;
    mockedGetFrameYuvFromWasm.mockImplementation(async (_url, index) => {
      if (index <= 2) return yuvOk as never; // bootstrap
      if (decodeFailsLeft > 0) {
        decodeFailsLeft -= 1;
        return null as never;
      }
      return yuvOk as never;
    });
    const {ref, video} = fakeVideoRef();
    const {result} = renderHook(() =>
      useWatermarkVerification(ref, "https://example.com/v3-retry.mp4", {enabled: true})
    );
    await waitFor(() => expect(result.current.status).toBe("verified"), {timeout: 8000});
    await waitFor(() => expect(mockedGetFrameYuvFromWasm.mock.calls.length).toBeGreaterThan(5), {
      timeout: 8000,
    });
    expect(result.current.status).toBe("verified");
    expect(result.current.verdict?.reason).not.toBe("modified_copy");
    expect(video.pause).not.toHaveBeenCalled();
  });

  it("Stage 5b (b): a decoded keyframe with a bad signature blocks (modified_copy)", async () => {
    mockedReadFrameV3.mockReturnValue(v3DenseReading);
    mockedVerifyV3Signature
      .mockResolvedValueOnce(true) // bootstrap
      .mockResolvedValue(false); // keyframes
    const {ref, video} = fakeVideoRef();
    const {result} = renderHook(() =>
      useWatermarkVerification(ref, "https://example.com/v3-tampered.mp4", {enabled: true})
    );
    await waitFor(() => expect(result.current.status).toBe("failed"));
    expect(result.current.verdict?.reason).toBe("modified_copy");
    expect(video.pause).toHaveBeenCalled();
  });

  it("Stage 5b (c): decode errors for 30s of playback → Checking… then verifies", async () => {
    jest.useFakeTimers();
    try {
      mockedReadFrameV3.mockReturnValue(v3DenseReading);
      let allowDecode = false;
      mockedGetFrameYuvFromWasm.mockImplementation(async (_url, index) => {
        if (index <= 2) return yuvOk as never;
        return (allowDecode ? yuvOk : null) as never;
      });
      const {ref, video, present} = fakeVideoRef();
      const {result} = renderHook(() =>
        useWatermarkVerification(ref, "https://example.com/v3-stall.mp4", {enabled: true})
      );
      for (let i = 0; i < 30 && result.current.status !== "verified"; i++) await flushAsync();
      expect(result.current.status).toBe("verified");
      present(1);
      // Tick the deadline interval through ≥30s of playing time while decodes fail.
      await act(async () => {
        for (let i = 0; i < 140; i++) {
          jest.advanceTimersByTime(250);
          await Promise.resolve();
        }
      });
      expect(result.current.checkingPause).toBe(true);
      expect(result.current.status).toBe("verified");
      expect(video.pause).toHaveBeenCalled();
      allowDecode = true;
      await act(async () => {
        for (let i = 0; i < 40; i++) {
          jest.advanceTimersByTime(250);
          await Promise.resolve();
        }
      });
      expect(result.current.checkingPause).toBe(false);
      expect(result.current.status).toBe("verified");
    } finally {
      jest.useRealTimers();
    }
  });

  it("Stage 5b (d): an overdue keyframe pauses with Checking… and never fails", async () => {
    jest.useFakeTimers();
    try {
      mockedReadFrameV3.mockReturnValue(v3DenseReading);
      mockedGetFrameYuvFromWasm.mockImplementation((_url, index) =>
        index <= 2 ? Promise.resolve(yuvOk as never) : new Promise(() => {})
      );
      const {ref, video, present} = fakeVideoRef();
      const {result} = renderHook(() =>
        useWatermarkVerification(ref, "https://example.com/v3-overdue.mp4", {enabled: true})
      );
      for (let i = 0; i < 30 && result.current.status !== "verified"; i++) await flushAsync();
      expect(result.current.status).toBe("verified");
      present(0.6);
      await act(async () => {
        jest.advanceTimersByTime(7000);
      });
      expect(result.current.status).toBe("verified");
      expect(result.current.checkingPause).toBe(true);
      expect(video.pause).toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});
