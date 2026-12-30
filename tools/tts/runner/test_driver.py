"""Exercise the Node driver's actual pipes with a slow table."""

import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import unittest

from runner.typescript import command


class DriverTest(unittest.TestCase):
    def test_initialized_streams_preserve_delayed_and_large_messages(self):
        with tempfile.TemporaryDirectory() as folder:
            scenario = Path(folder, "pipe.ts")
            scenario.write_text("""
                void process.stdin.isTTY;
                void process.stdout.isTTY;
                export function echo(table) {
                    const text = "x".repeat(Number(process.env.TTS_PIPE_SIZE));
                    if (table.run(text) !== text) throw new Error('Reply changed in transit.');
                }
            """, encoding="utf-8")
            for size in (1, 1024 * 1024):
                with self.subTest(size=size):
                    self.echo(scenario, size)

    def echo(self, scenario, size):
        args = command("driver.ts", str(scenario), "echo", "sim")
        with subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, bufsize=0,
                              env=dict(os.environ, TTS_PIPE_SIZE=str(size))) as child:
            # Wait until Node starts writing. A short request will block on the
            # delayed reply, while a large one fills stdout before we drain it.
            first = child.stdout.read(1)
            time.sleep(.05)
            text = "x" * size
            try:
                rest, err = child.communicate((json.dumps({"value": text}) + "\n").encode(), timeout=10)
            finally:
                if child.poll() is None:
                    child.kill()
            self.assertEqual(child.returncode, 0, err or rest[-500:])
            self.assertEqual(list(map(json.loads, (first + rest).splitlines())), [["run", text], ["passed"]])
