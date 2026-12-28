import {displayFileName, withFileExtension} from "../display-file-name";

describe("displayFileName", () => {
  it("drops a trailing extension from the visible name", () => {
    expect(displayFileName("Bar girl dance.mp4")).toBe("Bar girl dance");
    expect(displayFileName("photo.png")).toBe("photo");
    expect(displayFileName("My Film")).toBe("My Film");
  });

  it("reattaches the stored extension when a rename keeps only the stem", () => {
    expect(withFileExtension("new clip", "clip.mp4")).toBe("new clip.mp4");
    expect(withFileExtension("new clip.mp4", "clip.mp4")).toBe("new clip.mp4");
  });
});
