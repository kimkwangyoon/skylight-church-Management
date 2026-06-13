import { NextResponse } from 'next/server';
import { getChurchInfo } from '@/features/settings/actions/settings-actions';

export const dynamic = 'force-dynamic';

export async function GET() {
  let churchName = '하늘빛교회';
  try {
    const info = await getChurchInfo();
    churchName = info.church_name;
  } catch (e) {
    console.error('Failed to load church info for PWA mobile manifest', e);
  }

  return NextResponse.json({
    name: `${churchName} 영수증 수납`,
    short_name: "교회영수증",
    description: `${churchName} 모바일 영수증 uploader`,
    start_url: "/expenses/mobile",
    display: "standalone",
    orientation: "portrait",
    background_color: "#020617",
    theme_color: "#020617",
    icons: [
      {
        src: "/church-app-icon.png",
        sizes: "180x180",
        type: "image/png"
      },
      {
        src: "/church-app-icon.png",
        sizes: "192x192",
        type: "image/png"
      },
      {
        src: "/church-app-icon.png",
        sizes: "512x512",
        type: "image/png"
      }
    ]
  });
}
