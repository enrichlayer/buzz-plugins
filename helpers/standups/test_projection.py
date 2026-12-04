import pathlib
import runpy
import unittest

project = runpy.run_path(str(pathlib.Path(__file__).with_name("enrichlayer-standups")))["project"]


class Projection(unittest.TestCase):
    def test_preserves_verified_keys_and_checkout_without_inventing_a_checkin(self):
        date = "2026-01-01"
        data = dict(attendanceVersion=2, channelName="team-daily", buzzChannelId="channel",
                    buzzEnabled=True, today=dict(expected=1, posted=0, date=date),
                    requiredPeople=[dict(id=1, name="Sample", timezone="UTC", keys=["a","b"], checkout=42)],
                    days=[], blockers=[])
        row, = project(data,date)["rows"]
        self.assertEqual((row["first"],row["last"],row["keys"]), (None,42,["a","b"]))
        data["today"]["posted"] = 1
        with self.assertRaises(ValueError):
            project(data,date)
        data["attendanceVersion"] = 1
        with self.assertRaises(ValueError):
            project(data,date)


if __name__ == "__main__":
    unittest.main()
