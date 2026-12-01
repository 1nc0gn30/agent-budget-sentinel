"""Unit tests for the budget runway forecaster.

100% Python Standard Library — Zero External Dependencies.
"""

from __future__ import annotations

import unittest

from agent_budget_sentinel.calculator import forecast_runway


class TestForecastRunway(unittest.TestCase):
    def test_exact_exhaustion_math(self):
        out = forecast_runway(2.50, 5.00, 0.25)
        self.assertAlmostEqual(out["remaining_usd"], 2.50)
        self.assertAlmostEqual(out["minutes_remaining"], 10.0)
        self.assertEqual(out["verdict"], "TRIPS_WITHIN_HOUR")

    def test_healthy_long_runway(self):
        out = forecast_runway(1.00, 5.00, 0.001)
        self.assertAlmostEqual(out["minutes_remaining"], 4000.0)
        self.assertEqual(out["verdict"], "HEALTHY")

    def test_trips_today_band(self):
        out = forecast_runway(0.00, 5.00, 0.01)
        self.assertAlmostEqual(out["minutes_remaining"], 500.0)
        self.assertEqual(out["verdict"], "TRIPS_TODAY")

    def test_boundary_sixty_minutes(self):
        # Exact binary fractions: 3.0 / 0.09375 == 32.0, 3.0 / 0.046875 == 64.0.
        quick = forecast_runway(0.0, 3.0, 0.09375)
        self.assertEqual(quick["minutes_remaining"], 32.0)
        self.assertEqual(quick["verdict"], "TRIPS_WITHIN_HOUR")
        slow = forecast_runway(0.0, 3.0, 0.046875)
        self.assertEqual(slow["minutes_remaining"], 64.0)
        self.assertEqual(slow["verdict"], "TRIPS_TODAY")

    def test_zero_velocity_is_idle_not_infinite(self):
        out = forecast_runway(2.00, 5.00, 0.0)
        self.assertAlmostEqual(out["remaining_usd"], 3.00)
        self.assertIsNone(out["minutes_remaining"])
        self.assertEqual(out["verdict"], "IDLE")

    def test_exhausted_budget_reports_zero(self):
        out = forecast_runway(5.00, 5.00, 1.0)
        self.assertEqual(out["minutes_remaining"], 0.0)
        self.assertEqual(out["verdict"], "EXHAUSTED")

    def test_overspend_clamps_to_zero(self):
        out = forecast_runway(9.99, 5.00, 1.0)
        self.assertEqual(out["remaining_usd"], 0.0)
        self.assertEqual(out["verdict"], "EXHAUSTED")

    def test_negative_inputs_clamped(self):
        out = forecast_runway(-3.0, -5.0, -0.5)
        self.assertEqual(out["remaining_usd"], 0.0)
        self.assertEqual(out["verdict"], "EXHAUSTED")

    def test_garbage_inputs_do_not_raise(self):
        out = forecast_runway(None, "abc", {})
        self.assertEqual(out["remaining_usd"], 0.0)
        self.assertEqual(out["verdict"], "EXHAUSTED")

    def test_zero_ceiling_is_exhausted(self):
        out = forecast_runway(0.0, 0.0, 0.0)
        self.assertEqual(out["verdict"], "EXHAUSTED")


if __name__ == "__main__":
    unittest.main()
