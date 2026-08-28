"""
SIH26092 - Geo-Spatial Partner Locator & Router

POST /locate-partners { user_lat, user_lon, recommended_scheme, radius_km?, lang? }
  -> ranked_partners[]

Takes the applicant's coordinates and the channel-partner directory, computes
great-circle (haversine) distances, filters by radius, then hands off to
rank_partners() for scheme-match and fund-health ranking.

NOTE: the partner directory (channel_partners.csv) is illustrative sample data
for the prototype. Institution types (SCA / PSB / RRB / NBFC-MFI) mirror the
real NSFDC channel-finance ecosystem in Odisha, but branch coordinates and
fund-utilisation figures are synthetic.
"""

from typing import Optional
import math
import os

import pandas as pd

from partner_ranker import rank_partners

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PARTNERS_CSV = os.path.join(BASE_DIR, "channel_partners.csv")

EARTH_RADIUS_KM = 6371.0

# A point inside the sample directory's coverage (Cuttack, Odisha) that the UI
# can offer as a demo location when the browser's real GPS position is far
# from the sample data or geolocation is blocked.
DEMO_LOCATION = {"latitude": 20.4625, "longitude": 85.8830, "label": "Cuttack, Odisha (demo)"}

_partners_cache: Optional[pd.DataFrame] = None


def _load_partners(partners_csv: str = PARTNERS_CSV) -> pd.DataFrame:
    global _partners_cache
    if partners_csv == PARTNERS_CSV:
        if _partners_cache is None:
            _partners_cache = pd.read_csv(partners_csv)
        return _partners_cache
    return pd.read_csv(partners_csv)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two lat/long points, in km."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (math.sin(d_phi / 2) ** 2
         + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return EARTH_RADIUS_KM * c


def _clean(v):
    """Convert pandas/numpy scalars to plain JSON-safe Python values."""
    if v is None:
        return None
    try:
        if pd.isna(v):
            return None
    except (TypeError, ValueError):
        pass
    if hasattr(v, "item"):
        return v.item()
    return v


def locate_partners(user_lat: float, user_lon: float, recommended_scheme: str,
                     radius_km: float = 50.0, lang: str = "en",
                     partners_csv: str = PARTNERS_CSV) -> list[dict]:
    """load partners -> distance from user -> radius filter -> rank_partners()."""
    df = _load_partners(partners_csv)

    shortlist = []
    for _, row in df.iterrows():
        dist = haversine_km(user_lat, user_lon, float(row["latitude"]), float(row["longitude"]))
        if dist <= radius_km:
            record = {col: _clean(row[col]) for col in df.columns}
            record["distance_km"] = round(dist, 2)
            shortlist.append(record)

    return rank_partners(recommended_scheme, shortlist, lang=lang)


def partner_directory_summary() -> dict:
    df = _load_partners()
    return {
        "total_partners": int(len(df)),
        "by_category": {k: int(v) for k, v in df["category"].value_counts().items()},
        "by_status": {k: int(v) for k, v in df["fund_utilization_status"].value_counts().items()},
        "coverage": {
            "lat_min": float(df["latitude"].min()), "lat_max": float(df["latitude"].max()),
            "lon_min": float(df["longitude"].min()), "lon_max": float(df["longitude"].max()),
            "state": "Odisha",
        },
        "demo_location": DEMO_LOCATION,
    }


if __name__ == "__main__":
    results = locate_partners(DEMO_LOCATION["latitude"], DEMO_LOCATION["longitude"],
                              recommended_scheme="micro_finance", radius_km=50)
    print(f"Found {len(results)} scheme-matched partners within 50km of {DEMO_LOCATION['label']}:")
    for p in results:
        print(f"  #{p['rank']} {p['name']} - {p['distance_km']}km - {p['status_label']} - "
              f"eligible={p['eligible_for_disbursement']}")
