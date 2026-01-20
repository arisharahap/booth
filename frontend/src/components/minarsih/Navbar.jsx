import React from "react";
import { Button } from "@/components/ui/button";

function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-12 w-12 rounded-full bg-[#3B82F6]/10">
        <div className="absolute inset-1 rounded-full border-2 border-[#3B82F6] bg-white" />
        <div className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-[#3B82F6] bg-white" />
        <div className="absolute left-1/2 top-[58%] h-[3px] w-7 -translate-x-1/2 rounded-full bg-[#3B82F6]" />
      </div>
    </div>
  );
}

export default function Navbar({ nav }) {
  return (
    <div className="w-full border-b bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <BrandMark />

        <div className="hidden items-center gap-6 lg:flex">
          {nav.items.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className={`text-sm font-semibold tracking-wide text-neutral-700 transition-colors duration-200 hover:text-neutral-900 ${
                item.active
                  ? "rounded-full bg-[#3B82F6] px-4 py-2 text-white hover:text-white"
                  : ""
              }`}
              onClick={(e) => {
                if (item.href === "#" || item.href === "") e.preventDefault();
              }}
            >
              {item.label}
            </a>
          ))}

          {/* App shortcuts */}
          <a
            href="/booking"
            className="text-sm font-semibold tracking-wide text-neutral-700 transition-colors duration-200 hover:text-neutral-900"
          >
            BOOKING
          </a>
          <a
            href="/booth"
            className="text-sm font-semibold tracking-wide text-neutral-700 transition-colors duration-200 hover:text-neutral-900"
          >
            BOOTH
          </a>
          <a
            href="/operator"
            className="text-sm font-semibold tracking-wide text-neutral-700 transition-colors duration-200 hover:text-neutral-900"
          >
            OPERATOR
          </a>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="rounded-full border-neutral-300 bg-white px-4"
            onClick={() => {
              window.localStorage.setItem("minarsih_last_action", "login");
            }}
          >
            {nav.actions[0]?.label || "Login"}
          </Button>
          <Button
            variant="outline"
            className="rounded-full border-neutral-300 bg-white px-4"
            onClick={() => {
              window.localStorage.setItem("minarsih_last_action", "register");
            }}
          >
            {nav.actions[1]?.label || "Register"}
          </Button>
        </div>
      </div>
    </div>
  );
}
