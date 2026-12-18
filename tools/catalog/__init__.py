"""위스키 도감 카탈로그 로더.

각 part 모듈의 WHISKIES 리스트를 합쳐 `catalog()` 로 반환한다.
"""
import importlib
import pkgutil

PARTS = ["part1", "part2", "part3", "part4", "part5", "part6"]


def catalog():
    items = []
    for name in PARTS:
        try:
            mod = importlib.import_module(f"{__name__}.{name}")
        except ModuleNotFoundError:
            continue
        items.extend(mod.WHISKIES)
    return items
