import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DScanScanner } from "@/src/lib/dscan-scanner";

const optionsSchema = z.object({
  target: z.string().min(1),
  ports: z.string().optional(),
  workers: z.array(z.string()).optional(),
  threads: z.number().int().min(1).max(4096).optional(),
  timeout: z.number().int().min(100).max(60000).optional(),
  verbose: z.boolean().optional(),
});

const scanner = new DScanScanner();

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const options = optionsSchema.parse(json);
    const result = await scanner.scan(options);
    return NextResponse.json({ ok: true, result });
  } catch (error: any) {
    console.error("DScan error:", error);
    return NextResponse.json(
      { ok: false, error: error.message ?? "Unknown error" },
      { status: 400 },
    );
  }
}


