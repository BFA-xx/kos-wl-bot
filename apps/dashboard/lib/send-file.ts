/**
 * Upload one file and say how far along it is. `fetch` can't report progress,
 * so this uses the older request that can.
 */
export function sendFile(
  address: string,
  file: File,
  onProgress?: (percentage: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const failed = "That didn’t upload. Try again.";
    const request = new XMLHttpRequest();
    request.open("POST", address);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable)
        onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    request.onerror = () => reject(new Error(failed));
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) return resolve();
      let message = failed;
      try {
        message = JSON.parse(request.responseText).error ?? failed;
      } catch {
        // Not an answer from the app itself, so keep the plain message.
      }
      reject(new Error(message));
    };
    const form = new FormData();
    form.append("file", file);
    request.send(form);
  });
}
