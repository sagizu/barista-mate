import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { toVisualRtl } from '@/lib/og-rtl';

export const runtime = 'nodejs';

let cachedHeeboFont: ArrayBuffer | null = null;

async function getHeeboFont(): Promise<ArrayBuffer | null> {
  if (cachedHeeboFont) return cachedHeeboFont;
  try {
    const cssRes = await fetch(
      'https://fonts.googleapis.com/css2?family=Heebo:wght@600;800&display=swap',
      {
        headers: {
          // Request TTF format supported by Satori
          'User-Agent': 'Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.1; Trident/6.0)',
        },
        signal: AbortSignal.timeout(3000),
      }
    );
    if (!cssRes.ok) return null;
    const css = await cssRes.text();
    const match = css.match(/src:\s*url\((https:[^)]+\.(?:ttf|woff))\)/);
    if (!match?.[1]) return null;
    const fontRes = await fetch(match[1], { signal: AbortSignal.timeout(3000) });
    if (!fontRes.ok) return null;
    cachedHeeboFont = await fontRes.arrayBuffer();
    return cachedHeeboFont;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const roaster = (searchParams.get('roaster')?.trim() || '').slice(0, 60);
  const bean = (searchParams.get('bean')?.trim() || '').slice(0, 60);
  const grind = (searchParams.get('grind')?.trim() || '').slice(0, 30);
  const grinder = (searchParams.get('grinder')?.trim() || '').slice(0, 40);
  const dose = (searchParams.get('dose')?.trim() || '').slice(0, 10);
  const yieldGrams = (searchParams.get('yield')?.trim() || '').slice(0, 10);
  const time = (searchParams.get('time')?.trim() || '').slice(0, 10);
  const roastParam = Number(searchParams.get('roast'));
  const roastLevel =
    Number.isInteger(roastParam) && roastParam >= 1 && roastParam <= 5 ? roastParam : null;
  const flavors = (searchParams.get('flavors') || '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean)
    .slice(0, 4);

  const fontData = await getHeeboFont();
  const fontFamily = fontData ? 'Heebo' : 'sans-serif';

  const hasRecipe = Boolean(roaster && bean);
  const isRoasterOnly = Boolean(roaster && !bean);
  const recipeMetric =
    dose && yieldGrams
      ? `${dose}g → ${yieldGrams}g${time ? ` · ${time}s` : ''}`
      : time
      ? `${time}s`
      : null;
  const roastDots = roastLevel
    ? '●'.repeat(roastLevel) + '○'.repeat(5 - roastLevel)
    : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'radial-gradient(circle at top right, #2e1f19 0%, #1a110e 55%, #0f0a08 100%)',
          color: '#EAE0D5',
          fontFamily,
          padding: '56px 64px',
          border: '12px solid #3E2C22',
        }}
      >
        {/* Top Brand Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '10px 24px',
              borderRadius: '9999px',
              background: 'rgba(198, 124, 78, 0.16)',
              border: '2px solid rgba(198, 124, 78, 0.45)',
              color: '#E6D2B5',
              fontSize: '24px',
              fontWeight: 600,
            }}
          >
            {toVisualRtl(
              hasRecipe ? 'המלצת קפה משותפת' : isRoasterOnly ? 'בית קלייה בישראל' : 'מתכון אספרסו'
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <div style={{ fontSize: '34px', fontWeight: 800, color: '#E6D2B5' }}>
              Barista Mate
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '56px',
                height: '56px',
                borderRadius: '16px',
                background: 'rgba(198, 124, 78, 0.2)',
                border: '2px solid rgba(198, 124, 78, 0.5)',
                fontSize: '30px',
              }}
            >
              ☕
            </div>
          </div>
        </div>

        {/* Center Recipe Details */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: '16px',
            marginTop: '12px',
          }}
        >
          {hasRecipe ? (
            <>
              <div
                style={{
                  fontSize: '34px',
                  fontWeight: 600,
                  color: '#C67C4E',
                }}
              >
                {toVisualRtl(roaster)}
              </div>
              <div
                style={{
                  fontSize: '64px',
                  fontWeight: 800,
                  color: '#E6D2B5',
                  lineHeight: 1.15,
                  textAlign: 'right',
                }}
              >
                {toVisualRtl(bean)}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'flex-end',
                  gap: '16px',
                  marginTop: '12px',
                }}
              >
                {grind && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '12px 24px',
                      borderRadius: '16px',
                      background: '#1F1712',
                      border: '2px solid #C67C4E',
                      color: '#E6D2B5',
                      fontSize: '26px',
                      fontWeight: 600,
                    }}
                  >
                    {toVisualRtl(`טחינה: ${grind}${grinder ? ` · ${grinder}` : ''}`)}
                  </div>
                )}
                {recipeMetric && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '12px 24px',
                      borderRadius: '16px',
                      background: '#1F1712',
                      border: '2px solid #3E2C22',
                      color: '#E6D2B5',
                      fontSize: '26px',
                      fontWeight: 600,
                    }}
                  >
                    {recipeMetric}
                  </div>
                )}
                {roastDots && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '12px 24px',
                      borderRadius: '16px',
                      background: '#1F1712',
                      border: '2px solid #3E2C22',
                      color: '#C67C4E',
                      fontSize: '26px',
                      fontWeight: 600,
                    }}
                  >
                    {roastDots}
                  </div>
                )}
              </div>

              {flavors.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'flex-end',
                    gap: '12px',
                    marginTop: '8px',
                  }}
                >
                  {flavors.map((tag) => (
                    <div
                      key={tag}
                      style={{
                        display: 'flex',
                        padding: '8px 20px',
                        borderRadius: '9999px',
                        background: 'rgba(198, 124, 78, 0.14)',
                        border: '1px solid rgba(198, 124, 78, 0.45)',
                        color: '#E6D2B5',
                        fontSize: '22px',
                      }}
                    >
                      {toVisualRtl(tag)}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : isRoasterOnly ? (
            <>
              <div
                style={{
                  fontSize: '60px',
                  fontWeight: 800,
                  color: '#E6D2B5',
                }}
              >
                {toVisualRtl(roaster)}
              </div>
              <div
                style={{
                  fontSize: '30px',
                  color: '#C67C4E',
                }}
              >
                {toVisualRtl('פולי קפה מומלצים, דרגות קלייה וכיול אספרסו')}
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  fontSize: '60px',
                  fontWeight: 800,
                  color: '#E6D2B5',
                }}
              >
                {toVisualRtl('העוזר האישי לבריסטה הביתי')}
              </div>
              <div
                style={{
                  fontSize: '30px',
                  color: '#C67C4E',
                }}
              >
                {toVisualRtl('כיול אספרסו · ספריית פולים · תחזוקת מכונה')}
              </div>
            </>
          )}
        </div>

        {/* Footer CTA */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '2px solid #3E2C22',
            paddingTop: '20px',
          }}
        >
          <div style={{ fontSize: '22px', color: 'rgba(234, 224, 213, 0.65)' }}>
            barista-mate.vercel.app
          </div>
          <div style={{ fontSize: '24px', color: '#C67C4E', fontWeight: 600 }}>
            {toVisualRtl('לחץ להוספה ישירה לספריית הפולים שלך')}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      ...(fontData
        ? {
            fonts: [
              {
                name: 'Heebo',
                data: fontData,
                style: 'normal' as const,
                weight: 600 as const,
              },
            ],
          }
        : {}),
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
      },
    }
  );
}
