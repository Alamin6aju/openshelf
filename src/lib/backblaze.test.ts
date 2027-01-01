import { describe, expect, it } from "vitest";
import { createPresignedObjectUrl } from "./backblaze";

const config = {
  endpoint: "https://s3.us-west-004.backblazeb2.com",
  region: "us-west-004",
  bucket: "openshelf-library",
  keyId: "TESTKEYID",
  applicationKey: "not-a-secret",
};

describe("Backblaze S3-compatible signed URLs", () => {
  it("signs direct uploads for the configured bucket and required content type", async () => {
    const url = new URL(await createPresignedObjectUrl(
      config,
      "books/123/files/book.pdf",
      "PUT",
      300,
      { contentType: "application/pdf" },
    ));
    expect(url.hostname).toBe("openshelf-library.s3.us-west-004.backblazeb2.com");
    expect(url.pathname).toBe("/books/123/files/book.pdf");
    expect(url.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toContain("content-type");
    expect([...url.searchParams.keys()].some((key) => key.toLowerCase().includes("checksum"))).toBe(false);
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects unsafe object keys and unsupported expirations", async () => {
    await expect(createPresignedObjectUrl(config, "../private.pdf", "GET", 60)).rejects.toThrow("Storage object key is invalid.");
    await expect(createPresignedObjectUrl(config, "books/private.pdf", "GET", 604801)).rejects.toThrow("Presigned URL expiry must be between 1 and 604800 seconds.");
  });
});
