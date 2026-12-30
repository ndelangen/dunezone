"""Write the same verdict to the terminal, GitHub summary, JSON and JUnit."""

import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree as ET


def xml_text(text):
    return re.sub(r"[^\x09\x0a\x0d\x20-\ud7ff\ue000-\ufffd\U00010000-\U0010ffff]", "?", text)


def cell(text):
    return xml_text(text).replace("|", r"\|").replace("`", "'").replace("\n", " ")


def failure_message(error):
    # Keep both the expected and the observed value, even in one-line JUnit views.
    lines = error.splitlines()
    if not error.startswith("Traceback"):
        return lines[0][:400] if lines else "Scenario failed"
    return " ".join(line for line in lines if line and not line[0].isspace())[-400:]


def write_junit(target, data):
    suite = ET.Element("testsuite", name="TTS", tests=str(len(data["cases"])),
                       failures=str(data["failed"]), time=f"{data['seconds']:.3f}")
    for case in data["cases"]:
        test = ET.SubElement(suite, "testcase", name=xml_text(case["name"]),
                             classname=xml_text(case["file"]), time=str(case["seconds"]))
        if case.get("error") is not None:
            error = xml_text(case["error"]).strip()
            ET.SubElement(test, "failure", message=failure_message(error)).text = error
    ET.ElementTree(suite).write(target / "junit.xml", encoding="utf-8", xml_declaration=True)


def artifact_links(target, name, key, run):
    folder = run["path"]
    if not (target / folder).is_dir():
        return []
    lines = ["", f"`{cell(name)}` ({key})", ""]
    for label, file in (("Trace", "trace.jsonl"), ("Console", "console.txt")):
        if (target / folder / file).exists():
            lines.append(f"- [{label}]({folder}/{file})")
    lines.extend(f"- [{image}]({folder}/{image})" for image in run.get("images", []))
    return lines


def scenario_row(case, name):
    status = "Fail" if "error" in case else "Pass"
    runs = case["runs"].values()
    checks = sum(len(run.get("checks", [])) for run in runs)
    players = max((len(run.get("actions", {})) for run in runs), default=0)
    return f"| `{cell(name)}` | {status} | {case['seconds']:.2f}s | {players} | {checks} |"


def write_markdown(target, data, summary):
    md = [f"## TTS scenarios ({data['engine']})", "", summary, "",
          "| Scenario | Result | Time | Active players | Checks |", "| --- | --- | ---: | ---: | ---: |"]
    failures, details = [], []
    for case in data["cases"]:
        name = f"{case['file']}::{case['name']}"
        error = case.get("error")
        md.append(scenario_row(case, name))
        if error is not None:
            excerpt = xml_text(error).strip()[-2000:]
            failures += ["", f"### `{cell(name)}`", "", *["    " + line for line in excerpt.splitlines()]]
            print(f"FAIL {name}\n{excerpt}", file=sys.stderr)
        for key, run in case["runs"].items():
            details.extend(artifact_links(target, name, key, run))
    if data.get("coverage"):
        md.extend(["", data["coverage"]])
        details.extend(["", "[Lua line hits](coverage.md) · [LCOV](coverage.lcov)"])
    overview = "\n".join(md + failures) + "\n"
    (target / "report.md").write_text(overview + "\n".join(details) + "\n", encoding="utf-8")
    (target / "summary.md").write_text(
        overview + "\nDownload the artifact starting with `tts-scenarios-` for traces, images and JUnit results.\n",
        encoding="utf-8")


def report(target: Path, engine, cases, seconds, coverage=None):
    failed = sum("error" in case for case in cases)
    passed = len(cases) - failed
    summary = f"{passed} passed, {failed} failed in {seconds:.2f}s"
    data = {"engine": engine, "passed": passed, "failed": failed,
            "seconds": round(seconds, 3), "cases": cases}
    if coverage:
        data["coverage"] = coverage
    (target / "report.json").write_text(json.dumps(data, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    write_junit(target, data)
    write_markdown(target, data, summary)
    print(f"{summary}\nReport in {target / 'report.md'}")
    return int(bool(failed))
