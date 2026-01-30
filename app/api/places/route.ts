import { NextResponse } from "next/server";

const CENTER = { lat: 37.247329, lng: 127.078425 };

// 반경(m). 1500m 유지 가능
const RADIUS_M = 1500;

// 중심에서 이동 거리(미터). 400~600 추천
const OFFSET_M = 500;

// 대충 미터→위도/경도 변환 (근사)
function metersToLat(m: number) {
  return m / 111_000;
}
function metersToLng(m: number, atLat: number) {
  return m / (111_000 * Math.cos((atLat * Math.PI) / 180));
}

// 여러 센터 만들기: 중심 + 동/서/남/북
const CENTERS = (() => {
  const dLat = metersToLat(OFFSET_M);
  const dLng = metersToLng(OFFSET_M, CENTER.lat);
  return [
    { lat: CENTER.lat, lng: CENTER.lng }, // center
    { lat: CENTER.lat + dLat, lng: CENTER.lng }, // north
    { lat: CENTER.lat - dLat, lng: CENTER.lng }, // south
    { lat: CENTER.lat, lng: CENTER.lng + dLng }, // east
    { lat: CENTER.lat, lng: CENTER.lng - dLng }, // west
  ];
})();

export async function GET() {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY!;
  if (!apiKey) {
    return NextResponse.json({ error: "Missing GOOGLE_PLACES_API_KEY" }, { status: 500 });
  }

  const url = "https://places.googleapis.com/v1/places:searchNearby";

  const fieldMask =
    "places.id,places.displayName,places.location,places.rating,places.userRatingCount,places.types,places.googleMapsUri";

  async function fetchOne(center: { lat: number; lng: number }) {
    const body = {
      includedTypes: ["restaurant"],
      maxResultCount: 20,
      locationRestriction: {
        circle: {
          center: { latitude: center.lat, longitude: center.lng },
          radius: RADIUS_M,
        },
      },
    };

  const apiKey = process.env.GOOGLE_PLACES_API_KEY!;

  if (!apiKey) {
    return NextResponse.json({ error: "Missing GOOGLE_PLACES_API_KEY" }, { status: 500 });
  }

  const headers = new Headers();
  headers.set("Content-Type", "application/json");
  headers.set("X-Goog-Api-Key", apiKey);
  headers.set("X-Goog-FieldMask", fieldMask);


  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
  });

      

    if (!res.ok) {
      const t = await res.text();
      console.error("places fetch failed", res.status, t);
      return [];
    }

    const data = await res.json();
    return Array.isArray(data?.places) ? data.places : [];
  }

  // 병렬로 여러 번 호출
  const batches = await Promise.all(CENTERS.map(fetchOne));
  const allPlaces = batches.flat();

  // place.id로 중복 제거
  const dedup = new Map<string, any>();
  for (const p of allPlaces) {
    if (p?.id) dedup.set(p.id, p);
  }

  const places = Array.from(dedup.values());

  return NextResponse.json({
  centersUsed: CENTERS.length,  // 멀티센터 쓰는 경우
  count: places.length,         // 식당 개수
  places,
});

}
