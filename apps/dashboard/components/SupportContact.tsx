"use client";

import { CopyText } from "@/components/live/CopyText";

const EMAIL = "Theonlyrealoutis@gmail.com";
const GMAIL = `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}&su=${encodeURIComponent(
  "KOS Support",
)}`;

export function SupportContact() {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {/* Gmail opens reliably in the browser; mailto does nothing without a
          mail app. */}
      <a
        href={GMAIL}
        target="_blank"
        rel="noreferrer"
        className="kos-btn-primary min-h-11"
      >
        Write an email
      </a>
      <a
        href="https://x.com/Tosincrypt"
        target="_blank"
        rel="noreferrer"
        className="kos-btn min-h-11"
      >
        Message @Tosincrypt on X
      </a>
      <CopyText
        text={EMAIL}
        label={`Copy ${EMAIL}`}
        className="min-h-11 px-2 text-[15px] font-medium underline-offset-4 hover:underline"
      >
        {EMAIL}
      </CopyText>
    </div>
  );
}
