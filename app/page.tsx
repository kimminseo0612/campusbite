"use client";

import { useMemo, useState } from "react";

type Result = {
  id: string;
  name: string;
  reason?: string;
  tags?: string[];
  rating: number;
  rating_count: number;
  map_link: string;
  distKm?: number;
};

const CHIP_OPTIONS = [
  { key: "solo", label: "혼밥" },
  { key: "fast", label: "빨리" },
  { key: "cheap", label: "가성비" },
  { key: "spicy", label: "매운거" },
  { key: "soup", label: "국물" },
  { key: "healthy", label: "건강" },
  { key: "date", label: "데이트" },
  { key: "korean", label: "한식" },
  { key: "chinese", label: "중식" },
  { key: "japanese", label: "일식" },
  { key: "cuisine", label: "양식" }
] as const;

export default function Home() {
  const [selected, setSelected] = useState<Record<string, boolean>>({
  solo: false,
  fast: false,
  cheap: false,
  spicy: false,
  soup: false,
  healthy: false,
  date: false,
  korean: false,
  chinese: false,
  japanese: false,
  cuisine: false,
});

  const [prioritizeRating, setPrioritizeRating] = useState(true);
  const [loading, setLoading] = useState(false);

  // 지금은 결과 더미(나중에 API 연결하면 setResults로 교체)
  const [results, setResults] = useState<Result[]>([]);

  const selectedLabels = useMemo(() => {
    return CHIP_OPTIONS.filter((o) => selected[o.key]).map((o) => o.label);
  }, [selected]);

  function toggle(key: string) {
    setSelected((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function onRecommend() {
  setLoading(true);
  try {
    const res = await fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ selected, prioritizeRating }),
    });

    const text = await res.text();          // 응답을 일단 문자열로 받고
    console.log("raw response:", text);     // 콘솔에 그대로 출력

    if (!res.ok) {
      throw new Error("API Error: " + text);
    }

    const data = JSON.parse(text);          // 그 다음 JSON으로 직접 파싱
    setResults(Array.isArray(data?.results) ? data.results : []);

  } finally {
    setLoading(false);
  }
}



  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      {/* 상단 바 */}
      <header className="mx-auto w-full max-w-3xl px-4 pt-10">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                오늘 뭐먹지? - 경희대(국캠) 도보 15분 점메추
              </h1>
              <p className="mt-1 text-sm text-zinc-600">
                조건을 선택하면 주변 맛집 후보 중에서 추천해줘요.
              </p>
            </div>
            <span className="inline-flex items-center rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">
              MVP
            </span>
          </div>

          {/* 옵션 칩 */}
          <div className="mt-5 flex flex-wrap gap-2">
            {CHIP_OPTIONS.map((o) => {
              const on = selected[o.key];
              return (
                <button
                  key={o.key}
                  onClick={() => toggle(o.key)}
                  className={[
                    "rounded-full px-4 py-2 text-sm font-semibold transition",
                    "border",
                    on
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50",
                  ].join(" ")}
                >
                  {o.label}
                </button>
              );
            })}
          </div>

          {/* 평점 우선 */}
          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="text-sm text-zinc-600">
              선택:{" "}
              <span className="font-semibold text-zinc-900">
                {selectedLabels.length ? selectedLabels.join(", ") : "없음"}
              </span>
            </div>

            <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700">
              <input
                type="checkbox"
                checked={prioritizeRating}
                onChange={(e) => setPrioritizeRating(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              평점 우선
            </label>
          </div>

          {/* 추천 버튼 */}
          <button
            onClick={onRecommend}
            disabled={loading}
            className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "추천 생성 중..." : "추천받기"}
          </button>
        </div>
      </header>

      {/* 결과 */}
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold">추천 결과</h2>
            <p className="text-xs text-zinc-500">
              {prioritizeRating ? "평점 반영" : "평점 미반영"}
            </p>
          </div>

          {results.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-zinc-200 p-6 text-center">
              <p className="text-sm text-zinc-600">
                아직 추천이 없어요. 위에서 조건을 고르고 추천받기를 눌러보세요!
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {results.map((r, idx) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-zinc-200 p-4 transition hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-zinc-100 text-xs font-extrabold text-zinc-700">
                          {idx + 1}
                        </span>
                        <h3 className="text-base font-extrabold">{r.name}</h3>
                      </div>

                     {r.reason && (
                      <p className="mt-2 text-sm text-zinc-700">{r.reason}</p>
                      )}


                     <div className="mt-3 flex flex-wrap gap-2">
                    {(r.tags ?? []).map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700"
                    >
                    #{t}
                    </span>
                    ))}
                      </div>

                    </div>

                    <div className="text-right">
                      <div className="text-sm font-extrabold">
                        {r.rating.toFixed(1)}
                        <span className="ml-1 text-xs font-semibold text-zinc-500">
                          ({r.rating_count})
                        </span>
                      </div>
                      <a
                        href={r.map_link}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block rounded-lg border border-zinc-200 px-3 py-2 text-xs font-extrabold text-zinc-800 hover:bg-zinc-50"
                      >
                        지도 열기
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 하단 작은 힌트 */}
        <p className="mt-4 text-center text-xs text-zinc-500">
          사용해주셔서 감사합니다. 즐거운 식사 되세요.
        </p>
      </main>
    </div>
  );
}
