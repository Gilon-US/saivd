/**
 * FileUploader Component Tests
 */

import React from "react";
import {render, screen, fireEvent, act, waitFor} from "@testing-library/react";
import "@testing-library/jest-dom";
import FileUploader from "../FileUploader";
import {useDropzone, FileRejection} from "react-dropzone";

jest.mock("react-dropzone", () => ({
  useDropzone: jest.fn(),
}));

describe("FileUploader Component", () => {
  const mockOnFilesSelected = jest.fn();
  let onDropCallback: (acceptedFiles: File[], fileRejections: FileRejection[]) => void;

  beforeEach(() => {
    jest.clearAllMocks();

    (useDropzone as jest.Mock).mockImplementation(({onDrop}) => {
      onDropCallback = onDrop;
      return {
        getRootProps: () => ({onClick: jest.fn()}),
        getInputProps: () => ({}),
        isDragActive: false,
      };
    });
  });

  it("renders the empty state correctly", () => {
    render(<FileUploader onFilesSelected={mockOnFilesSelected} />);

    expect(screen.getByText(/drag & drop a file here/i)).toBeInTheDocument();
    expect(screen.getByText(/or click to select a file/i)).toBeInTheDocument();
    expect(screen.getByText(/maximum file size:/i)).toBeInTheDocument();
  });

  it("shows drag active state", () => {
    (useDropzone as jest.Mock).mockReturnValue({
      getRootProps: () => ({onClick: jest.fn()}),
      getInputProps: () => ({}),
      isDragActive: true,
    });

    render(<FileUploader onFilesSelected={mockOnFilesSelected} />);

    expect(screen.getByText(/drop the file here/i)).toBeInTheDocument();
  });

  it("displays selected files", async () => {
    const mockFile = new File(["file content"], "test-file.mp4", {type: "video/mp4"});

    render(<FileUploader onFilesSelected={mockOnFilesSelected} />);

    await act(async () => {
      onDropCallback([mockFile], []);
    });

    expect(screen.getByText("test-file.mp4")).toBeInTheDocument();
    expect(screen.getByText(/video\/mp4/)).toBeInTheDocument();
    expect(screen.getByRole("button", {name: /clear selection/i})).toBeInTheDocument();
  });

  it("calls onFilesSelected when files are dropped", () => {
    render(<FileUploader onFilesSelected={mockOnFilesSelected} />);

    const mockFile = new File(["file content"], "test-file.mp4", {type: "video/mp4"});

    act(() => {
      onDropCallback([mockFile], []);
    });

    expect(mockOnFilesSelected).toHaveBeenCalledWith([mockFile]);
  });

  it("shows error for invalid file type", async () => {
    render(<FileUploader onFilesSelected={mockOnFilesSelected} />);

    const mockRejection = {
      file: new File(["file content"], "test-file.txt", {type: "text/plain"}),
      errors: [{code: "file-invalid-type", message: "File type must be video/*"}],
    };

    await act(async () => {
      onDropCallback([], [mockRejection]);
    });

    expect(screen.getByText(/invalid file type/i)).toBeInTheDocument();
    expect(mockOnFilesSelected).not.toHaveBeenCalled();
  });

  it("shows error for file too large", async () => {
    render(<FileUploader onFilesSelected={mockOnFilesSelected} />);

    const mockRejection = {
      file: new File(["file content"], "large-file.mp4", {type: "video/mp4"}),
      errors: [{code: "file-too-large", message: "File is too large"}],
    };

    await act(async () => {
      onDropCallback([], [mockRejection]);
    });

    expect(screen.getByText(/file is too large/i)).toBeInTheDocument();
    expect(mockOnFilesSelected).not.toHaveBeenCalled();
  });

  it("allows removing a selected file", async () => {
    const mockFile = new File(["file content"], "test-file.mp4", {type: "video/mp4"});

    render(<FileUploader onFilesSelected={mockOnFilesSelected} />);

    await act(async () => {
      onDropCallback([mockFile], []);
    });

    const removeButton = screen.getByLabelText(/remove file/i);
    fireEvent.click(removeButton);

    expect(mockOnFilesSelected).toHaveBeenCalledWith([]);
  });

  it("allows clearing all selected files", async () => {
    const mockFile1 = new File(["content1"], "file1.mp4", {type: "video/mp4"});
    const mockFile2 = new File(["content2"], "file2.mp4", {type: "video/mp4"});

    render(<FileUploader onFilesSelected={mockOnFilesSelected} maxFiles={2} />);

    await act(async () => {
      onDropCallback([mockFile1, mockFile2], []);
    });

    await waitFor(() => {
      expect(screen.getByRole("button", {name: /clear selection/i})).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", {name: /clear selection/i}));

    expect(mockOnFilesSelected).toHaveBeenCalledWith([]);
  });
});
