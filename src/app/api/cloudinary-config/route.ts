import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Cloud name + UNSIGNED upload preset are not secrets, but reading them here at
// runtime means uploads work even if the app was built before the variables were set.
// Bracket access stops Next from inlining the values at build time.
export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const env = process.env;
  const cloudName    = env["CLOUDINARY_CLOUD_NAME"]    || env["NEXT_PUBLIC_" + "CLOUDINARY_CLOUD_NAME"];
  const uploadPreset = env["CLOUDINARY_UPLOAD_PRESET"] || env["NEXT_PUBLIC_" + "CLOUDINARY_UPLOAD_PRESET"];

  return NextResponse.json({ cloudName: cloudName || null, uploadPreset: uploadPreset || null });
}
