import React from "react";

import TopLanguageBar from "@/components/minarsih/TopLanguageBar";
import Navbar from "@/components/minarsih/Navbar";
import OperatorGate from "@/components/operator/OperatorGate";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import FrameManager from "@/components/admin/FrameManager";
import { mockSite } from "@/mock/mock";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function AdminPage() {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-white">
      <TopLanguageBar currentCode={undefined} />
      <Navbar />

      <OperatorGate>
        {({ authHeaders }) => (
          <div className="mx-auto max-w-6xl px-4 py-10">
            <div className="text-2xl font-extrabold tracking-tight">
              {t("admin_title")}
            </div>
            <div className="mt-1 text-sm text-muted-foreground">
              Kelola frame (upload PNG transparan) dan paket.
            </div>

            <div className="mt-6">
              <Tabs defaultValue="frames">
                <TabsList>
                  <TabsTrigger value="frames">{t("admin_frames_tab")}</TabsTrigger>
                  <TabsTrigger value="packages">{t("admin_packages_tab")}</TabsTrigger>
                </TabsList>

                <TabsContent value="frames" className="mt-6">
                  <FrameManager authHeaders={authHeaders} />
                </TabsContent>

                <TabsContent value="packages" className="mt-6">
                  <div className="text-sm text-muted-foreground">
                    Paket management menyusul (sudah ada endpoint backend).
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        )}
      </OperatorGate>
    </div>
  );
}
