"""An offline plan view, drawn from the actual simulated object positions."""

import math
from xml.etree import ElementTree as ET

from .reports import xml_text


def grid(label, count):
    svg = ET.Element("svg", xmlns="http://www.w3.org/2000/svg", viewBox="0 0 900 970",
                     width="900", height="970", **{"font-family": "system-ui, sans-serif"})
    ET.SubElement(svg, "rect", width="900", height="970", fill="#101824")
    ET.SubElement(svg, "text", x="32", y="44", fill="#fff1d2", **{"font-size": "24"}).text = xml_text(label)
    ET.SubElement(svg, "text", x="32", y="71", fill="#b5c5d6").text = (
        f"Simulated positions   /   {count} objects   /   Hover for name and ID")
    for i in range(-10, 11):
        offset = i * 40
        ET.SubElement(svg, "path", d=f"M{450+offset} 115v800 M50 {515+offset}h800",
                      stroke="#496383" if i == 0 else "#233243")
    return svg


def draw_marker(svg, row, scale, show_label):
    x = 450 + row["x"] * scale
    y = 515 - row["z"] * scale
    marker = ET.SubElement(svg, "circle", cx=f"{x:.2f}", cy=f"{y:.2f}",
                           r="5", fill="#f3bd72", stroke="#593f2b")
    name = xml_text(f"{row['name']}  [{row['guid']}]")
    ET.SubElement(marker, "title").text = name
    if show_label:
        offset, anchor = (10, "start") if x < 650 else (-10, "end")
        ET.SubElement(svg, "text", x=f"{x+offset:.2f}", y=f"{y+5:.2f}",
                      fill="#e1eaf2", **{"text-anchor": anchor}).text = name


def has_position(row):
    return all(isinstance(row.get(k), (int, float)) and math.isfinite(row[k]) for k in ("x", "z"))


def draw(path, label, rows):
    rows = [r for r in rows if has_position(r)]
    svg = grid(label, len(rows))
    spread = max([10] + [max(abs(r["x"]), abs(r["z"])) for r in rows])
    scale = 393 / spread
    for row in sorted(rows, key=lambda row: row.get("y") or 0):
        draw_marker(svg, row, scale, len(rows) <= 10)
    ET.SubElement(svg, "text", x="50", y="944", fill="#b5c5d6").text = (
        f"Grid spacing {40/scale:.2f} inches   /   Top view   /   +Z up")
    ET.ElementTree(svg).write(path, encoding="utf-8", xml_declaration=True)
