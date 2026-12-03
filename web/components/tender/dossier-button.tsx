"use client";

import { useMutation } from "@tanstack/react-query";
import { Check, FileSignature } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSettings } from "@/components/providers";
import { ErrorBox } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { signalLabel } from "@/lib/labels";
import type { Tender } from "@/lib/types";

const STEP_MS = 320;

/**
 * "Сформировать досье": while the backend builds the dossier, the overlay ticks off
 * the evidence it is assembled from (the tender's own signals + fact check), then navigates.
 */
export function DossierButton({
  tender: d,
  size = "lg",
  className = "w-full",
  onCreated,
}: {
  tender: Tender;
  size?: "sm" | "default" | "lg";
  className?: string;
  /** Called with the dossier id right before navigating (e.g. to write the audit log). */
  onCreated?: (id: string) => void;
}) {
  const { t, lang } = useSettings();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const steps = [
    `Протокол лота ${d.tender_id}`,
    ...d.signals.map((s) => signalLabel(s.code, lang)),
    ...(d.overpay ? ["Оценка переплаты"] : []),
    "Сверка фактов с базой",
  ];

  const dossier = useMutation({ mutationFn: () => api.createDossier(d.tender_id, lang) });

  useEffect(() => {
    if (!open) return;
    if (step < steps.length) {
      const id = setTimeout(() => setStep((s) => s + 1), reduce ? 0 : STEP_MS);
      return () => clearTimeout(id);
    }
    if (dossier.isSuccess) {
      const id = setTimeout(() => {
        onCreated?.(dossier.data.id);
        router.push(`/dossiers/${dossier.data.id}`);
      }, reduce ? 0 : 350);
      return () => clearTimeout(id);
    }
    if (dossier.isError) setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step, steps.length, dossier.isSuccess, dossier.isError, dossier.data, router, reduce]);

  const start = () => {
    setStep(0);
    setOpen(true);
    dossier.mutate();
  };

  return (
    <>
      <Button variant="accent" size={size} className={className} onClick={start} disabled={open}>
        <FileSignature /> {t("action.dossier")}
      </Button>
      {dossier.error && <ErrorBox error={dossier.error} />}

      {mounted &&
        createPortal(
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#030712]/60 p-4 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="glass w-full max-w-md !rounded-[10px] p-6"
              initial={{ y: 16, scale: 0.97, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
            >
              <div className="mb-1 text-[14.5px] text-fg-faint">
                Досье · лот <span className="num">{d.tender_id}</span>
              </div>
              <div className="mb-5 text-[20px] font-semibold">Собираем улики</div>
              <ul className="space-y-2.5">
                {steps.map((s, i) => {
                  const done = i < step;
                  return (
                    <motion.li
                      key={s + i}
                      className="flex items-center gap-3 text-[15.5px]"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: i <= step ? 1 : 0.25, x: 0 }}
                      transition={{ delay: reduce ? 0 : i * 0.05 }}
                    >
                      <span
                        className={
                          done
                            ? "flex h-5 w-5 items-center justify-center rounded-full bg-fg text-[#0a1428]"
                            : "flex h-5 w-5 items-center justify-center rounded-full border border-hairline-strong"
                        }
                      >
                        {done && <Check className="h-3 w-3 stroke-[2.5]" />}
                      </span>
                      <span className={done ? "text-fg" : "text-fg-muted"}>{s}</span>
                    </motion.li>
                  );
                })}
              </ul>
              <div className="mt-6 h-px overflow-hidden bg-hairline">
                <motion.div
                  className="h-full bg-amber"
                  animate={{ width: `${(Math.min(step, steps.length) / steps.length) * 100}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
