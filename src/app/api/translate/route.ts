import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import ffmpeg from "fluent-ffmpeg";
import ffmpegStatic from "ffmpeg-static";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import path from "path";
import os from "os";

// Set ffmpeg path
if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic);
}

// Daftar format yang didukung secara native
const SUPPORTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/svg+xml",
  "image/tiff",
  "image/heic",
  "image/heif",
];

const SUPPORTED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime", // MOV
  "video/x-msvideo", // AVI
  "video/x-matroska", // MKV
  "video/mpeg", // MPEG/MPG
  "video/ogg", // OGV
  "video/3gpp", // 3GP
  "video/mp2t", // M4V
  "video/x-ms-wmv", // WMV
  "video/x-flv", // FLV
];

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "Tidak ada file yang diberikan" }, { status: 400 });
    }

    const fileType = file.type;
    const fileName = file.name;

    // Jika file sudah dalam format yang didukung, kirimkan apa adanya
    const isImageSupported = SUPPORTED_IMAGE_TYPES.some((type) =>
      fileType.includes(type) || type.includes(fileType)
    );
    const isVideoSupported = SUPPORTED_VIDEO_TYPES.some((type) =>
      fileType.includes(type) || type.includes(fileType)
    );

    if (isImageSupported || isVideoSupported) {
      return new NextResponse(file, {
        headers: {
          "Content-Type": fileType,
          "Content-Disposition": `inline; filename="${fileName}"`,
        },
      });
    }

    // Tentukan format output
    let outputMimeType: string;
    let outputExtension: string;

    // Cek apakah ini gambar
    if (fileType.startsWith("image/") || fileName.match(/\.(jpg|jpeg|png|gif|webp|avif|svg|tiff|heic|heif)$/i)) {
      outputMimeType = "image/webp";
      outputExtension = ".webp";
    } else if (fileType.startsWith("video/") || fileName.match(/\.(mp4|webm|mov|avi|mkv|m4v|ogv|3gp|mpeg|mpg|wmv|flv)$/i)) {
      outputMimeType = "video/mp4";
      outputExtension = ".mp4";
    } else {
      return NextResponse.json(
        { error: "Format file tidak didukung untuk konversi" },
        { status: 400 }
      );
    }

    // Simpan file ke lokasi sementara
    const tempDir = os.tmpdir();
    const tempInputPath = path.join(tempDir, `input-${uuidv4()}-${fileName}`);
    const tempOutputPath = path.join(tempDir, `output-${uuidv4()}${outputExtension}`);

    // Tulis file ke temporary
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(tempInputPath, buffer);

    if (fileType.startsWith("image/") || fileName.match(/\.(jpg|jpeg|png|gif|webp|avif|svg|tiff|heic|heif)$/i)) {
      // Konversi gambar menggunakan Sharp
      await sharp(tempInputPath)
        .webp({ quality: 85 })
        .toFile(tempOutputPath);
    } else if (fileType.startsWith("video/") || fileName.match(/\.(mp4|webm|mov|avi|mkv|m4v|ogv|3gp|mpeg|mpg|wmv|flv)$/i)) {
      // Konversi video menggunakan FFmpeg
      await new Promise((resolve, reject) => {
        ffmpeg(tempInputPath)
          .output(tempOutputPath)
          .videoCodec("libx264")
          .audioCodec("aac")
          .size("?x720")
          .aspect("16:9")
          .outputOptions(["-crf 23", "-preset medium"])
          .on("end", resolve)
          .on("error", reject)
          .run();
      });
    }

    // Baca file hasil konversi
    const outputBuffer = fs.readFileSync(tempOutputPath);

    // Bersihkan file temporary
    fs.unlinkSync(tempInputPath);
    fs.unlinkSync(tempOutputPath);

    // Kembalikan file hasil konversi
    const outputFileName = fileName.replace(/\.[^.]+$/, "") + outputExtension;

    return new NextResponse(outputBuffer, {
      headers: {
        "Content-Type": outputMimeType,
        "Content-Disposition": `inline; filename="${outputFileName}"`,
      },
    });
  } catch (error) {
    console.error("Error konversi:", error);
    return NextResponse.json(
      { error: "Gagal mengkonversi file" },
      { status: 500 }
    );
  }
}

// Catatan: `export const config = { api: { bodyParser: false } }` (pola Pages
// Router) sudah deprecated dan DIABAIKAN di App Router Next.js 16. Route handler
// App Router membaca body lewat Web Request API, jadi tidak perlu konfigurasi ini.
// Durasi maksimum proses konversi diatur lewat segment config berikut.
export const maxDuration = 60;