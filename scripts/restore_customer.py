# -*- coding: utf-8 -*-
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def w(rel: str, content: str) -> None:
    path = os.path.join(ROOT, rel.replace("/", os.sep))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)
    print("wrote", rel)


def main() -> None:
    w(
        "backend/src/master/company-lookup.service.ts",
        open(os.path.join(ROOT, "scripts", "_company_lookup.ts"), encoding="utf-8").read()
        if os.path.exists(os.path.join(ROOT, "scripts", "_company_lookup.ts"))
        else "",
    )


if __name__ == "__main__":
    main()
