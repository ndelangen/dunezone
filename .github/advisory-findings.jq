def summary($tool):
  # Ignore line shifts but report additional occurrences of the same finding.
  if length != 2 then error("Expected a base report and a proposed report") else . end |
  (.[0] | map(del(.line))) as $before |
  [.[1] | group_by(del(.line))[] |
    (.[0] | del(.line)) as $key |
    ($before | map(select(. == $key)) | length) as $count |
    # For identical messages we know how many were added, but not which lines are new.
    sort_by(.line)[$count:][] | .example = ($count > 0)] |
  "## \($tool)", "", "New findings · \(length)", (if length > 25 then "Showing the first 25." else empty end), "",
  (if length > 0 then "<pre>",
    (sort_by(.file, .line)[:25][] |
      (if .example then "Example at " else "" end) + "\(.file):\(.line)  \(.message)" |
      gsub("[[:cntrl:]]"; " ") | .[:600] | @html),
    "</pre>" else empty end);
