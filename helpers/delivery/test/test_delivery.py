"""python3 helpers/delivery/test/test_delivery.py: the helper's request and reply rules, with no network."""
import importlib.machinery
import importlib.util
import pathlib
import unittest
from unittest import mock

path = str(pathlib.Path(__file__).parent.parent / "enrichlayer-delivery")
loader = importlib.machinery.SourceFileLoader("delivery", path)
module = importlib.util.module_from_spec(importlib.util.spec_from_loader("delivery", loader))
loader.exec_module(module)


class Requests(unittest.TestCase):
    def test_known_requests(self):
        self.assertEqual(module.path_for({"op": "summary", "cursor": "a b"}),
                         "/api/factory/delivery?repo=vertical-int%2Ftools&cursor=a+b")
        self.assertEqual(module.path_for({"op": "changes", "state": "approved", "q": "DEV-1&repo=x"}),
                         "/api/factory/delivery/changes?repo=vertical-int%2Ftools&state=approved&q=DEV-1%26repo%3Dx")
        self.assertEqual(module.path_for({"op": "change", "id": "abc"}),
                         "/api/factory/delivery/changes/abc?repo=vertical-int%2Ftools")

    def test_refused_requests(self):
        for request in ({}, {"op": "land"}, {"op": "change"}, {"op": "change", "id": "../x"}, {"op": "change", "id": ".."},
                        {"op": "changes", "state": "all"}, {"op": "summary", "cursor": 3}, {"op": "changes", "q": "x" * 81}):
            with self.assertRaises(module.Refused, msg=str(request)):
                module.path_for(request)

    def test_replies(self):
        self.assertEqual(module.reply_for(304, ""), {"ok": True, "notModified": True})
        self.assertEqual(module.reply_for(200, '{"version":1}'), {"ok": True, "data": {"version": 1}})
        for status, code in ((302, "signin"), (401, "signin"), (403, "forbidden"), (404, "missing"), (503, "unavailable")):
            with self.assertRaisesRegex(module.Refused, code):
                module.reply_for(status, "secret body")
        with self.assertRaisesRegex(module.Refused, "version"):
            module.reply_for(200, '{"version":2}')

    def test_the_time_limit_covers_both_programs_and_leaves_room_to_start(self):
        # Buzz stops the helper after 5 seconds, counted from before Python starts.
        self.assertLessEqual(module.BUDGET, 4)
        given = []

        def slow(command, **options):
            given.append(options["timeout"])
            clock[0] += 3
            return b"aaa.bbb.ccc" if command[0] == "cloudflared" else b"{}\n200"

        clock = [100.0]
        with mock.patch.object(module.time, "monotonic", lambda: clock[0]), mock.patch.object(module.subprocess, "check_output", slow):
            module.fetch("/x", 100.0 + module.BUDGET)
        self.assertEqual(given, [module.BUDGET, module.BUDGET - 3])


if __name__ == "__main__":
    unittest.main()
