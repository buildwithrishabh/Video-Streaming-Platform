import {
  S3Client,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from "@aws-sdk/client-s3";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env.js";

export const r2Client = new S3Client({
  region: "auto",
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  },
});

export async function createMultipartUploadCommand(key, contentType) {
  const command = new CreateMultipartUploadCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });

  const res = await r2Client.send(command);
  return res.UploadId;
}

export async function getPresignedPartUrl(
  key,
  uploadId,
  partNumber,
  expiresInSec = 900,
) {
  const command = new UploadPartCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
    UploadId: uploadId,
    PartNumber: partNumber,
  });
  return getSignedUrl(r2Client, command, { expiresIn: expiresInSec });
}

export async function completeMultipartUploadCommand(key, uploadId, parts) {
  // S3/R2 requires parts to be sorted asceding by partNumber
  const sortedPart = [...parts]
    .sort((a, b) => a.partNumber - b.partNumber)
    .map((p) => ({ PartNumber: p.partNumber, ETag: p.eTag }));

  const command = new CompleteMultipartUploadCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
    UploadId: uploadId,
    MultipartUpload: { Parts: sortedPart },
  });

  return r2Client.send(command);
}

export async function abortMultipartUploadCommand(key, uploadId) {
  const command = new AbortMultipartUploadCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
    UploadId: uploadId,
  });

  return r2Client.send(command);
}

export async function downloadObjectToFile(key, destinationPath) {
  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: key,
  });
  const response = await r2Client.send(command);
  await pipeline(response.Body , createWriteStream(destinationPath));
}
