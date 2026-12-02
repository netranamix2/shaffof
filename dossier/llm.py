"""Optional local LLM (Ollama on localhost) to smooth the wording. No external AI APIs; always behind the validator."""
from __future__ import annotations

import json
import os
import urllib.request

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "qwen2.5:7b")

PROMPT = {
    "ru": ("Перепиши абзац служебной записки связным официальным языком. Не добавляй новых фактов, чисел, дат и "
           "номеров; все числа оставь ровно как в исходном тексте. Ответь только текстом абзаца.\n\nАбзац:\n{text}"),
    "uz": ("Xizmat xatining quyidagi xatboshisini rasmiy uslubda qayta yoz. Yangi fakt, raqam, sana yoki raqamlar "
           "qo'shma; barcha raqamlarni aynan qoldir. Faqat xatboshi matnini qaytar.\n\nXatboshi:\n{text}"),
}


def available(timeout: float = 1.0) -> bool:
    try:
        urllib.request.urlopen(f"{OLLAMA_URL}/api/tags", timeout=timeout)
        return True
    except Exception:
        return False


def rewrite(text: str, lang: str, timeout: float = 60.0) -> str | None:
    body = json.dumps({"model": OLLAMA_MODEL, "prompt": PROMPT[lang].format(text=text), "stream": False,
                       "options": {"temperature": 0.2}}).encode()
    req = urllib.request.Request(f"{OLLAMA_URL}/api/generate", data=body, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())["response"].strip() or None
    except Exception:
        return None
