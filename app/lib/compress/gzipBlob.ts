export async function gzipBlob(blob: Blob): Promise<Blob> {
  const cs = new CompressionStream("gzip");
  const stream = blob.stream().pipeThrough(cs);
  return await new Response(stream).blob();
}
