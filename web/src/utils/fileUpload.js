const MAX_BYTES = 2.5 * 1024 * 1024; // keep localStorage demos light

export function formatFileSize(bytes) {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImageFile(fileOrName) {
  const name = typeof fileOrName === 'string' ? fileOrName : fileOrName?.name || '';
  const type = typeof fileOrName === 'object' ? fileOrName?.type || '' : '';
  return type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name);
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected.'));
      return;
    }
    if (file.size > MAX_BYTES) {
      reject(new Error(`File is too large. Max ${formatFileSize(MAX_BYTES)} for this demo.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        data_url: String(reader.result || ''),
        file_name: file.name,
        file_type: file.type || 'application/octet-stream',
        file_size: file.size,
      });
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}
