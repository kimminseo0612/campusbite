import { NextResponse } from "next/server";
import { haversineKm } from "@/lib/geo";

const CAMPUS = { lat: 37.247329, lng: 127.078425 };
const RADIUS_KM = 1.8; // 처음엔 넉넉하게, 나중에 1.2로 줄여도 됨

type Place = {
  id: string;
  displayName?: { text?: string };
  location?: { latitude: number; longitude: number };
  rating?: number;
  userRatingCount?: number;
  types?: string[];
  googleMapsUri?: string;
};

type Restaurant = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  rating: number;
  rating_count: number;
  types: string[];
  map_link: string;
  distKm: number;
  score: number;
};

function cuisineFromTypes(types: string[]) {
  // chip key: korean, chinese, japanese, cuisine(=양식)
  // Places type 기반으로 대충 매핑 (100% 정확하지 않아도 MVP로 충분)
  const t = new Set(types);

  if (t.has("korean_restaurant")) return "korean";
  if (t.has("chinese_restaurant")) return "chinese";
  if (t.has("japanese_restaurant") || t.has("sushi_restaurant")) return "japanese";
  if (t.has("american_restaurant") || t.has("italian_restaurant") || t.has("steak_house")) return "cuisine"; //양식을 cuisine으로 분류함
  return "other";
}

function scoreRestaurant(r: Restaurant, selected: Record<string, boolean>) {
  // 기본 점수: 평점 + 리뷰수(로그) + 거리 페널티
  const ratingScore = r.rating * 10;
  const popScore = Math.log10((r.rating_count || 0) + 1) * 6; // 너무 인기만 이기지 않게 로그
  const distPenalty = r.distKm * 6; // 멀수록 감점

  let s = ratingScore + popScore - distPenalty;

  // 음식 종류 칩 가중치 (선택한 것과 맞으면 +)
  const cuisine = cuisineFromTypes(r.types);
  if (cuisine !== "other" && selected[cuisine]) s += 20;

  return s;
}

//Ai에게 판정 맡기는 부분(프롬프트)
async function pickTopWithAI(
  selected: Record<string, boolean>,
  candidates: Array<{
    name: string;
    distKm: number;
    rating: number;
    rating_count: number;
    types: string[];
  }>
) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return [];

  const prefs =
    Object.entries(selected)
      .filter(([, v]) => v)
      .map(([k]) => k)
      .join(", ") || "특별한 선호 없음";

  const prompt = `
너는 대학교 근처 맛집 추천 AI야.

사용자 취향: ${prefs}
가장 중요한 규칙:
- 사용자가 선택한 음식종류(예: korean/chinese/japanese/cuisine)가 있으면, Top3는 반드시 그 종류에 해당하는 식당으로만 구성하라.
카테고리 정의: cuisine = 양식(western: 버거/피자/스테이크/브런치/이탈리안 등)
- 해당 종류 후보가 3개 미만이면, 부족한 만큼 "other"에서 채우되 그 경우 reason에 "해당 종류 후보 부족"을 명시하라.
- 거리/평점/리뷰는 그 다음 우선순위다.

아래 후보 중에서 오늘 식사로 가장 적합한 Top3를 순서대로 고르고,
각각에 대해 추천 이유를 한국어로 한 문장씩 써라.
추천 이유는 사용자 취향과 관련지을 것.

 반드시 아래 형식의 JSON 배열만 출력하라. 다른 텍스트는 절대 포함하지 마라.
[
  { "name": "식당명", "reason": "추천 이유 한 문장", "tags": ["태그1","태그2"] },
  { "name": "식당명", "reason": "추천 이유 한 문장", "tags": ["태그1","태그2"] },
  { "name": "식당명", "reason": "추천 이유 한 문장", "tags": ["태그1","태그2"] }
]

후보:
${candidates
  .map(
    (c, i) =>
      `${i + 1}. ${c.name} | 거리 ${c.distKm}km | 평점 ${c.rating} | 리뷰 ${c.rating_count} | 종류 ${c.types.join(
        ","
      )}`
  )
  .join("\n")}
`.trim();

  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      input: prompt,
      max_output_tokens: 500,
    }),
  });

  if (!res.ok) {
    console.error("OpenAI API error:", await res.text());
    return [];
  }

  const data = await res.json();

  // Responses API는 출력이 여러 조각으로 올 수 있으므로 전부 합친다
 let allText = (data.output ?? [])
  .flatMap((o: any) => o.content ?? [])
  .filter((c: any) => c.type === "output_text")
  .map((c: any) => c.text)
  .join("")
  .trim();

// ```json ... ``` 제거
  allText = allText
    .replace(/```json/i, "")
    .replace(/```/g, "")
    .trim();

  try {
    const parsed = JSON.parse(allText);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error("JSON parse failed. Cleaned AI text:", allText);
    return [];
  }

}


export async function POST(req: Request) {
  const body = await req.json();
  const selected = body.selected || {};
  const origin = req.headers.get("origin") || "http://localhost:3000";
  const placesRes = await fetch(`${origin}/api/places`);
  const placesJson = await placesRes.json();

  const candidates = placesJson.places.map((p: any) => {
    const distKm = haversineKm(37.247329, 127.078425, p.location.latitude, p.location.longitude);
    return {
      id: p.id,
      name: p.displayName.text,
      distKm: Number(distKm.toFixed(2)),
      rating: p.rating || 0,
      rating_count: p.userRatingCount || 0,
      types: p.types || [],
      map_link: p.googleMapsUri,
    };
  })
  .filter((r: any) => r.distKm < 1.8)
  .sort((a: any, b: any) => b.rating - a.rating)
  .slice(0, 10); // 후보 10개

  //  여기서 AI에게 판정 맡김
  const aiPicks = await pickTopWithAI(selected, candidates);

  // 프론트 형식으로 변환
  const results = aiPicks.map((p: any) => {
    const full = candidates.find((c: any) => c.name === p.name);
    return {
      ...full,
      reason: p.reason,
      tags: p.tags,
    };
  });

  return NextResponse.json({ results });
}


