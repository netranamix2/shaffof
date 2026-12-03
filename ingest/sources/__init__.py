"""Source registry: every module in this package that defines a Source subclass with an `id` is a source.

Adding an exchange = adding one file here (see base.py). Nothing else needs to change.
"""
from __future__ import annotations

import importlib
import inspect
import pkgutil

from ingest.sources.base import NEEDS_ACCESS_NOTE, ProtocolResult, Source, SourceStatus, StubSource  # noqa: F401


def all_sources() -> list[Source]:
    found = {}
    for m in pkgutil.iter_modules(__path__):
        if m.name == "base" or m.name.startswith("_"):
            continue
        mod = importlib.import_module(f"{__name__}.{m.name}")
        for _, cls in inspect.getmembers(mod, inspect.isclass):
            if issubclass(cls, Source) and cls not in (Source, StubSource) and cls.id and cls.__module__ == mod.__name__:
                found[cls.id] = cls
    return [cls() for cls in sorted(found.values(), key=lambda c: (c.order, c.id))]


def connected_sources() -> list[Source]:
    return [s for s in all_sources() if s.connected]
