import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route";

const prisma = new PrismaClient();

// History Load Karne Ke Liye (GET)
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const chats = await prisma.transcriptChat.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ success: true, chats });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message });
  }
}

// Naya Video Transcript Save Karne Ke Liye (POST)
export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { videoTitle, videoUrl, transcriptionText } = await req.json();
    const newChat = await prisma.transcriptChat.create({
      data: {
        userId: session.user.id,
        videoTitle,
        videoUrl,
        transcriptionText,
      },
    });
    return NextResponse.json({ success: true, chat: newChat });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message });
  }
}