"""Line events in compiled save scripts. Scenario code and simulator files are excluded."""

from hashlib import sha256
from pathlib import Path
from urllib.parse import quote


def source_name(name, code, is_global):
    digest = sha256(code.encode("utf-8")).hexdigest()[:20]
    script = "Global" if is_global else "objects/" + quote(name, safe="")
    return f"tts/{digest}/{script}.lua"


def merge_hits(maps):
    combined = {}
    for hits in maps:
        for source, lines in hits.items():
            if not lines:
                continue
            totals = combined.setdefault(source, {})
            for line, count in lines.items():
                key = str(line)
                totals[key] = totals.get(key, 0) + count
    return combined


def write_coverage(target: Path, maps: list[dict]) -> str:
    scripts = merge_hits(maps)
    count = sum(len(lines) for lines in scripts.values())
    summary = (f"{count} distinct Lua line{'s' if count != 1 else ''} executed "
               f"across {len(scripts)} script{'s' if len(scripts) != 1 else ''}.")
    report = [
        "# Lua execution counts", "", summary, "",
        "Line numbers refer to the compiled Lua in the save. Paths include a digest of each script.",
        "The [LCOV file](coverage.lcov) contains observed lines only. Ignore percentages inferred from it.",
    ]
    if scripts:
        report.extend(["", "| Script | Distinct lines | Hits |", "| --- | ---: | ---: |"])
    busiest = []
    with (target / "coverage.lcov").open("w", encoding="utf-8", newline="\n") as out:
        for source, lines in sorted(scripts.items()):
            report.append(f"| `{source}` | {len(lines)} | {sum(lines.values())} |")
            print(f"SF:{source}", file=out)
            for line, hits in sorted(lines.items(), key=lambda item: int(item[0])):
                print(f"DA:{line},{hits}", file=out)
                busiest.append((-hits, source, int(line)))
            print("end_of_record", file=out)
    if busiest:
        report.extend(["", "## Most visited lines", "", "| Script | Line | Hits |", "| --- | ---: | ---: |"])
        for negative, source, line in sorted(busiest)[:20]:
            report.append(f"| `{source}` | {line} | {-negative} |")
    (target / "coverage.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    return summary
