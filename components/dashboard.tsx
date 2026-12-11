'use client';

import { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { Coffee, Settings, User, LogOut, MessageSquare, Award, Calculator, Wrench } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { db } from '../firebase-config';
import { signOut } from 'firebase/auth';
import { doc, onSnapshot, collection, query, orderBy } from 'firebase/firestore';
import { format, parseISO, differenceInDays } from 'date-fns';
import { updateGeneralSettings, updateMaintenanceFrequencies } from "@/lib/firestore";
import { setupForegroundMessageHandler } from "@/lib/fcm";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SmartDialIn } from "@/components/smart-dial-in";
import { BeanLibrary } from "@/components/bean-library";
import { MaintenanceLog } from "@/components/maintenance-log";
import UserSettingsDialog from "@/components/user-settings-dialog";
import { HybridDateInput } from "@/components/hybrid-date-input";
import type { SavedBean, GeneralSettings } from "@/lib/types";
import { auth } from "@/firebase-config";
import { deleteUserData } from '@/lib/user-service';
import { PwaInstallBanner } from "./pwa-install-banner";
import { GuestUpgradeBanner } from "./guest-upgrade-banner";
import { OnboardingChecklist } from "./onboarding-checklist";
import { showToast } from "@/lib/toast";
import { upgradeGuestToGoogle } from "@/lib/auth";

const FeedbackForm = dynamic(
  () => import("./feedback-form").then((mod) => mod.FeedbackForm),
  { ssr: false }
);
const CoffeePassport = dynamic(
  () => import("./coffee-passport").then((mod) => mod.CoffeePassport),
  { ssr: false }
);

