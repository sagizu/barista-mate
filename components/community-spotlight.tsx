"use client";

import { useEffect, useState } from "react";
import { collection, query, getDocs, limit } from "firebase/firestore";
import { db } from "@/firebase-config";
import type { RoastLevel, SavedBean } from "@/lib/types";
import { communityCache } from "@/lib/community-cache";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, PlusCircle } from "lucide-react";
import { RoastRatingInput } from "./roast-rating-input";

interface CommunitySpotlightProps {
  onSelectBean?: (bean: Partial<SavedBean>) => void;
}

export function CommunitySpotlight({ onSelectBean }: CommunitySpotlightProps = {}) {
  const [allValidBeans, setAllValidBeans] = useState<(SavedBean & { userId: string })[]>([]);
  const [spotlightBeans, setSpotlightBeans] = useState<(SavedBean & { userId: string })[]>([]);
  const [loading, setLoading] = useState(true);

  const shuffleAndSet = (beans: (SavedBean & { userId: string })[]) => {
    if (beans.length === 0) return;
    const beansToShuffle = [...beans];
    for (let i = beansToShuffle.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [beansToShuffle[i], beansToShuffle[j]] = [beansToShuffle[j], beansToShuffle[i]];
    }
    setSpotlightBeans(beansToShuffle.slice(0, 3));
  };

  useEffect(() => {
    async function fetchSpotlight() {
      if (communityCache.isValid()) {
        const cachedBeans = communityCache.getBeans();
        setAllValidBeans(cachedBeans);
        shuffleAndSet(cachedBeans);
        setLoading(false);
        return;
      }

      try {
        const beansQuery = query(
          collection(db, 'global_beans'),
          limit(50)
        );

        const snapshot = await getDocs(beansQuery);

        const validBeans: (SavedBean & { userId: string })[] = [];
        const seenBeans = new Set<string>();

        for (const doc of snapshot.docs) {
          if (validBeans.length >= 20) break;

          const data = doc.data() as Partial<SavedBean>;
          const roasterName = String(data.roasterName || '').trim();
          const beanName = String(data.beanName || '').trim();
          const parsedRoast = typeof data.roastLevel === 'number' ? data.roastLevel : Number(data.roastLevel);

          if (!roasterName || !beanName) continue;
          if (!data.flavorTags || data.flavorTags.length === 0) continue;
          if (!parsedRoast || Number.isNaN(parsedRoast) || parsedRoast < 1 || parsedRoast > 5) continue;

          const uniqueKey = `${roasterName}-${beanName}`.toLowerCase();
          if (seenBeans.has(uniqueKey)) continue;

          seenBeans.add(uniqueKey);
          validBeans.push({
            id: doc.id,
            userId: '',
            roasterName,
            beanName,
            grindSetting: data.grindSetting || '',
            roastLevel: parsedRoast as RoastLevel,
            flavorTags: data.flavorTags,
            createdAt: data.createdAt || '',
          });
        }
        communityCache.setBeans(validBeans);
        setAllValidBeans(validBeans);
        shuffleAndSet(validBeans);
      } catch (error: any) {
        if (error?.code !== 'permission-denied') {
          console.error("Error fetching community spotlight:", error);
        }
      } finally {
        setLoading(false);
      }
    }

    fetchSpotlight();
  }, []);

  useEffect(() => {
    const handleFocus = () => shuffleAndSet(allValidBeans);
    window.addEventListener("focus", handleFocus);
    // Also re-shuffle if visibility changes to 'visible' (simulates tab-switching)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        shuffleAndSet(allValidBeans);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [allValidBeans]);

  if (loading) {
    return (
      <div className="mt-12 space-y-4 border-t border-[#3E2C22] pt-8">
        <h3 className="text-xl font-semibold text-[#E6D2B5] flex items-center gap-2">
          <Users className="h-5 w-5 text-[#C67C4E]" />
          מה הקהילה שותה?
        </h3>
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-28 w-full rounded-xl bg-[#1F1712] border border-[#3E2C22]" />)}
        </div>
      </div>
    );
  }

  if (spotlightBeans.length === 0) return null;

  return (
    <div className="mt-12 space-y-4 border-t border-[#3E2C22] pt-8">
      <h3 className="text-xl font-semibold text-[#E6D2B5] flex items-center gap-2">
        <Users className="h-5 w-5 text-[#C67C4E]" />
        מה הקהילה שותה?
      </h3>
      <div className="grid gap-4 md:grid-cols-3">
        {spotlightBeans.map((bean) => (
          <Card key={bean.id} className="bg-[#1F1712] border-[#3E2C22] transition-colors hover:border-[#C67C4E]/30">
            <CardContent className="p-4 flex flex-col gap-3 text-right">
              <div>
                <p className="text-xs text-[#C67C4E] font-medium mb-1">{bean.roasterName}</p>
                <h4 className="font-semibold text-[#E6D2B5]">{bean.beanName}</h4>
              </div>

              {bean.roastLevel && (
                <div className="flex items-center gap-1.5 justify-start">
                  <span className="text-xs font-medium text-[#EAE0D5]/80">קלייה:</span>
                  <RoastRatingInput rating={bean.roastLevel} onRatingChange={() => {}} disabled size="sm" />
                </div>
              )}

              {bean.flavorTags && bean.flavorTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 justify-start">
                  {bean.flavorTags.map((tag) => (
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
