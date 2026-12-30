include "advisory-findings";

def finding($line): {file: "guide.md", line: $line, message: "<a> & b"};
def report($before; $after): [[$before, $after] | summary("test")];
def check($case): if . then true else error($case) end;

(report([finding(1)]; [finding(4)]) == ["## test", "", "New findings · 0", ""] |
  check("Moving a line must not create a finding")),
(report([finding(1), finding(9)]; [finding(1)]) == ["## test", "", "New findings · 0", ""] |
  check("Removing one occurrence must leave the other quiet")),
(report([finding(1)]; [finding(2), finding(3)]) ==
  ["## test", "", "New findings · 1", "", "<pre>", "Example at guide.md:3  &lt;a&gt; &amp; b", "</pre>"] |
  check("Show only the extra occurrence and escape the message")),
(report([]; [range(1; 28) | finding(.)]) |
  .[2] == "New findings · 27" and .[3] == "Showing the first 25." and
  (map(select(startswith("guide.md:"))) | length) == 25 |
  check("Count every new finding and list at most 25"))