function FeedbackTriggerButton({
  feedbackSent,
  onClick,
}: {
  feedbackSent: boolean;
  onClick: () => void;
}) {
  const [pulseClass, setPulseClass] = useState("animate-soft-pulse-initial");
  const pulseEndTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (feedbackSent) {
      setPulseClass("");
      return;
    }
    const initialTimer = setTimeout(() => {
      setPulseClass("");
    }, 3600);

    const intervalTimer = setInterval(() => {
      setPulseClass("animate-soft-pulse");
      if (pulseEndTimeoutRef.current) {
        clearTimeout(pulseEndTimeoutRef.current);
      }
      pulseEndTimeoutRef.current = setTimeout(() => {
        setPulseClass("");
      }, 1200);
    }, 60000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
      if (pulseEndTimeoutRef.current) {
        clearTimeout(pulseEndTimeoutRef.current);
      }
    };
  }, [feedbackSent]);

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={onClick}
      aria-label="פידבק"
      className={`relative ${!feedbackSent ? pulseClass : ""} rounded-full`}
    >
      <MessageSquare className="h-5 w-5 text-[#E6D2B5]" />
      {!feedbackSent && (
        <span className="absolute top-2 right-2 w-2 h-2 bg-[#C67C4E] rounded-full border border-[#1F1712] z-10" />
      )}
    </Button>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState("beans");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [guestSignOutOpen, setGuestSignOutOpen] = useState(false);
  const [isUpgradingGuest, setIsUpgradingGuest] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [addBeanTrigger, setAddBeanTrigger] = useState(0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (typeof window.localStorage?.getItem === "function") {
        setFeedbackSent(window.localStorage.getItem("feedback_sent") === "true");
      }
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (tabParam === "beans" || tabParam === "dial-in" || tabParam === "maintenance") {
        setTab(tabParam);
      }
    }
  }, []);

  
  const [beans, setBeans] = useState<SavedBean[]>([]);
  const [beansLoaded, setBeansLoaded] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [settings, setSettings] = useState<GeneralSettings>({});
  const [settingsInput, setSettingsInput] = useState<GeneralSettings | null>(null);
  const [maintenanceFrequencies, setMaintenanceFrequencies] = useState<{[key: string]: number | ''}>({
    lastGroupHeadCleaning: 14,
    lastDescaling: 180,
    waterFilterLastChanged: 60,
    lastBackflush: 60,
  });
  const [maintenanceDates, setMaintenanceDates] = useState<any>({});
  const [maintenanceLoaded, setMaintenanceLoaded] = useState(false);
  const [hasDialIn, setHasDialIn] = useState(false);

  useEffect(() => {
    if (!user) {
      setBeans([]);
      setBeansLoaded(false);
      setUserData(null);
      setSettings({});
      setMaintenanceDates({});
      setMaintenanceLoaded(false);
      setHasDialIn(false);
      return;
    }

    const userRef = doc(db, 'users', user.uid);
    const unsubscribeUser = onSnapshot(userRef, (snapshot) => {
        if (snapshot.exists()) {
            const data = snapshot.data();
            setUserData(data);
            setSettings(data.settings?.general || {});
            if (data.preferences?.maintenanceFrequencies) {
                setMaintenanceFrequencies(data.preferences.maintenanceFrequencies);
            }
        } else {
            setUserData({});
        }
    }, (error) => {
        if (error.code === 'permission-denied') return;
        console.error("Dashboard user error:", error);
    });

    // Listener for beans
    const beansRef = collection(db, "users", user.uid, "beans");
    const q = query(beansRef, orderBy("createdAt", "desc"));
    const unsubscribeBeans = onSnapshot(q, (snapshot) => {
      const beansData = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as SavedBean));
      setBeans(beansData);
      setBeansLoaded(true);
    }, (error) => {
        if (error.code === 'permission-denied') return;
        console.error("Dashboard beans error:", error);
    });

    // Listener for maintenance dates
    const maintenanceRef = doc(db, 'users', user.uid, 'maintenance', 'log');
    const unsubscribeMaintenance = onSnapshot(maintenanceRef, (snapshot) => {
      if (snapshot.exists()) {
        setMaintenanceDates(snapshot.data());
      } else {
        setMaintenanceDates({});
      }
      setMaintenanceLoaded(true);
    }, (error) => {
        if (error.code === 'permission-denied') return;
    });

    // Listener for lastShot (tracks whether user has completed at least one dial-in)
    const lastShotRef = doc(db, 'users', user.uid, 'lastShot', 'current');
    const unsubscribeLastShot = onSnapshot(lastShotRef, (snapshot) => {
      setHasDialIn(snapshot.exists());
    }, (error) => {
        if (error.code === 'permission-denied') return;
    });

    // Initialize foreground messaging listener (async — store unsubscribe for cleanup)
    let unsubscribeFCM: (() => void) | undefined;
    setupForegroundMessageHandler().then((unsub) => {
      unsubscribeFCM = unsub;
    });

    return () => {
      unsubscribeUser();
      unsubscribeBeans();
      unsubscribeMaintenance();
      unsubscribeLastShot();
      unsubscribeFCM?.();
    };
  }, [user]);



  const activeBean = useMemo(() => {
    if (!settings.activeBeanId || beans.length === 0) return null;
    return beans.find(b => b.id === settings.activeBeanId) || null;
  }, [settings.activeBeanId, beans]);

  const hasOverdueMaintenance = useMemo(() => {
    const checkOverdue = (key: string, defaultFreq: number) => {
      const lastDate = maintenanceDates[key];
      if (!lastDate) return false; // User requested not to alert if no date is set
      const freq = maintenanceFrequencies[key] || defaultFreq;
      try {
        return differenceInDays(new Date(), parseISO(lastDate)) >= Number(freq);
      } catch (e) {
        return false;
      }
    };
    
    return checkOverdue('lastGroupHeadCleaning', 14) ||
           checkOverdue('lastDescaling', 180) || 
           checkOverdue('waterFilterLastChanged', 60) || 
           checkOverdue('lastBackflush', 60);
  }, [maintenanceDates, maintenanceFrequencies]);


  const openSettings = () => {
    setSettingsInput({
      machineName: settings.machineName || "",
      grinderName: settings.grinderName || "",
      activeBeanId: settings.activeBeanId || null,
      activeBeanOpenedDate: settings.activeBeanOpenedDate || "",
    });
    setSettingsOpen(true);
  };

  const handleSettingChange = (field: keyof GeneralSettings, value: string | number | null) => {
    if (settingsInput) {
      setSettingsInput({ ...settingsInput, [field]: value });
    }
  };

  const handleFrequencyChange = (task: keyof typeof maintenanceFrequencies, value: number | '') => {
    setMaintenanceFrequencies(prev => ({...prev, [task]: value}));
  };
  
  const saveSettings = async () => {
    if (!settingsInput) return;

    const finalFrequencies = Object.fromEntries(
      Object.entries(maintenanceFrequencies).filter(([, value]) => value !== '').map(([key, value]) => [key, Number(value)])
    );

    try {
      await updateGeneralSettings(settingsInput);
      await updateMaintenanceFrequencies(finalFrequencies);
      setSettingsOpen(false);
      setSettingsInput(null);
      showToast("ההגדרות נשמרו בהצלחה", "success");
    } catch (err) {
      console.error("Failed to save settings:", err);
      showToast("שגיאה בשמירת ההגדרות. נסה שוב.", "error");
    }
  };
  
  const handleSignOut = async () => {
    if (user?.isAnonymous) {
      setGuestSignOutOpen(true);
    } else {
      await signOut(auth);
    }
  };

  const confirmGuestSignOut = async () => {
    if (!user) return;
    setGuestSignOutOpen(false);
    try {
      // Delete data from Firestore
      await deleteUserData(user.uid);
      // Delete anonymous user from Auth
      await user.delete();
    } catch (error) {
      console.error("Error deleting anonymous user:", error);
      // In case of error, perform regular sign out to avoid sticking the user
      await signOut(auth);
    }
  };

  const handleUpgradeFromSignOutDialog = async () => {
    setIsUpgradingGuest(true);
    try {
      const result = await upgradeGuestToGoogle();
      if (result.ok) {
        setGuestSignOutOpen(false);
      }
    } finally {
      setIsUpgradingGuest(false);
    }
  };

