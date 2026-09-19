export async function convertFile(file: File): Promise<File> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/convert", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Gagal mengkonversi file");
  }

  // Ambil file hasil konversi sebagai blob
  const blob = await response.blob();
  const contentDisposition = response.headers.get("content-disposition");
  let fileName = file.name;

  if (contentDisposition) {
    const match = contentDisposition.match(/filename="(.+)"/);
    if (match) {
      fileName = match[1];
    }
  }

  return new File([blob], fileName, { type: blob.type });
}