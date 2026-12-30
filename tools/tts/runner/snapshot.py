"""An offline plan view, drawn from the actual simulated object positions."""

import math
from xml.etree import ElementTree as ET


def draw(path, label, rows):
    rows = [r for r in rows if all(isinstance(r.get(k), (int, float)) and math.isfinite(r[k])
                                    for k in ("x", "z"))]
    size = 900
    svg = ET.Element("svg", xmlns="http://www.w3.org/2000/svg", viewBox="0 0 900 970",
                     width=str(size), height="970", **{"font-family": "system-ui, sans-serif"})
    ET.SubElement(svg, "rect", width="900", height="970", fill="#101824")
    ET.SubElement(svg, "text", x="32", y="44", fill="#fff1d2", **{"font-size": "24"}).text = label
    ET.SubElement(svg, "text", x="32", y="71", fill="#b5c5d6").text = (
        f"Simulated positions   /   {len(rows)} objects   /   Hover for name and ID")
    spread = max([10] + [abs(r[k]) for r in rows for k in ("x", "z")])
    scale = 393 / spread
    for i in range(-10, 11):
        offset = i * 40
        ET.SubElement(svg, "path", d=f"M{450+offset} 115v800 M50 {515+offset}h800",
                      stroke="#496383" if i == 0 else "#233243")
    for row in sorted(rows, key=lambda row: row.get("y") or 0):
        x = 450 + row["x"] * scale
        y = 515 - row["z"] * scale
        marker = ET.SubElement(svg, "circle", cx=f"{x:.2f}", cy=f"{y:.2f}",
                               r="5", fill="#f3bd72", stroke="#593f2b")
        name = f"{row['name']}  [{row['guid']}]"
        ET.SubElement(marker, "title").text = name
        if len(rows) <= 10:
            ET.SubElement(svg, "text", x=f"{x+10 if x<650 else x-10:.2f}", y=f"{y+5:.2f}",
                          fill="#e1eaf2", **{"text-anchor": "start" if x < 650 else "end"}).text = name
    ET.SubElement(svg, "text", x="50", y="944", fill="#b5c5d6").text = (
        f"Grid spacing {40/scale:.2f} inches   /   Top view   /   +Z up")
    ET.ElementTree(svg).write(path, encoding="utf-8", xml_declaration=True)
