import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  region: process.env.AWS_REGION ?? "us-east-1",
  endpoint: process.env.AWS_S3_ENDPOINT,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
});

const bucket = process.env.S3_BUCKET!;

/**
 * Upload a file to S3-compatible storage and return the public URL.
 *
 * @param buffer  - The file contents as a Buffer or Uint8Array
 * @param path    - The storage path, e.g. "projects/<id>/logo.png"
 * @param contentType - The MIME type of the file
 * @returns         The public URL for the uploaded file
 */
export async function uploadFile(
  buffer: Buffer | Uint8Array,
  path: string,
  contentType: string,
): Promise<string> {
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: path,
      Body: buffer,
      ContentType: contentType,
      ACL: "public-read",
    }),
  );

  const endpoint = process.env.AWS_S3_ENDPOINT!;
  return `${endpoint}/${bucket}/${path}`;
}
