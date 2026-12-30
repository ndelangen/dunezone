"""Write the same verdict to the terminal, GitHub summary, JSON and JUnit."""

import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree as ET


def clean(text):
    return re.sub(r"[^\x09\x0a\x0d\x20-\ud7ff\ue000-\ufffd\U00010000-\U0010ffff]", "?", text)


def cell(text):
    return clean(text).replace("|", r"\|").replace("`", "'").replace("\n", " ")


def report(target: Path, engine, cases, seconds):
    failed = sum("error" in case for case in cases)
    total = len(cases)
    summary = f"{total - failed} passed, {failed} failed in {seconds:.2f}s"
    data = {"engine": engine, "passed": total - failed, "failed": failed,
            "seconds": round(seconds, 3), "cases": cases}
    (target / "report.json").write_text(json.dumps(data, indent=2, allow_nan=False) + "\n")
    suite = ET.Element("testsuite", name="TTS", tests=str(total), failures=str(failed), time=f"{seconds:.3f}")
    md = [f"## TTS scenarios ({engine})", "", summary, "",
          "| Scenario | Result | Time | Checks |", "| --- | --- | ---: | ---: |"]
    failures, details = [], []
    for case in cases:
        name = f"{case['file']}::{case['name']}"
        test = ET.SubElement(suite, "testcase", name=clean(case["name"]),
                             classname=clean(case["file"]), time=str(case["seconds"]))
        error = case.get("error")
        checks = sum(len(run.get("checks", [])) for run in case["runs"].values())
        status = "Fail" if error is not None else "Pass"
        md.append(f"| `{cell(name)}` | {status} | {case['seconds']:.2f}s | {checks} |")
        if error is not None:
            clean_error = clean(error).strip()
            ET.SubElement(test, "failure", message=clean_error.split("\n")[-1][:400]).text = clean_error
            failures += ["", f"### `{cell(name)}`", "",
                         *["    " + line for line in clean_error[-2000:].splitlines()]]
            print(f"FAIL {name}\n{clean_error[-2000:]}", file=sys.stderr)
        for key, run in case["runs"].items():
            folder = run["path"]
            if (target / folder).is_dir():
                details += ["", f"`{cell(name)}` ({key})", ""]
                if (target / folder / "trace.jsonl").exists():
                    details.append(f"- [Trace]({folder}/trace.jsonl)")
                if (target / folder / "console.txt").exists():
                    details.append(f"- [Console]({folder}/console.txt)")
                details.extend(f"- [{image}]({folder}/{image})" for image in run.get("images", []))
    ET.ElementTree(suite).write(target / "junit.xml", encoding="utf-8", xml_declaration=True)
    overview = "\n".join(md + failures) + "\n"
    (target / "report.md").write_text(overview + "\n".join(details) + "\n")
    (target / "summary.md").write_text(
        overview + "\nDownload the `tts-scenarios` artifact for traces, images and JUnit results.\n")
    print(f"{summary}\nReport in {target / 'report.md'}")
    return int(bool(failed))
