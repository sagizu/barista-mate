
"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Calculator, BookMarked, Timer, Square, Target, Check, Share2, Thermometer, RotateCcw, Star, Image as ImageIcon, Droplet } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calculateSmartDialIn, getRecipeGuidance, type DialInResult, type DrinkType, type TasteFeedback } from "@/lib/dial-in";
import { evaluateBeanFreshness } from "@/lib/freshness";
import { saveLastShot, updateBean, getRecentShots } from "@/lib/firestore";
import { trackEvent } from "@/lib/analytics";
import { showToast } from "@/lib/toast";
import { buildBeanShareUrl, generateBeanShareImage, shareImageOrDownload } from "@/lib/share-card";
import { signInWithGoogle } from "@/lib/auth";
import { db, auth } from "@/firebase-config";
import { doc, getDoc } from "firebase/firestore";
import { AddBeanDialog } from "@/components/add-bean-dialog";
import { RoastRatingInput } from "@/components/roast-rating-input";
import { cn } from "@/lib/utils";
import type { SavedBean, RoastLevel, DialInRecord } from "@/lib/types";
import { Label } from "./ui/label";

import { RistrettoIcon } from "./ui/ristretto-icon";
import { EspressoIcon } from "./ui/espresso-icon";
import { LungoIcon } from "./ui/lungo-icon";

const feedbackStyles = {
  perfect: "bg-emerald-900/40 text-emerald-200 border-emerald-700/50",
  good: "bg-amber-900/40 text-amber-200 border-amber-700/50",
  bad: "bg-red-900/40 text-red-200 border-red-700/50",
};

const drinkOptions: { type: DrinkType, label: string, ratio: string, Icon: React.ElementType }[] = [
    { type: 'ristretto', label: 'ריסטרטו', ratio: '1:1.5', Icon: RistrettoIcon },
    { type: 'espresso', label: 'אספרסו', ratio: '1:2', Icon: EspressoIcon },
    { type: 'lungo', label: 'לונגו', ratio: '1:3', Icon: LungoIcon },
];

const translateDrinkType = (type: DrinkType) => {
    switch (type) {
        case 'ristretto':
            return 'ריסטרטו';
        case 'espresso':
            return 'אספרסו';
        case 'lungo':
            return 'לונגו';
        default:
            return type;
    }
};

interface SmartDialInProps {
    activeBean?: SavedBean | null;
    grinderName?: string;
    machineName?: string;
    isDemo?: boolean;
    defaultDrinkType?: DrinkType;
    defaultRoastLevel?: number;
}

