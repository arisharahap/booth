import React from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageProvider";

function LangItem({ lang, active = false, onPick }) {
  return (
    <DropdownMenuItem
      className={`gap-3 rounded-lg py-2 ${active ? "bg-secondary" : ""}`}
      onSelect={(e) => {
        e.preventDefault();
        onPick?.(lang.code);
      }}
    >
      <img
        src={lang.flag}
        alt={lang.label}
        className="h-6 w-6 rounded-full object-cover shadow-sm"
      />
      <div className="flex-1">
        <div className={`text-[0.95rem] ${active ? "font-semibold" : ""}`}>
          {lang.label}
        </div>
      </div>
      {active ? (
        <span className="text-primary text-sm font-semibold">✓</span>
      ) : null}
    </DropdownMenuItem>
  );
}

import { useLanguage } from "@/i18n/LanguageProvider";
  const { lang, setLang, t, supported } = useLanguage();
  const langs = languages && languages.length ? languages : supported;
  const activeCode = currentCode || lang;


export default function TopLanguageBar({ languages, currentCode }) {
  const [dismissed, setDismissed] = React.useState(() => {
    return window.localStorage.getItem("minarsih_langbar_dismissed") === "1";
  });
  const [showFloating, setShowFloating] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => {
      setShowFloating(window.scrollY > 250);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const current =
    langs.find((l) => l.code === activeCode) || langs[0] || null;

  if (!current) return null;

  const bar = (
    <div
      className="relative w-full"
      style={{ backgroundColor: "#408EFF", color: "white" }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-3 px-4 py-2">
        <span className="hidden text-sm font-medium md:block">
          {t("topbar_message")}
        </span>
        <span className="block text-sm font-medium md:hidden">
          {t("topbar_message")}
        </span>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex items-center gap-2 rounded-full border bg-white px-3 py-1 shadow-sm"
              type="button"
            >
              <img
                src={current.flag}
                alt="flag"
                className="h-[18px] w-[18px] rounded-full object-cover shadow-sm"
              />
              <span className="text-[0.75rem] font-bold text-neutral-900">
                {current.code.toUpperCase() === "ZH-CN"
                  ? "ZH"
                  : current.code.toUpperCase()}
              </span>
              <ChevronDown className="ml-0.5 h-3 w-3 text-neutral-900" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-[220px] rounded-2xl p-2" align="end">
            <div className="px-2 py-1 text-[0.9rem] font-bold">Bahasa</div>
            <div className="mt-1 space-y-1">
              {langs.map((l) => (
                <LangItem
                  key={l.code}
                  lang={l}
                  active={l.code === activeCode}
                  onPick={(code) => setLang(code)}
                />
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Button
        variant="ghost"
        className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full p-0 text-white hover:bg-white/10"
        onClick={() => {
          window.localStorage.setItem("minarsih_langbar_dismissed", "1");
          setDismissed(true);
        }}
        aria-label="Close"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );

  const floating = (
    <div
      className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full px-2 py-2 shadow-lg"
      style={{
        backgroundColor: "#408EFF",
        color: "white",
        transform: showFloating ? "translateY(0)" : "translateY(20px)",
        opacity: showFloating ? 1 : 0,
        visibility: showFloating ? "visible" : "hidden",
        transition:
          "opacity 240ms ease, transform 240ms ease, visibility 240ms ease",
      }}
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="flex items-center gap-2 rounded-full border bg-white px-3 py-2 shadow-sm"
            type="button"
          >
            <img
              src={current.flag}
              alt="flag"
              className="h-5 w-5 rounded-full object-cover shadow-sm"
            />
            <span className="text-[0.85rem] font-bold text-neutral-900">
              {current.code.toUpperCase() === "ZH-CN"
                ? "ZH"
                : current.code.toUpperCase()}
            </span>
            <ChevronUp className="ml-0.5 h-3 w-3 text-neutral-900" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-[220px] rounded-2xl p-2" align="end">
          <div className="px-2 py-1 text-[0.9rem] font-bold">Bahasa</div>
          <div className="mt-1 space-y-1">
            {langs.map((l) => (
              <LangItem
                key={l.code}
                lang={l}
                active={l.code === activeCode}
                onPick={(code) => setLang(code)}
              />
            ))}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <>
      {!dismissed ? bar : null}
      {floating}
    </>
  );
}
