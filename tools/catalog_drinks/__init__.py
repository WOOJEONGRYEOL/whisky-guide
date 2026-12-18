# -*- coding: utf-8 -*-
"""맥주 · 와인 · 사케 도감 카탈로그 로더."""
import importlib


def load(kind):
    mod = importlib.import_module(f"{__name__}.{kind}")
    return getattr(mod, "ITEMS")
