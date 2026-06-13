import type { NextConfig } from "next";
import fs from "fs";
import path from "path";

// 동적으로 tunnel-url.txt에서 현재 터널 주소 호스트 추출
const allowedOrigins: string[] = [];
try {
  const tunnelFile = path.join(process.cwd(), "public", "tunnel-url.txt");
  if (fs.existsSync(tunnelFile)) {
    const content = fs.readFileSync(tunnelFile, "utf8").trim();
    if (content && content.startsWith("http")) {
      const host = new URL(content).hostname;
      allowedOrigins.push(host);
    }
  }
} catch (e) {
  // 무시
}

const nextConfig: NextConfig = {
  // Next.js 개발 모드에서 외부 터널 도메인의 웹소켓(HMR) 접속 허용
  allowedDevOrigins: [
    ...allowedOrigins,
    "*.tunnelmole.net",
    "*.loca.lt",
    "localhost:3000"
  ]
};

export default nextConfig;
