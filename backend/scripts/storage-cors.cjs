require('dotenv').config({ quiet: true });
const { GetBucketCorsCommand, HeadBucketCommand, PutBucketCorsCommand, S3Client } = require('@aws-sdk/client-s3');

const ruleId = 'thiep-direct-photo-v1';
const methods = ['GET', 'HEAD', 'PUT'];
const headers = ['Content-Type', 'If-None-Match', 'Content-Length'];

async function run() {
  const endpoint = new URL(process.env.AWS_ENDPOINT_URL || '');
  const Bucket = process.env.TIGRIS_BUCKET_NAME || 'thiep-storage';
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || !accessKeyId || !secretAccessKey) {
    throw new Error('Missing Tigris settings.');
  }
  const origins = [...new Set((process.env.CORS_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean))];
  if (!origins.length || origins.some((value) => {
    const url = URL.parse(value);
    return !url || url.origin !== value || !['https:', 'http:'].includes(url.protocol);
  })) throw new Error('Set exact Frontend origins in CORS_ORIGINS.');

  const client = new S3Client({
    endpoint: endpoint.toString(), region: process.env.AWS_REGION || 'auto',
    credentials: { accessKeyId, secretAccessKey }, maxAttempts: 2,
  });
  try {
    await client.send(new HeadBucketCommand({ Bucket }));
    let cors = [];
    try {
      cors = (await client.send(new GetBucketCorsCommand({ Bucket }))).CORSRules ?? [];
    } catch (error) {
      if (error.name !== 'NoSuchCORSConfiguration') throw error;
    }
    const missing = origins.filter((origin) => !cors.some((item) => {
      const allowed = item.AllowedHeaders?.map((header) => header.toLowerCase()) || [];
      return item.AllowedOrigins?.includes(origin) &&
        methods.every((method) => item.AllowedMethods?.includes(method)) &&
        headers.every((header) => allowed.includes('*') || allowed.includes(header.toLowerCase()));
    }));
    console.log('Existing CORS rules:', cors.length, '| Configured origins needing a rule:', missing.length);
    if (!process.argv.includes('--apply') || missing.length === 0) return;
    const managed = cors.find((item) => item.ID === ruleId);
    const retained = cors.filter((item) => item.ID !== ruleId);
    const CORSRules = [...retained, {
      ID: ruleId, AllowedOrigins: [...new Set([...(managed?.AllowedOrigins ?? []), ...missing])],
      AllowedMethods: methods, AllowedHeaders: headers, ExposeHeaders: ['ETag'], MaxAgeSeconds: 300,
    }];
    await client.send(new PutBucketCorsCommand({ Bucket, CORSConfiguration: { CORSRules } }));
    console.log('Configured CORS for direct photo upload.');
  } finally {
    client.destroy();
  }
}

run().catch((error) => {
  const code = error?.name;
  console.error('Tigris CORS operation failed.', /^(?:[A-Za-z]+|[0-9]+)$/.test(code || '') ? code : '');
  process.exitCode = 1;
});
