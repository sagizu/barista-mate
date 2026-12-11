"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, query, where, getDocs, limit } from "firebase/firestore";
import { db } from "@/firebase-config";
import type { SavedBean } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, PlusCircle } from "lucide-react";
import { RoastRatingInput } from "./roast-rating-input";

const SUGGESTIONS_CACHE_TTL_MS = 5 * 60 * 1000;
const suggestionsCache = new Map<string, { data: any[]; fetchedAt: number }>();

interface BeanSuggestionsProps {
  userBeans: SavedBean[];
  onSelectBean?: (bean: Partial<SavedBean>) => void;
}

export function BeanSuggestions({ userBeans, onSelectBean }: BeanSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const tasteSummary = useMemo(() => {
    const flavorCounts: Record<string, number> = {};
    let totalRoast = 0;
    let roastWeightSum = 0;
    const userBeanKeys = new Set<string>();

    const positiveBeans = userBeans.filter((b) => b.rating == null || b.rating > 2.5);
    const sourceBeans = positiveBeans.length > 0 ? positiveBeans : userBeans;

    userBeans.forEach((bean) => {
      if (bean.roasterName && bean.beanName) {
        userBeanKeys.add(`${bean.roasterName}-${bean.beanName}`.toLowerCase());
      }
    });

    sourceBeans.forEach((bean) => {
      const weight = (bean.rating && bean.rating >= 4 ? 2 : 1) + (bean.wouldBuyAgain ? 1 : 0);
      if (bean.flavorTags) {
        bean.flavorTags.forEach((tag) => {
          flavorCounts[tag] = (flavorCounts[tag] || 0) + weight;
        });
      }
      if (bean.roastLevel) {
        totalRoast += bean.roastLevel * weight;
        roastWeightSum += weight;
      }
    });

    const avgRoast = roastWeightSum > 0 ? Math.round(totalRoast / roastWeightSum) : 3;
    const sortedFlavors = Object.entries(flavorCounts)
      .sort((a, b) => b[1] - a[1])
      .map((entry) => entry[0])
      .slice(0, 10);

    const signature = `${avgRoast}|${sortedFlavors.join(",")}|${userBeanKeys.size}`;
    return { flavorCounts, avgRoast, sortedFlavors, userBeanKeys, signature };
  }, [userBeans]);

  useEffect(() => {
    async function fetchSuggestions() {
      if (!userBeans || userBeans.length === 0 || tasteSummary.sortedFlavors.length === 0) {
        setSuggestions([]);
        setLoading(false);
        return;
      }

      const cached = suggestionsCache.get(tasteSummary.signature);
      if (cached && Date.now() - cached.fetchedAt < SUGGESTIONS_CACHE_TTL_MS) {
        setSuggestions(cached.data);
        setLoading(false);
        return;
      }

      try {
        const globalBeansRef = collection(db, "global_beans");
        const q = query(
          globalBeansRef,
          where("flavorTags", "array-contains-any", tasteSummary.sortedFlavors),
          limit(50)
        );

        const snapshot = await getDocs(q);
        const candidates: any[] = [];

        snapshot.forEach((doc) => {
          const data = doc.data();
          const uniqueKey = `${data.roasterName}-${data.beanName}`.toLowerCase();

          if (tasteSummary.userBeanKeys.has(uniqueKey)) return;

          let score = 0;
          const matchedFlavors: string[] = [];

          if (Array.isArray(data.flavorTags)) {
            data.flavorTags.forEach((tag: string) => {
              const weight = tasteSummary.flavorCounts[tag];
              if (weight) {
                score += 2 * Math.min(weight, 3);
                matchedFlavors.push(tag);
              }
            });
          }

          if (data.roastLevel) {
            const roastDiff = Math.abs(Number(data.roastLevel) - tasteSummary.avgRoast);
            if (roastDiff === 0) score += 2;
            else if (roastDiff === 1) score += 0.5;
            else if (roastDiff >= 2) score -= 1;
          }

          const reason =
            matchedFlavors.length > 0
              ? `תואם לאהבתך ל${matchedFlavors.slice(0, 2).join(" ו")}`
              : "תואם לדרגת הקלייה המועדפת עליך";

          candidates.push({ id: doc.id, ...data, score, reason });
        });

        candidates.sort((a, b) => b.score - a.score);

        const uniqueCandidates: any[] = [];
        const seenNames = new Set<string>();
        for (const c of candidates) {
          const key = `${c.roasterName}-${c.beanName}`.toLowerCase();
          if (!seenNames.has(key)) {
            seenNames.add(key);
            uniqueCandidates.push(c);
          }
        }

        const top3 = uniqueCandidates.slice(0, 3);
        suggestionsCache.set(tasteSummary.signature, { data: top3, fetchedAt: Date.now() });
        setSuggestions(top3);
      } catch (error: any) {
        if (error?.code !== "permission-denied") {
          console.error("Error fetching bean suggestions:", error);
        }
      } finally {
        setLoading(false);
      }
    }

    fetchSuggestions();
  }, [tasteSummary, userBeans]);

  if (loading) {
    return (
      <div className="mt-8 space-y-4 pt-8">
        <h3 className="text-xl font-semibold text-[#E6D2B5] flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#C67C4E]" />
          המלצות עבורך
        </h3>
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-28 w-full rounded-xl bg-[#1F1712] border border-[#3E2C22]" />)}
        </div>
      </div>
    );
  }

  if (suggestions.length === 0) return null;

  return (
    <div className="mt-8 space-y-4 pt-8">
      <h3 className="text-xl font-semibold text-[#E6D2B5] flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-[#C67C4E]" />
        המלצות עבורך
      </h3>
      <div className="grid gap-4 md:grid-cols-3">
        {suggestions.map((bean) => (
          <Card key={bean.id} className="bg-[#1F1712] border-[#3E2C22] transition-colors hover:border-[#C67C4E]/30 relative overflow-hidden">
             {/* Decorative side accent reflecting "smart recommendation" style */}
             <div className="absolute top-0 right-0 w-1 h-full bg-[#C67C4E]/80"></div>
            <CardContent className="p-4 flex flex-col gap-3 text-right">
              <div>
                <p className="text-xs text-[#C67C4E] font-medium mb-1">{bean.roasterName}</p>
                <h4 className="font-semibold text-[#E6D2B5]">{bean.beanName}</h4>
                {bean.reason && (
                  <p className="text-[11px] text-[#C67C4E]/90 mt-0.5">{bean.reason}</p>
                )}
              </div>

              {bean.roastLevel && (
                <div className="flex items-center gap-1.5 justify-start">
                  <span className="text-xs font-medium text-[#EAE0D5]/80">קלייה:</span>
                  <RoastRatingInput rating={bean.roastLevel} onRatingChange={() => {}} disabled size="sm" />
                </div>
              )}

              {bean.flavorTags && bean.flavorTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 justify-start">
                  {bean.flavorTags.map((tag: string) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#C67C4E]/40 bg-[#C67C4E]/10 px-2.5 py-1 text-[11px] text-[#E6D2B5]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {onSelectBean && (
                <div className="pt-2 mt-auto flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs border-[#C67C4E]/40 text-[#E6D2B5] hover:bg-[#C67C4E]/15"
                    onClick={() =>
                      onSelectBean({
                        roasterName: bean.roasterName,
                        beanName: bean.beanName,
                        roastLevel: bean.roastLevel ? (Number(bean.roastLevel) as any) : null,
                        flavorTags: bean.flavorTags || [],
                      })
                    }
                  >
                    <PlusCircle className="h-3.5 w-3.5 ml-1 text-[#C67C4E]" />
                    הוסף לספרייה
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
