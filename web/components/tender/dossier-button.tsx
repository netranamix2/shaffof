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
export function DossierButton({ tender: d }: { tender: Tender }) {
  const { t, lang } = useSettings();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const steps = [
    `Протокол лота ${d.tender_id}`,
    ...d.signals.map((s) => signalLabel(s.code)),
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
      const id = setTimeout(() => router.push(`/dossiers/${dossier.data.id}`), reduce ? 0 : 350);
      return () => clearTimeout(id);
    }
    if (dossier.isError) setOpen(false);
  }, [open, step, steps.length, dossier.isSuccess, dossier.isError, dossier.data, router, reduce]);

  const start = () => {
    setStep(0);
    setOpen(true);
    dossier.mutate();
  };

  return (
    <>
      <Button variant="accent" size="lg" className="w-full" onClick={start} disabled={open}>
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
              className="glass w-full max-w-md !bg-[#0b1628]/80 p-6"
              initial={{ y: 16, scale: 0.97, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
            >
              <div className="relative mb-1 text-[11px] font-medium uppercase tracking-[0.18em] text-amber">
                Досье · лот <span className="num">{d.tender_id}</span>
              </div>
              <div className="relative mb-5 text-xl font-semibold tracking-tight">Собираем улики</div>
              <ul className="relative space-y-2.5">
                {steps.map((s, i) => {
                  const done = i < step;
                  return (
                    <motion.li
                      key={s + i}
                      className="flex items-center gap-3 text-sm"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: i <= step ? 1 : 0.25, x: 0 }}
                      transition={{ delay: reduce ? 0 : i * 0.05 }}
                    >
                      <span
                        className={
                          done
                            ? "flex h-5 w-5 items-center justify-center rounded-full bg-amber text-[#1a1205] shadow-[0_0_12px_rgba(245,158,11,0.7)]"
                            : "flex h-5 w-5 items-center justify-center rounded-full border border-white/20"
                        }
                      >
                        {done && <Check className="h-3 w-3 stroke-[2.5]" />}
                      </span>
                      <span className={done ? "text-fg" : "text-fg-muted"}>{s}</span>
                    </motion.li>
                  );
                })}
              </ul>
              <div className="relative mt-6 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                <motion.div
                  className="h-full rounded-full bg-amber shadow-[0_0_10px_rgba(245,158,11,0.8)]"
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
