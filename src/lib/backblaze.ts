import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type BackblazeConfig = {
  endpoint: string;
  region: string;
  bucket: string;
  keyId: string;
  applicationKey: string;
};

export type S3Method = "GET" | "HEAD" | "PUT" | "DELETE";

export function getBackblazeConfig(): BackblazeConfig | null {
  const values = {
    endpoint: process.env.BACKBLAZE_B2_ENDPOINT?.trim(),
    region: process.env.BACKBLAZE_B2_REGION?.trim(),
    bucket: process.env.BACKBLAZE_B2_BUCKET?.trim(),
    keyId: process.env.BACKBLAZE_B2_KEY_ID?.trim(),
    applicationKey: process.env.BACKBLAZE_B2_APPLICATION_KEY?.trim(),
  };
  if (Object.values(values).every((value) => !value)) return null;
  const { endpoint: endpointValue, region, bucket, keyId, applicationKey } = values;
  if (!endpointValue || !region || !bucket || !keyId || !applicationKey) {
    throw new Error("Backblaze B2 requires the endpoint, region, bucket, key ID, and application key environment variables.");
  }
  if (!URL.canParse(endpointValue)) throw new Error("Backblaze B2 endpoint is invalid.");

  const endpoint = new URL(endpointValue);
  const endpointRegion = /^s3\.([a-z0-9-]+)\.backblazeb2\.com$/i.exec(endpoint.hostname)?.[1];
  if (
    endpoint.protocol !== "https:" ||
    endpoint.pathname !== "/" ||
    endpoint.search ||
    endpoint.hash ||
    endpoint.port ||
    !endpointRegion ||
    endpointRegion !== region ||
    !/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/.test(bucket)
  ) {
    throw new Error("Backblaze B2 endpoint, region, or bucket name is invalid.");
  }

  return {
    endpoint: endpoint.origin,
    region,
    bucket,
    keyId,
    applicationKey,
  };
}

function createS3Client(config: BackblazeConfig) {
  return new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: false,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: config.keyId,
      secretAccessKey: config.applicationKey,
    },
  });
}

function validateObjectKey(objectKey: string) {
  if (
    !objectKey ||
    objectKey.startsWith("/") ||
    objectKey.includes("\\") ||
    objectKey.split("/").some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error("Storage object key is invalid.");
  }
}

export async function createPresignedObjectUrl(
  config: BackblazeConfig,
  objectKey: string,
  method: S3Method,
  expiresInSeconds: number,
  options: { contentType?: string; downloadFilename?: string } = {},
) {
  validateObjectKey(objectKey);
  if (!Number.isInteger(expiresInSeconds) || expiresInSeconds < 1 || expiresInSeconds > 604800) {
    throw new Error("Presigned URL expiry must be between 1 and 604800 seconds.");
  }

  const target = { Bucket: config.bucket, Key: objectKey };
  const command = method === "GET"
    ? new GetObjectCommand({
        ...target,
        ...(options.downloadFilename
          ? { ResponseContentDisposition: `attachment; filename="${options.downloadFilename}"` }
          : {}),
      })
    : method === "HEAD"
      ? new HeadObjectCommand(target)
      : method === "PUT"
        ? new PutObjectCommand({ ...target, ...(options.contentType ? { ContentType: options.contentType } : {}) })
        : new DeleteObjectCommand(target);

  return getSignedUrl(createS3Client(config), command, {
    expiresIn: expiresInSeconds,
    ...(method === "PUT" && options.contentType ? { signableHeaders: new Set(["content-type"]) } : {}),
  });
}

export async function createBackblazePresignedUrl(
  objectKey: string,
  method: S3Method,
  expiresInSeconds: number,
  options?: { contentType?: string; downloadFilename?: string },
) {
  const config = getBackblazeConfig();
  if (!config) throw new Error("Backblaze B2 is not configured.");
  return createPresignedObjectUrl(config, objectKey, method, expiresInSeconds, options);
}

export async function deleteBackblazeObject(objectKey: string) {
  const url = await createBackblazePresignedUrl(objectKey, "DELETE", 60);
  const response = await fetch(url, { method: "DELETE", cache: "no-store" });
  return response.ok;
}
