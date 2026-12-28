/**
 * VideoUploader Component Tests
 */

import React from "react";
import {render, screen, waitFor} from "@testing-library/react";
import {VideoUploader} from "../VideoUploader";
import FileUploader from "@/components/FileUploader";

jest.mock("@/components/FileUploader", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("@/hooks/useVideoUpload", () => ({
  useVideoUpload: () => ({
    uploadVideo: jest.fn(),
    cancelUpload: jest.fn(),
    clearUpload: jest.fn(),
    uploads: {},
  }),
}));

const mockCreateObjectURL = jest.fn();
const mockRevokeObjectURL = jest.fn();

Object.defineProperty(window.URL, "createObjectURL", {
  writable: true,
  value: mockCreateObjectURL,
});

Object.defineProperty(window.URL, "revokeObjectURL", {
  writable: true,
  value: mockRevokeObjectURL,
});

describe("VideoUploader Component", () => {
  const mockOnUploadComplete = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    (FileUploader as jest.Mock).mockImplementation(({onFilesSelected}: {onFilesSelected: (files: File[]) => void}) => (
      <div data-testid="file-uploader">
        <button
          data-testid="mock-select-file"
          onClick={() => {
            const mockFile = new File(["file content"], "test-video.mp4", {type: "video/mp4"});
            onFilesSelected([mockFile]);
          }}
        >
          Select File
        </button>
      </div>
    ));

    mockCreateObjectURL.mockReturnValue("blob:mock-url");
  });

  it("renders the FileUploader component", () => {
    render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    expect(screen.getByTestId("file-uploader")).toBeInTheDocument();
  });

  it("passes the correct props to FileUploader", () => {
    render(<VideoUploader onUploadComplete={mockOnUploadComplete} maxSize={1000} />);

    expect(FileUploader).toHaveBeenCalledWith(
      expect.objectContaining({
        accept: {"video/*": [".mp4", ".mov", ".avi", ".webm"]},
        maxSize: 1000,
      }),
      undefined
    );
  });

  it("creates a video preview when a file is selected", async () => {
    render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    screen.getByTestId("mock-select-file").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(screen.getByText("Video Preview")).toBeInTheDocument();
    });
  });

  it("cleans up object URLs when unmounting", async () => {
    const {unmount} = render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    screen.getByTestId("mock-select-file").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).toHaveBeenCalled();
    });

    unmount();

    expect(mockRevokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });

  it("cleans up previous object URL when selecting a new file", async () => {
    render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    screen.getByTestId("mock-select-file").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).toHaveBeenCalledTimes(1);
    });

    mockCreateObjectURL.mockReturnValue("blob:mock-url-2");
    screen.getByTestId("mock-select-file").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).toHaveBeenCalledTimes(2);
      expect(mockRevokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
    });
  });

  it("handles empty file selection", async () => {
    (FileUploader as jest.Mock).mockImplementation(({onFilesSelected}: {onFilesSelected: (files: File[]) => void}) => (
      <div data-testid="file-uploader">
        <button data-testid="mock-select-empty" onClick={() => onFilesSelected([])}>
          Select Empty
        </button>
      </div>
    ));

    render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    screen.getByTestId("mock-select-empty").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).not.toHaveBeenCalled();
      expect(screen.queryByText("Video Preview")).not.toBeInTheDocument();
    });
  });
});