export function SmartDialIn({
    activeBean,
    grinderName,
    machineName,
    isDemo = false,
    defaultDrinkType,
    defaultRoastLevel = 0,
}: SmartDialInProps = {}) {
    const [drinkType, setDrinkType] = useState<DrinkType | null>(
        activeBean?.bestRecipe?.drinkType || defaultDrinkType || null
    );
    const [roastLevel, setRoastLevel] = useState<number>(
        activeBean?.roastLevel || defaultRoastLevel || 0
    );
    const [grindInput, setGrindInput] = useState<string>(
        activeBean?.bestRecipe?.grindSetting || activeBean?.grindSetting || ""
    );
    const [grindSaved, setGrindSaved] = useState(false);
    const [bestRecipeSaved, setBestRecipeSaved] = useState(false);
    const [doseGrams, setDoseGrams] = useState<string>(
        activeBean?.bestRecipe?.dose
            ? String(activeBean.bestRecipe.dose)
            : activeBean?.dose
            ? String(activeBean.dose)
            : ""
    );
    const [yieldGrams, setYieldGrams] = useState<string>(
        activeBean?.bestRecipe?.yieldGrams ? String(activeBean.bestRecipe.yieldGrams) : ""
    );
    const [manualTimeInput, setManualTimeInput] = useState<string>("");
    const [tasteFeedback, setTasteFeedback] = useState<TasteFeedback | null>(null);
    const [recentShots, setRecentShots] = useState<DialInRecord[]>([]);
    const currentShotHistoryIdRef = useRef<string | null>(null);
    const effectiveGrinder = activeBean?.grinderName || grinderName || "";

    useEffect(() => {
        if (activeBean) {
            if (activeBean.roastLevel) {
                setRoastLevel(activeBean.roastLevel);
            }
            if (activeBean.bestRecipe?.drinkType) {
                setDrinkType(activeBean.bestRecipe.drinkType);
            }
            setGrindInput(activeBean.bestRecipe?.grindSetting || activeBean.grindSetting || "");
            setDoseGrams(
                activeBean.bestRecipe?.dose
                    ? String(activeBean.bestRecipe.dose)
                    : activeBean.dose
                    ? String(activeBean.dose)
                    : ""
            );
            setYieldGrams(
                activeBean.bestRecipe?.yieldGrams ? String(activeBean.bestRecipe.yieldGrams) : ""
            );
        }
    }, [activeBean]);
  
    const [timer, setTimer] = useState(0);
    const [preInfusionSeconds, setPreInfusionSeconds] = useState<number | null>(null);
    const [isTimerRunning, setIsTimerRunning] = useState(false);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const startTimeRef = useRef<number | null>(null);
    const preInfusionRef = useRef<number | null>(null);
  
    const [result, setResult] = useState<DialInResult | null>(null);
    const [addBeanOpen, setAddBeanOpen] = useState(false);
    const [beanForDialog, setBeanForDialog] = useState<Partial<SavedBean> | null>(null);
    const [lastShot, setLastShot] = useState<any>(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) {
                clearInterval(timerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        const fetchLastShot = async () => {
            if (auth.currentUser) {
                try {
                    const lastShotRef = doc(db, 'users', auth.currentUser.uid, 'lastShot', 'current');
                    const docSnap = await getDoc(lastShotRef);
                    if (docSnap.exists()) {
                        const data = docSnap.data();
                        setLastShot(data);
                        // Pre-fill returning user's last drink & roast for 1-tap morning readiness
                        if (data?.drinkType) {
                            setDrinkType((prev) => prev || (data.drinkType as DrinkType));
                        }
                        if (data?.roastLevel) {
                            setRoastLevel((prev) => (prev > 0 ? prev : Number(data.roastLevel)));
                        }
                    }
                } catch (err) {
                    console.error("Failed to fetch last shot:", err);
                }
            }
        };
        fetchLastShot();
    }, []);

    useEffect(() => {
        if (!auth.currentUser || isDemo) return;
        getRecentShots?.(activeBean?.id || null).then((shots) => {
            if (Array.isArray(shots)) {
                setRecentShots(shots);
            }
        });
    }, [activeBean?.id, isDemo]);

  const handleCalculate = useCallback((finalTime: number, selectedTaste?: TasteFeedback | null) => {
    if (!drinkType || roastLevel === 0) return;
    const parsedDoseVal = doseGrams ? parseFloat(doseGrams) : undefined;
    const parsedYieldVal = yieldGrams ? parseFloat(yieldGrams) : undefined;
    const trimmedGrind = grindInput.trim();
    const recordedPreInfusion = preInfusionRef.current;
    const dialOptions = {
      ...(parsedDoseVal && parsedDoseVal > 0 ? { dose: parsedDoseVal } : {}),
      ...(parsedYieldVal && parsedYieldVal > 0 ? { yieldGrams: parsedYieldVal } : {}),
      ...(recordedPreInfusion && recordedPreInfusion > 0 ? { preInfusionSeconds: recordedPreInfusion } : {}),
      ...(selectedTaste ? { taste: selectedTaste } : {}),
    };
    const res =
      Object.keys(dialOptions).length > 0
        ? calculateSmartDialIn(drinkType, roastLevel, finalTime, dialOptions)
        : calculateSmartDialIn(drinkType, roastLevel, finalTime);
    setResult(res);
    if (!selectedTaste) {
      setTasteFeedback(null);
    }
    const newShot: Omit<DialInRecord, 'createdAt' | 'id'> = {
        drinkType,
        roastLevel,
        time: finalTime,
        targetTime: res.targetTime,
        feedback: res.feedback,
        advice: res.advice,
        ...(trimmedGrind ? { grindSetting: trimmedGrind } : {}),
        ...(effectiveGrinder ? { grinderName: effectiveGrinder } : {}),
        ...(parsedDoseVal && parsedDoseVal > 0 ? { dose: parsedDoseVal } : {}),
        ...(parsedYieldVal && parsedYieldVal > 0 ? { yieldGrams: parsedYieldVal } : {}),
        ...(recordedPreInfusion && recordedPreInfusion > 0 ? { preInfusionSeconds: recordedPreInfusion } : {}),
        ...(selectedTaste ? { tasteFeedback: selectedTaste } : {}),
        ...(activeBean?.id ? { beanId: activeBean.id } : {}),
    };
    const isTasteUpdate = Boolean(selectedTaste);
    if (!isTasteUpdate) {
      currentShotHistoryIdRef.current = null;
      setBestRecipeSaved(false);
    }
    if (!isDemo) {
      const existingId = isTasteUpdate ? currentShotHistoryIdRef.current : null;
      const savePromise = existingId
        ? saveLastShot(newShot, existingId)
        : saveLastShot(newShot);
      Promise.resolve(savePromise)
        .then((savedId) => {
          if (typeof savedId === 'string' && savedId) {
            currentShotHistoryIdRef.current = savedId;
          }
        })
        .catch((err) => {
          console.error("Failed to save last shot:", err);
        });
      // Automatically deduct dose from active bean's remaining grams on new shots
      if (!isTasteUpdate && activeBean?.id && (activeBean.remainingGrams != null || activeBean.bagWeightGrams)) {
        const currentRemaining = activeBean.remainingGrams ?? activeBean.bagWeightGrams ?? 0;
        const shotDose = parsedDoseVal && parsedDoseVal > 0 ? parsedDoseVal : (activeBean.dose || 18);
        if (currentRemaining > 0) {
          const nextRemaining = Math.max(0, Math.round(currentRemaining - shotDose));
          Promise.resolve(updateBean(activeBean.id, { remainingGrams: nextRemaining })).catch(() => {});
        }
      }
      setRecentShots((prev) => {
        const entry: DialInRecord = {
          ...newShot,
          ...(existingId ? { id: existingId } : {}),
          createdAt: new Date().toISOString(),
        };
        if (isTasteUpdate && prev.length > 0) {
          return [entry, ...prev.slice(1)];
        }
        return [entry, ...prev].slice(0, 5);
      });
    }
    trackEvent('dial_in_completed', { drink_type: drinkType, feedback: res.feedback });
    setLastShot(newShot);
  }, [drinkType, roastLevel, isDemo, doseGrams, yieldGrams, grindInput, activeBean, effectiveGrinder]);

  const handleTimerToggle = useCallback(() => {
    if (isTimerRunning) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsTimerRunning(false);
      const elapsed =
        startTimeRef.current !== null
          ? (Date.now() - startTimeRef.current) / 1000
          : timer;
      startTimeRef.current = null;
      setTimer(elapsed);
      handleCalculate(elapsed);
    } else {
      setTimer(0);
      setPreInfusionSeconds(null);
      preInfusionRef.current = null;
      setResult(null);
      setIsTimerRunning(true);
      const startedAt = Date.now();
      startTimeRef.current = startedAt;
      timerRef.current = setInterval(() => {
        if (startTimeRef.current !== null) {
          setTimer((Date.now() - startTimeRef.current) / 1000);
        }
      }, 100);
    }
  }, [isTimerRunning, timer, handleCalculate]);

  const handleFirstDrop = () => {
    if (!isTimerRunning || preInfusionRef.current !== null) return;
    const elapsed =
      startTimeRef.current !== null
        ? Number(((Date.now() - startTimeRef.current) / 1000).toFixed(1))
        : Number(timer.toFixed(1));
    preInfusionRef.current = elapsed;
    setPreInfusionSeconds(elapsed);
  };

  const handleResetTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    startTimeRef.current = null;
    preInfusionRef.current = null;
    setPreInfusionSeconds(null);
    setIsTimerRunning(false);
    setTimer(0);
    setResult(null);
    setTasteFeedback(null);
  };

  const handleSaveToLibrary = async () => {
    if (isDemo && !auth.currentUser) {
      await signInWithGoogle();
      return;
    }
    const parsedDoseVal = doseGrams ? parseFloat(doseGrams) : undefined;
    const beanData: Partial<SavedBean> = {
      roastLevel: roastLevel as RoastLevel,
      grindSetting: grindInput.trim() || undefined,
      ...(parsedDoseVal && parsedDoseVal > 0 ? { dose: parsedDoseVal } : {}),
    };
    setBeanForDialog(beanData);
    setAddBeanOpen(true);
  };

  const handleUpdateActiveBeanGrind = async () => {
    if (!activeBean?.id) return;
    try {
      const parsedDoseVal = doseGrams ? parseFloat(doseGrams) : undefined;
      await updateBean(activeBean.id, {
        grindSetting: grindInput.trim() || null,
        ...(effectiveGrinder ? { grinderName: effectiveGrinder } : {}),
        ...(parsedDoseVal && parsedDoseVal > 0 ? { dose: parsedDoseVal } : {}),
      });
      setGrindSaved(true);
      showToast("הטחינה עודכנה לפול הפעיל", "success");
      setTimeout(() => setGrindSaved(false), 2500);
    } catch (err) {
      console.error("Failed to update active bean grind:", err);
      showToast("שגיאה בעדכון הפול הפעיל", "error");
    }
  };

  const handleSaveBestRecipe = async () => {
    if (!activeBean?.id || !result || !drinkType) return;
    try {
      const parsedDoseVal = doseGrams ? parseFloat(doseGrams) : undefined;
      const parsedYieldVal = yieldGrams ? parseFloat(yieldGrams) : undefined;
      const trimmedGrind = grindInput.trim() || activeBean.grindSetting || null;
      await updateBean(activeBean.id, {
        grindSetting: trimmedGrind,
        ...(effectiveGrinder ? { grinderName: effectiveGrinder } : {}),
        ...(parsedDoseVal && parsedDoseVal > 0 ? { dose: parsedDoseVal } : {}),
        bestRecipe: {
          drinkType,
          grindSetting: trimmedGrind,
          grinderName: effectiveGrinder || null,
          dose: parsedDoseVal && parsedDoseVal > 0 ? parsedDoseVal : null,
          yieldGrams: parsedYieldVal && parsedYieldVal > 0 ? parsedYieldVal : null,
          time: Number(result.actualTime.toFixed(1)),
        },
      });
      setBestRecipeSaved(true);
      showToast("המתכון המנצח נשמר לפול הפעיל ⭐", "success");
    } catch (err) {
      console.error("Failed to save best recipe:", err);
      showToast("שגיאה בשמירת המתכון המנצח", "error");
    }
  };

  const handleSharePerfectShot = async () => {
    if (!result) return;
    trackEvent('share_clicked', { source: 'smart_dial_in' });
    const parsedDoseNum = doseGrams && parseFloat(doseGrams) > 0 ? parseFloat(doseGrams) : undefined;
    const parsedYieldNum = yieldGrams && parseFloat(yieldGrams) > 0 ? parseFloat(yieldGrams) : undefined;
    const ratioNum =
      parsedDoseNum && parsedYieldNum
        ? ` (יחס 1:${(parsedYieldNum / parsedDoseNum).toFixed(1)})`
        : '';
    const shareUrl = activeBean
      ? buildBeanShareUrl({
          roasterName: activeBean.roasterName,
          beanName: activeBean.beanName,
          roastLevel: activeBean.roastLevel,
          grindSetting: grindInput.trim() || activeBean.grindSetting,
          grinderName: effectiveGrinder || null,
          dose: parsedDoseNum,
          yieldGrams: parsedYieldNum,
          time: result.actualTime,
          drinkType,
          flavorTags: activeBean.flavorTags,
          utmSource: 'whatsapp_share',
        })
      : 'https://barista-mate.vercel.app/dial-in';

    const grindLine = grindInput.trim()
      ? `דרגת טחינה: ${grindInput.trim()}${effectiveGrinder ? ` (${effectiveGrinder})` : ''}\n`
      : '';
    const text = activeBean
      ? `פגעתי בול עם ${activeBean.beanName} (${activeBean.roasterName}) ב-${result.actualTime.toFixed(1)} שניות${ratioNum}! ☕\n${grindLine}לחץ להוסיף את המתכון לספרייה שלך:\n${shareUrl}`
      : `חילוץ מושלם של ${translateDrinkType(drinkType || 'espresso')} ב-${result.actualTime.toFixed(1)} שניות${ratioNum} עם Barista Mate ☕\n${shareUrl}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'מתכון אספרסו מוצלח - Barista Mate', text, url: shareUrl });
      } catch {
        // User cancelled share
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      showToast('המתכון הועתק ללוח!', 'success');
    }
  };

  const handleShareStoryCard = async () => {
    if (!result) return;
    trackEvent('share_clicked', { source: 'smart_dial_in_story' });
    const parsedDoseNum = doseGrams && parseFloat(doseGrams) > 0 ? parseFloat(doseGrams) : undefined;
    const parsedYieldNum = yieldGrams && parseFloat(yieldGrams) > 0 ? parseFloat(yieldGrams) : undefined;
    try {
      const file = await generateBeanShareImage(
        {
          roasterName: activeBean?.roasterName || 'Barista Mate',
          beanName: activeBean?.beanName || translateDrinkType(drinkType || 'espresso'),
          roastLevel: (roastLevel || activeBean?.roastLevel || 3) as RoastLevel,
          grindSetting: grindInput.trim() || activeBean?.grindSetting || null,
          grinderName: effectiveGrinder || null,
          flavorTags: activeBean?.flavorTags || [],
          dose: parsedDoseNum,
        },
        {
          format: 'story',
          grinderName: effectiveGrinder || null,
          dose: parsedDoseNum,
          yieldGrams: parsedYieldNum,
          time: result.actualTime,
        }
      );
      const outcome = await shareImageOrDownload(
        file,
        `מתכון אספרסו ב-${result.actualTime.toFixed(1)}s · Barista Mate`,
        'מתכון אספרסו לסטורי',
        'https://barista-mate.vercel.app/'
      );
      if (outcome === 'downloaded') {
        showToast('כרטיס הסטורי (9:16) הורד למכשיר!', 'success');
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.error('Error generating story card:', err);
        showToast('לא ניתן לייצר כרטיס סטורי כרגע.', 'error');
      }
    }
  };

  const parsedDose = doseGrams ? parseFloat(doseGrams) : 0;
  const parsedYield = yieldGrams ? parseFloat(yieldGrams) : 0;
  const liveRatio = parsedDose > 0 && parsedYield > 0 ? (parsedYield / parsedDose).toFixed(1) : null;

  const handleDialogClose = () => {
    setAddBeanOpen(false);
    setBeanForDialog(null);
  };

  const isReady = Boolean(drinkType && roastLevel > 0);
  const freshnessInfo = activeBean
    ? evaluateBeanFreshness({
        roastDate: activeBean.roastDate,
        openedDate: activeBean.openedDate,
        roastLevel: activeBean.roastLevel,
      })
    : null;
  const recipeGuidance =
    drinkType && roastLevel > 0
      ? getRecipeGuidance(drinkType, roastLevel, parsedDose > 0 ? parsedDose : undefined)
      : null;

  useEffect(() => {
    if (!isReady || addBeanOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        tagName === 'BUTTON' ||
        target?.isContentEditable ||
        target?.getAttribute('role') === 'radio'
      ) {
        return;
      }
      e.preventDefault();
      handleTimerToggle();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReady, addBeanOpen, handleTimerToggle]);

  const targetProgressPercent = recipeGuidance
    ? Math.min(100, (timer / (recipeGuidance.targetTime * 1.25)) * 100)
    : 0;
  const progressBarColor = !recipeGuidance
    ? "bg-[#C67C4E]"
    : timer >= recipeGuidance.targetTime * 0.92 && timer <= recipeGuidance.targetTime * 1.08
    ? "bg-emerald-500"
    : timer > recipeGuidance.targetTime * 1.15
    ? "bg-red-500"
    : "bg-[#C67C4E]";
  
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#E6D2B5]">
            <Calculator className="h-5 w-5 text-[#C67C4E]" />
            כיול חכם
          </CardTitle>
          <CardDescription>
            בחר סוג משקה ודרגת קלייה, מדוד את זמן החילוץ וקבל המלצה מדויקת.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {activeBean && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C67C4E]/30 bg-[#C67C4E]/10 px-3 py-2 text-xs text-[#E6D2B5]">
              <span className="flex items-center gap-1.5 font-medium">
                <Target className="h-3.5 w-3.5 text-[#C67C4E]" />
                פול פעיל: {activeBean.roasterName} · {activeBean.beanName}
              </span>
              <span className="text-[#EAE0D5]/85">
                {activeBean.grindSetting ? `טחינה: ${activeBean.grindSetting}` : ''}
                {effectiveGrinder ? `${activeBean.grindSetting ? ' · ' : ''}${effectiveGrinder}` : ''}
                {machineName && !activeBean.grindSetting && !effectiveGrinder ? machineName : ''}
              </span>
            </div>
          )}
          {freshnessInfo?.dialInTip && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 px-3 py-2 text-xs text-amber-200 text-right">
              💡 {freshnessInfo.dialInTip}
            </div>
          )}
          {lastShot && (
            <div className="text-sm text-[#EAE0D5]/75 text-center">
                חישוב אחרון: {translateDrinkType(lastShot.drinkType)} | קלייה: {lastShot.roastLevel} | {lastShot.time.toFixed(1)} שניות
            </div>
          )}
          <div>
            <Label className="mb-3 block">1. בחר סוג משקה</Label>
            <div className="grid grid-cols-3 gap-2">
              {drinkOptions.map(({ type, label, ratio, Icon }) => (
                <Button
                  key={type}
                  variant={drinkType === type ? "default" : "outline"}
                  aria-pressed={drinkType === type}
                  onClick={() => setDrinkType(type)}
                  className="flex-col h-24 sm:h-28"
                >
                  <Icon className="h-8 w-8 sm:h-10 sm:w-10 mb-1" />
                  <span className="font-semibold">{label}</span>
                  <span dir="ltr" className="text-xs opacity-80 inline-block">{ratio}</span>
                </Button>
              ))}
            </div>
          </div>

          <div>
            <Label className="mb-3 block">2. דרגת קלייה</Label>
            <RoastRatingInput rating={roastLevel} onRatingChange={setRoastLevel} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="dial-dose" className="text-xs text-[#EAE0D5]/80">מנת קפה (גרם · אופציונלי)</Label>
              <Input
                id="dial-dose"
                type="number"
                inputMode="decimal"
                step="0.1"
                placeholder="למשל 18"
                value={doseGrams}
                onChange={(e) => setDoseGrams(e.target.value)}
                className="mt-1 h-9 bg-[#1F1712] border-[#3E2C22]"
              />
            </div>
            <div>
              <Label htmlFor="dial-yield" className="text-xs text-[#EAE0D5]/80">משקל משקה (גרם · אופציונלי)</Label>
              <Input
                id="dial-yield"
                type="number"
                inputMode="decimal"
                step="0.1"
                placeholder="למשל 36"
                value={yieldGrams}
                onChange={(e) => setYieldGrams(e.target.value)}
                className="mt-1 h-9 bg-[#1F1712] border-[#3E2C22]"
              />
            </div>
          </div>
          {liveRatio && (
            <p className="text-xs text-center text-[#C67C4E] font-medium">
              יחס חליטה: <strong dir="ltr" className="inline-block">1:{liveRatio}</strong> (<span dir="ltr" className="inline-block">{parsedDose}g → {parsedYield}g</span>)
            </p>
          )}
          
          {recipeGuidance && (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-lg border border-[#3E2C22] bg-[#1F1712]/80 px-3 py-2 text-xs text-[#E6D2B5]">
              <span className="inline-flex items-center gap-1">
                <Target className="h-3.5 w-3.5 text-[#C67C4E]" />
                יעד: <strong dir="ltr">{recipeGuidance.targetTime}s</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Thermometer className="h-3.5 w-3.5 text-[#C67C4E]" />
                טמפרטורה: <strong dir="ltr">{recipeGuidance.recommendedTemp}</strong>
              </span>
              {recipeGuidance.recommendedYield !== undefined && (
                <span className="inline-flex items-center gap-1.5">
                  משקה מומלץ: <strong dir="ltr">{recipeGuidance.recommendedYield}g</strong>
                  {yieldGrams !== String(recipeGuidance.recommendedYield) && (
                    <button
                      type="button"
                      onClick={() => setYieldGrams(String(recipeGuidance.recommendedYield))}
                      className="rounded bg-[#C67C4E]/20 px-1.5 py-0.5 text-[11px] font-semibold text-[#C67C4E] hover:bg-[#C67C4E]/30 transition-colors"
                    >
                      מלא
                    </button>
                  )}
                </span>
              )}
            </div>
          )}

          <div className="text-center space-y-3">
            <div className="flex items-center justify-center gap-3">
              <Button
                onClick={handleTimerToggle}
                disabled={!isReady}
                size="lg"
                aria-label={isTimerRunning ? 'עצור טיימר חליטה' : 'התחל טיימר חליטה'}
                className="h-24 w-24 rounded-full flex-col gap-1 shadow-lg"
              >
                {isTimerRunning ? <Square className="h-8 w-8" /> : <Timer className="h-8 w-8" />}
                <span>{isTimerRunning ? 'עצור' : 'התחל'}</span>
              </Button>
              {isTimerRunning && preInfusionSeconds === null && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleFirstDrop}
                  className="h-10 rounded-full border-[#C67C4E]/50 bg-[#1F1712] text-xs text-[#E6D2B5] hover:bg-[#C67C4E]/20"
                >
                  <Droplet className="h-3.5 w-3.5 ml-1.5 text-[#C67C4E]" />
                  טיפה ראשונה
                </Button>
              )}
              {!isTimerRunning && timer > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleResetTimer}
                  aria-label="אפס טיימר"
                  className="h-10 w-10 rounded-full text-[#EAE0D5]/70 hover:text-[#E6D2B5] hover:bg-[#3E2C22]/50"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
            </div>
            {!isReady ? (
              <p className="text-xs text-[#EAE0D5]/70">
                בחר סוג משקה ודרגת קלייה כדי להפעיל את הטיימר
              </p>
            ) : (
              <p className="text-[11px] text-[#EAE0D5]/55 hidden sm:block">
                טיפ: אפשר ללחוץ על מקש הרווח (Space) כדי להפעיל ולעצור את הטיימר
              </p>
            )}
            <p
              aria-live="off"
              className="text-5xl font-mono tabular-nums font-bold text-center text-white"
            >
              {timer.toFixed(1)}s
            </p>
            {preInfusionSeconds !== null && (
              <p className="text-xs text-[#C67C4E] font-medium">
                <Droplet className="inline h-3.5 w-3.5 ml-1" />
                טיפה ראשונה (Pre-Infusion): <strong dir="ltr">{preInfusionSeconds.toFixed(1)}s</strong>
              </p>
            )}
            {recipeGuidance && (isTimerRunning || timer > 0) && (
              <div className="max-w-xs mx-auto space-y-1">
                <div
                  role="progressbar"
                  aria-label="התקדמות זמן חליטה ביחס ליעד"
                  aria-valuenow={Number(timer.toFixed(1))}
                  aria-valuemin={0}
                  aria-valuemax={Math.round(recipeGuidance.targetTime * 1.25)}
                  className="relative h-2 w-full overflow-hidden rounded-full bg-[#3E2C22]/80"
                >
                  <div
                    className={cn("h-full transition-all duration-100 rounded-full", progressBarColor)}
                    style={{ width: `${targetProgressPercent}%` }}
                  />
                  {/* Target time marker (at 80% of 1.25x scale) */}
                  <div
                    title={`יעד: ${recipeGuidance.targetTime}s`}
                    className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-[#E6D2B5]/90"
                  />
                </div>
              </div>
            )}
            <div className="flex items-center justify-center gap-2 max-w-xs mx-auto pt-1">
              <Input
                type="number"
                step="0.1"
                min="1"
                max="120"
                aria-label="הזנת זמן חליטה ידנית בשניות"
                placeholder="או הזן זמן ידנית (שניות)"
                value={manualTimeInput}
                onChange={(e) => setManualTimeInput(e.target.value)}
                disabled={!isReady || isTimerRunning}
                className="h-9 text-xs bg-[#1F1712] border-[#3E2C22] text-center"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!isReady || isTimerRunning || !manualTimeInput || parseFloat(manualTimeInput) <= 0}
                onClick={() => {
                  const parsed = parseFloat(manualTimeInput);
                  if (!Number.isNaN(parsed) && parsed > 0) {
                    setTimer(parsed);
                    handleCalculate(parsed);
                  }
                }}
                className="h-9 border-[#C67C4E]/40 text-[#E6D2B5] hover:bg-[#C67C4E]/15 shrink-0"
              >
                חשב
              </Button>
            </div>
          </div>

          {result && (
            <div role="status" aria-live="polite" className={cn("rounded-lg border p-4 space-y-2", feedbackStyles[result.feedback])}>
              <p className="font-semibold text-center">{result.message}</p>
              {result.advice && <p className="text-xl font-bold text-center py-2">{result.advice}</p>}
              <p className="text-sm opacity-90 text-center">
                זמן יעד: <strong>{result.targetTime.toFixed(1)}s</strong> · בפועל: <strong>{result.actualTime.toFixed(1)}s</strong>
                {result.flowRate ? <> · קצב: <strong dir="ltr" className="inline-block">{result.flowRate} g/s</strong></> : null}
              </p>
              <div className="pt-2 space-y-1.5">
                <p className="text-xs text-center opacity-80">איך היה הטעם? (משפר את ההמלצה)</p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {(
                    [
                      { key: 'sour', label: 'חמוץ' },
                      { key: 'balanced', label: 'מאוזן ✨' },
                      { key: 'bitter', label: 'מר' },
                      { key: 'channeling', label: "צ'אנלינג" },
                    ] as const
                  ).map(({ key, label }) => (
                    <Button
                      key={key}
                      type="button"
                      size="sm"
                      aria-pressed={tasteFeedback === key}
                      variant={tasteFeedback === key ? "default" : "outline"}
                      onClick={() => {
                        setTasteFeedback(key);
                        handleCalculate(result.actualTime, key);
                      }}
                      className={cn(
                        "h-8 px-3 text-xs",
                        tasteFeedback === key
                          ? "bg-[#C67C4E] text-white"
                          : "border-[#3E2C22] bg-[#1F1712]/70 text-[#EAE0D5] hover:bg-[#2a1d18]"
                      )}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
              {activeBean && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <Input
                    value={grindInput}
                    onChange={(e) => setGrindInput(e.target.value)}
                    aria-label="דרגת טחינה חדשה לפול הפעיל"
                    placeholder="דרגת טחינה חדשה..."
                    className="h-9 max-w-[160px] text-xs bg-[#1F1712] border-[#C67C4E]/40 text-[#EAE0D5]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleUpdateActiveBeanGrind}
                    className="h-9 bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90 text-xs"
                  >
                    {grindSaved ? (
                      <>
                        <Check className="h-3.5 w-3.5 ml-1" />
                        עודכן!
                      </>
                    ) : (
                      "עדכן טחינה לפול הפעיל"
                    )}
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {activeBean && (result.feedback === 'perfect' || tasteFeedback === 'balanced') && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSaveBestRecipe}
                    disabled={bestRecipeSaved}
                    className="border-amber-500/50 bg-amber-950/30 text-amber-200 hover:bg-amber-900/40"
                  >
                    <Star className="h-4 w-4 ml-1.5 text-amber-400" />
                    {bestRecipeSaved ? 'נשמר כמתכון מנצח!' : 'שמור כמתכון מנצח'}
                  </Button>
                )}
                {result.feedback === 'perfect' && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      className="bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90"
                      onClick={handleSharePerfectShot}
                    >
                      <Share2 className="h-4 w-4 ml-2" />
                      שתף מתכון מוצלח ☕
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="border-[#C67C4E]/50 text-[#E6D2B5] hover:bg-[#2a1d18]"
                      onClick={handleShareStoryCard}
                    >
                      <ImageIcon className="h-4 w-4 ml-2" />
                      כרטיס לסטורי (9:16)
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="border-[#C67C4E]/50 text-[#EAE0D5] hover:bg-[#2a1d18]"
                  onClick={handleSaveToLibrary}
                >
                  <BookMarked className="h-4 w-4 ml-2" />
                  שמור הגדרה לספרייה
                </Button>
              </div>
            </div>
          )}

          {recentShots.length > 0 && (
            <div className="pt-3 border-t border-[#3E2C22]/60 space-y-2">
              <p className="text-xs font-medium text-[#EAE0D5]/70">
                {activeBean ? `היסטוריית חליטות (${activeBean.beanName})` : 'חליטות אחרונות'}
              </p>
              <div className="flex flex-wrap gap-2">
                {recentShots.map((shot, i) => {
                  const prevShot = recentShots[i + 1];
                  const timeDelta =
                    prevShot && typeof prevShot.time === 'number'
                      ? Number((Number(shot.time) - Number(prevShot.time)).toFixed(1))
                      : null;
                  return (
                    <span
                      key={shot.id || i}
                      className="rounded-lg border border-[#3E2C22] bg-[#0f0a08]/60 px-2.5 py-1 text-xs text-[#EAE0D5]/80"
                    >
                      {translateDrinkType(shot.drinkType)} · {Number(shot.time).toFixed(1)}s
                      {timeDelta !== null && timeDelta !== 0 && (
                        <span
                          dir="ltr"
                          className={cn(
                            "inline-block mr-1 font-semibold",
                            timeDelta > 0 ? "text-amber-300" : "text-sky-300"
                          )}
                        >
                          ({timeDelta > 0 ? `+${timeDelta}s` : `${timeDelta}s`})
                        </span>
                      )}
                      {shot.grindSetting ? ` · טחינה ${shot.grindSetting}` : ''}
                      {shot.grinderName ? ` (${shot.grinderName})` : ''}
                      {shot.dose && shot.yieldGrams ? ` · ${shot.dose}g→${shot.yieldGrams}g` : ''}
                      {shot.tasteFeedback === 'balanced' ? ' · מאוזן ✨' : shot.tasteFeedback === 'sour' ? ' · חמוץ' : shot.tasteFeedback === 'bitter' ? ' · מר' : shot.tasteFeedback === 'channeling' ? " · צ'אנלינג" : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <AddBeanDialog 
        open={addBeanOpen} 
        onOpenChange={setAddBeanOpen} 
        onBeanAdded={handleDialogClose}
        beanToEdit={beanForDialog}
        onDialogClose={handleDialogClose}
      />
    </>
  );
}
