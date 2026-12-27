"""Samlet plan: opgraderinger først, derefter nye steder oven på dem."""

import numpy as np
import pandas as pd

from src import placement
from src.fair_optimize import FairPick


def _demand() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "x": [0.0, 50.0, 5000.0], "y": [0.0, 0.0, 0.0], "pop": [10.0, 20.0, 30.0], "pop60": [2.0, 4.0, 6.0],
            "risk": [1.0, 2.0, 3.0], "risk_2036": [1.0, 2.0, 3.0], "klasse": [0, 0, 0],
            "dist_247": [2000.0, 2000.0, 2000.0], "t_ems": [12.0, 12.0, 12.0], "responstid_min": [10.0, 10.0, 10.0],
            "t_now": [12.0, 12.0, 12.0],
        }
    )


SITES = pd.DataFrame({"x": [0.0, 5000.0], "y": [0.0, 0.0], "klasse": [0, 0], "t_ems": [12.0, 12.0], "responstid_min": [10.0, 10.0]})


def test_apply_picks_shortens_time_near_site_without_mutating_input():
    demand = _demand()
    picks = placement.run(demand, SITES.head(1), 1, None)

    after = placement.apply_picks(demand, SITES, picks)

    assert after["dist_247"].tolist() == [0.0, 50.0, 2000.0]
    assert (after["t_now"].to_numpy()[:2] < 12).all() and after["t_now"].iloc[2] == 12
    assert demand["dist_247"].tolist() == [2000.0] * 3


def test_new_sites_avoid_places_already_solved_by_an_upgrade():
    demand = _demand()
    upgrade = placement.run(demand, SITES.iloc[[1]].reset_index(drop=True), 1, None)
    after = placement.apply_picks(demand, SITES.iloc[[1]].reset_index(drop=True), upgrade)

    picks = placement.run(after, SITES, 2, None)

    assert [p.candidate for p in picks] == [0]


def test_cumulative_residents_counts_each_person_once():
    picks = [FairPick(1, 0, 0, 1.0, (0, 1), (0.1, 0.1)), FairPick(2, 1, 0, 1.0, (1, 2), (0.1, 0.1))]

    total = placement.cumulative_residents(picks, np.array([10.0, 20.0, 30.0]))

    assert total.tolist() == [30, 60]