return (
<div className="min-h-screen flex flex-col bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#2a1d18] via-[#1a110e] to-[#0f0a08]">
      <header className="sticky top-0 z-40 w-full border-b border-[#3E2C22] bg-[#1F1712]/90 backdrop-blur supports-[backdrop-filter]:bg-[#1F1712]/80">
        <div className="container mx-auto flex h-14 items-center justify-between gap-4 px-4">            
          {/* Left side: Logo and Info */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-2 text-[#E6D2B5] shrink-0">
                <Coffee className="h-7 w-7" />
                <span className="font-semibold text-lg">Barista Mate</span>
              </div>
              <div className="text-[#C67C4E] text-sm font-medium truncate hidden sm:inline-flex items-center gap-2">
                {settings.machineName && <span title={settings.machineName}>· {settings.machineName}</span>}
                {settings.grinderName && <span title={settings.grinderName}>· {settings.grinderName}</span>}
                {activeBean && (
                  <span title={activeBean.beanName} className="inline-flex items-baseline gap-1">
                    <span>· {activeBean.beanName}</span>
                  </span>
                )}
              </div>
            </div>
            {/* Right side: Actions and User Menu */}
            <div className="flex items-center gap-1 shrink-0">
              {user && !user.isAnonymous && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPassportOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#E6D2B5] hover:bg-[#3E2C22]/50 rounded-full px-3"
                >
                  <Award className="h-4 w-4 text-[#C67C4E]" />
                  <span>מדד קפאין</span>
                </Button>
              )}
              <FeedbackTriggerButton
                feedbackSent={feedbackSent}
                onClick={() => setFeedbackOpen(true)}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={openSettings}
                aria-label="הגדרות"
              >
                <Settings className="h-5 w-5 text-[#E6D2B5]" />
              </Button>
              {user && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="תפריט משתמש"
                    >
                      <User className="h-5 w-5 text-[#E6D2B5]" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="bg-[#1F1712] border-[#3E2C22] text-[#EAE0D5]">
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">
                          שלום, {user.displayName || 'משתמש'}
                        </p>
                        <p className="text-xs leading-none text-muted-foreground text-[#EAE0D5]/70">
                          {user.email}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-[#3E2C22]" />
                    {!user.isAnonymous && (
                      <DropdownMenuItem
                        onClick={() => setPassportOpen(true)}
                        className="sm:hidden cursor-pointer focus:bg-[#3E2C22] focus:text-[#EAE0D5]"
                      >
                        <Award className="ml-2 h-4 w-4 text-[#C67C4E]" />
                        <span>מדד קפאין</span>
                      </DropdownMenuItem>
                    )}
                    <UserSettingsDialog userBeans={beans}>
                      <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="cursor-pointer focus:bg-[#3E2C22] focus:text-[#EAE0D5]">
                        <Settings className="ml-2 h-4 w-4" />
                        <span>הגדרות חשבון</span>
                      </DropdownMenuItem>
                    </UserSettingsDialog>
                    <DropdownMenuItem
                      onClick={handleSignOut}
                      className="cursor-pointer focus:bg-[#3E2C22] focus:text-[#EAE0D5]"
                    >
                      <LogOut className="ml-2 h-4 w-4" />
                      <span>התנתק</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>            
          </div>
        </header>

      <Dialog open={passportOpen} onOpenChange={setPassportOpen}>
        <DialogContent className="bg-[#1F1712] border-[#3E2C22]">
          <DialogHeader>
            <DialogTitle>מדד הקפאין שלי</DialogTitle>
          </DialogHeader>
          <CoffeePassport userBeans={beans} userName={user?.displayName} />
        </DialogContent>
      </Dialog>

      <Dialog open={feedbackOpen} onOpenChange={setFeedbackOpen}>
        <DialogContent className="bg-[#1F1712] border-[#3E2C22]">
          <DialogHeader>
            <DialogTitle>פידבק</DialogTitle>
          </DialogHeader>
          <FeedbackForm onSuccess={() => setFeedbackSent(true)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setFeedbackOpen(false)}>
              סגור
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {settingsInput && (
        <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
          <DialogContent className="bg-[#1F1712] border-[#3E2C22] max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>הגדרות</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <Label htmlFor="machine-name">שם המכונה שלי</Label>
                <Input
                  id="machine-name"
                  value={settingsInput.machineName || ""}
                  onChange={(e) => handleSettingChange("machineName", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="grinder-name">שם המטחנה שלי</Label>
                <Input
                  id="grinder-name"
                  placeholder="למשל Niche Zero / DF64 / Eureka Mignon"
                  value={settingsInput.grinderName || ""}
                  onChange={(e) => handleSettingChange("grinderName", e.target.value)}
                />
              </div>
              <div className="space-y-4 pt-4 border-t border-[#3E2C22]">
                <h3 className="font-medium text-lg text-[#EAE0D5]">הגדרות תחזוקה</h3>
                <div className="space-y-2">
                    <Label htmlFor="grouphead-frequency">תדירות שטיפת ראש מים (בימים)</Label>
                    <Input
                        id="grouphead-frequency"
                        type="number"
                        value={maintenanceFrequencies.lastGroupHeadCleaning ?? 14}
                        onChange={(e) => handleFrequencyChange('lastGroupHeadCleaning', e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                        className="appearance-none"
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="descaling-frequency">תדירות ניקוי אבנית (בימים)</Label>
                    <Input
                        id="descaling-frequency"
                        type="number"
                        value={maintenanceFrequencies.lastDescaling}
                        onChange={(e) => handleFrequencyChange('lastDescaling', e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                        className="appearance-none"
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="filter-frequency">תדירות החלפת פילטר (בימים)</Label>
                    <Input
                        id="filter-frequency"
                        type="number"
                        value={maintenanceFrequencies.waterFilterLastChanged}
                        onChange={(e) => handleFrequencyChange('waterFilterLastChanged', e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                        className="appearance-none"
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="backflush-frequency">תדירות ניקוי ראש (בימים)</Label>
                    <Input
                        id="backflush-frequency"
                        type="number"
                        value={maintenanceFrequencies.lastBackflush}
                        onChange={(e) => handleFrequencyChange('lastBackflush', e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                        className="appearance-none"
                    />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setSettingsOpen(false)}
              >
                ביטול
              </Button>
              <Button onClick={saveSettings}>שמור</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog open={guestSignOutOpen} onOpenChange={setGuestSignOutOpen}>
        <AlertDialogContent className="bg-[#1F1712] border-[#3E2C22] text-[#EAE0D5]">
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle className="text-[#E6D2B5]">לשמור את הנתונים שלך לפני היציאה?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#EAE0D5]/80">
              אתה מחובר כאורח. התנתקות תמחק לצמיתות את הפולים והכיולים שלך. אפשר לשדרג עכשיו לחשבון Google ולשמור את הכל.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              type="button"
              onClick={handleUpgradeFromSignOutDialog}
              disabled={isUpgradingGuest}
              className="w-full sm:w-auto bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90"
            >
              {isUpgradingGuest ? 'מתחבר...' : 'שדרג ל-Google ושמור נתונים'}
            </Button>
            <AlertDialogAction
              onClick={confirmGuestSignOut}
              className="bg-red-900/80 text-white hover:bg-red-800"
            >
              התנתק ומחק נתונים
            </AlertDialogAction>
            <AlertDialogCancel className="border-[#3E2C22] bg-transparent text-[#EAE0D5] hover:bg-[#3E2C22]/50">
              ביטול
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <main id="main-content" className="flex-1 w-full container mx-auto px-4 pt-4 pb-24 sm:py-8 max-w-7xl">
        {/* Single-slot priority banner queue to avoid mobile banner stacking */}
        {(() => {
          const hasSavedActivity = beans.length > 0 || hasDialIn;
          const hasPush =
            Boolean(userData?.pushToken) ||
            (Array.isArray(userData?.pushTokens) && userData.pushTokens.length > 0);
          const showOnboarding =
            beansLoaded && userData !== null && !(beans.length > 0 && hasDialIn && hasPush);

          if (user?.isAnonymous && hasSavedActivity) {
            return <GuestUpgradeBanner beanCount={beans.length} />;
          }
          if (showOnboarding) {
            return (
              <OnboardingChecklist
                hasBean={beans.length > 0}
                hasDialIn={hasDialIn}
                hasPush={hasPush}
                onNavigateTab={setTab}
                onAddFirstBean={() => {
                  setTab("beans");
                  setAddBeanTrigger((c) => c + 1);
                }}
              />
            );
          }
          if (hasSavedActivity) {
            return <PwaInstallBanner />;
          }
          return null;
        })()}
        <Tabs value={tab} onValueChange={setTab} className="w-full flex flex-col items-center">
          <TabsList className="hidden sm:grid w-full h-10 grid-cols-3 gap-2 max-w-xl mb-6">
            <TabsTrigger value="beans">ספריית פולים</TabsTrigger>
            <TabsTrigger value="dial-in">כיול</TabsTrigger>
            <TabsTrigger value="maintenance" className="relative">
              תחזוקה
              {hasOverdueMaintenance && (
                <span className="absolute top-1 left-2 sm:left-4 w-2 h-2 rounded-full bg-[#C67C4E] animate-pulse" />
              )}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="beans" className="w-full mt-0 overflow-y-auto">
            <BeanLibrary
              managedByParent
              sharedBeans={beansLoaded ? beans : undefined}
              sharedGeneralSettings={userData !== null ? settings : undefined}
              onNavigateToDialIn={() => setTab("dial-in")}
              externalAddBeanTrigger={addBeanTrigger}
            />
          </TabsContent>
          <TabsContent value="dial-in" className="w-full mt-0">
            <SmartDialIn
              activeBean={activeBean}
              grinderName={settings.grinderName}
              machineName={settings.machineName}
            />
          </TabsContent>
          <TabsContent value="maintenance" className="w-full mt-0">
            <MaintenanceLog
              managedByParent
              sharedDates={maintenanceLoaded ? maintenanceDates : undefined}
              sharedUserData={userData !== null ? userData : undefined}
            />
          </TabsContent>
        </Tabs>
      </main>

      {/* Mobile Bottom Navigation Bar (thumb-zone ergonomics) */}
      <nav
        aria-label="ניווט ראשי"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#3E2C22] bg-[#1F1712]/95 backdrop-blur supports-[backdrop-filter]:bg-[#1F1712]/90 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-3 h-16">
          <button
            type="button"
            onClick={() => setTab("beans")}
            aria-current={tab === "beans" ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
              tab === "beans" ? "text-[#C67C4E]" : "text-[#EAE0D5]/65 hover:text-[#E6D2B5]"
            }`}
          >
            <Coffee className="h-5 w-5" />
            <span>פולים</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("dial-in")}
            aria-current={tab === "dial-in" ? "page" : undefined}
            className={`flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
              tab === "dial-in" ? "text-[#C67C4E]" : "text-[#EAE0D5]/65 hover:text-[#E6D2B5]"
            }`}
          >
            <Calculator className="h-5 w-5" />
            <span>כיול</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("maintenance")}
            aria-current={tab === "maintenance" ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
              tab === "maintenance" ? "text-[#C67C4E]" : "text-[#EAE0D5]/65 hover:text-[#E6D2B5]"
            }`}
          >
            <div className="relative">
              <Wrench className="h-5 w-5" />
              {hasOverdueMaintenance && (
                <span className="absolute -top-0.5 -left-1 w-2 h-2 rounded-full bg-[#C67C4E] animate-pulse" />
              )}
            </div>
            <span>תחזוקה</span>
          </button>
        </div>
      </nav>

      <footer className="hidden sm:block w-full border-t border-[#3E2C22] py-6 mt-auto bg-[#0f0a08]/80">
        <p className="text-center text-sm text-[#EAE0D5]/70">
          נבנה באהבה ❤️ עבור קהילת הקפה · Barista Mate
        </p>
      </footer>
    </div>
  );
}
