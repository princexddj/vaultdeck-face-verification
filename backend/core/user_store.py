"""
Lightweight SQLite user profile & privacy-first location store.
Uses simple indexed geohash string-prefix matching for zero-cost nearby queries.
"""

import json
import sqlite3
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from backend.core.geo import encode_geohash, get_search_prefixes, sanitize_coordinates

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "vaultdeck.db"


class UserStore:
    def __init__(self, db_path: Path | str = DEFAULT_DB_PATH):
        self.db_path = str(db_path)
        self._mem_conn: Optional[sqlite3.Connection] = None
        if self.db_path != ":memory:":
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        self._init_db()
        self._seed_demo_users_if_empty()

    def _connect(self) -> sqlite3.Connection:
        if self.db_path == ":memory:":
            if self._mem_conn is None:
                self._mem_conn = sqlite3.connect(":memory:", check_same_thread=False)
                self._mem_conn.row_factory = sqlite3.Row
                self._mem_conn.execute("PRAGMA case_sensitive_like = ON")
            return self._mem_conn
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA case_sensitive_like = ON")
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    age INTEGER NOT NULL,
                    city TEXT NOT NULL DEFAULT '',
                    bio TEXT NOT NULL DEFAULT '',
                    avatar TEXT NOT NULL DEFAULT '',
                    photos TEXT NOT NULL DEFAULT '[]',
                    looking_for TEXT NOT NULL DEFAULT '[]',
                    interests TEXT NOT NULL DEFAULT '[]',
                    is_verified INTEGER NOT NULL DEFAULT 0,
                    lat REAL,
                    lng REAL,
                    geohash TEXT,
                    max_distance_km INTEGER NOT NULL DEFAULT 25,
                    incognito INTEGER NOT NULL DEFAULT 0,
                    updated_at INTEGER NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_users_geohash ON users(geohash)"
            )
            conn.commit()

    def _row_to_dict(self, row: sqlite3.Row) -> Dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"],
            "age": row["age"],
            "city": row["city"],
            "bio": row["bio"],
            "avatar": row["avatar"],
            "photos": json.loads(row["photos"] or "[]"),
            "looking_for": json.loads(row["looking_for"] or "[]"),
            "interests": json.loads(row["interests"] or "[]"),
            "is_verified": bool(row["is_verified"]),
            "lat": row["lat"],
            "lng": row["lng"],
            "geohash": row["geohash"],
            "max_distance_km": row["max_distance_km"],
            "incognito": bool(row["incognito"]),
            "updated_at": row["updated_at"],
        }

    def upsert_user(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        user_id = payload["id"]
        existing = self.get_user(user_id)
        now = int(time.time())

        lat = payload.get("lat", existing["lat"] if existing else None)
        lng = payload.get("lng", existing["lng"] if existing else None)
        geohash = existing["geohash"] if existing else None

        if lat is not None and lng is not None:
            lat, lng = sanitize_coordinates(float(lat), float(lng))
            geohash = encode_geohash(lat, lng, precision=5)

        record = {
            "id": user_id,
            "name": payload.get("name", existing["name"] if existing else "Member"),
            "age": int(payload.get("age", existing["age"] if existing else 23)),
            "city": payload.get("city", existing["city"] if existing else ""),
            "bio": payload.get("bio", existing["bio"] if existing else ""),
            "avatar": payload.get("avatar", existing["avatar"] if existing else ""),
            "photos": json.dumps(payload.get("photos", existing["photos"] if existing else [])),
            "looking_for": json.dumps(payload.get("looking_for", existing["looking_for"] if existing else [])),
            "interests": json.dumps(payload.get("interests", existing["interests"] if existing else [])),
            "is_verified": int(bool(payload.get("is_verified", existing["is_verified"] if existing else False))),
            "lat": lat,
            "lng": lng,
            "geohash": geohash,
            "max_distance_km": int(payload.get("max_distance_km", existing["max_distance_km"] if existing else 25)),
            "incognito": int(bool(payload.get("incognito", existing["incognito"] if existing else False))),
            "updated_at": now,
        }

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO users (
                    id, name, age, city, bio, avatar, photos, looking_for,
                    interests, is_verified, lat, lng, geohash,
                    max_distance_km, incognito, updated_at
                )
                VALUES (
                    :id, :name, :age, :city, :bio, :avatar, :photos, :looking_for,
                    :interests, :is_verified, :lat, :lng, :geohash,
                    :max_distance_km, :incognito, :updated_at
                )
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    age = excluded.age,
                    city = excluded.city,
                    bio = excluded.bio,
                    avatar = excluded.avatar,
                    photos = excluded.photos,
                    looking_for = excluded.looking_for,
                    interests = excluded.interests,
                    is_verified = excluded.is_verified,
                    lat = excluded.lat,
                    lng = excluded.lng,
                    geohash = excluded.geohash,
                    max_distance_km = excluded.max_distance_km,
                    incognito = excluded.incognito,
                    updated_at = excluded.updated_at
                """,
                record,
            )
            conn.commit()

        return self.get_user(user_id)  # type: ignore[return-value]

    def update_location(
        self,
        user_id: str,
        lat: float,
        lng: float,
        city: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Truncate coordinates to 3 decimal places (~110m precision),
        compute a 5-char geohash, and persist to the user record.
        """
        rounded_lat, rounded_lng = sanitize_coordinates(lat, lng)
        geohash = encode_geohash(rounded_lat, rounded_lng, precision=5)
        now = int(time.time())

        existing = self.get_user(user_id)
        if not existing:
            return self.upsert_user(
                {
                    "id": user_id,
                    "name": "Maya",
                    "age": 23,
                    "city": city or "",
                    "lat": rounded_lat,
                    "lng": rounded_lng,
                }
            )

        with self._connect() as conn:
            if city is not None:
                conn.execute(
                    """
                    UPDATE users
                    SET lat = ?, lng = ?, geohash = ?, city = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (rounded_lat, rounded_lng, geohash, city, now, user_id),
                )
            else:
                conn.execute(
                    """
                    UPDATE users
                    SET lat = ?, lng = ?, geohash = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (rounded_lat, rounded_lng, geohash, now, user_id),
                )
            conn.commit()

        return self.get_user(user_id)  # type: ignore[return-value]

    def get_user(self, user_id: str) -> Optional[Dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return self._row_to_dict(row) if row else None

    def find_nearby_users(
        self,
        geohash: str,
        exclude_user_id: Optional[str] = None,
        max_distance_km: Optional[float] = None,
        limit: int = 50,
    ) -> Dict[str, Any]:
        """
        Zero-cost nearby query using pure string-prefix matching on `geohash`
        across the current geohash cell and its 8 adjacent neighbors.
        """
        prefixes = get_search_prefixes(geohash, max_distance_km=max_distance_km)
        like_clauses = " OR ".join(["geohash LIKE ?" for _ in prefixes])
        params: List[Any] = [f"{p}%" for p in prefixes]

        sql = f"""
            SELECT * FROM users
            WHERE incognito = 0
              AND geohash IS NOT NULL
              AND ({like_clauses})
        """
        if exclude_user_id:
            sql += " AND id != ?"
            params.append(exclude_user_id)

        sql += " ORDER BY updated_at DESC LIMIT ?"
        params.append(int(limit))

        with self._connect() as conn:
            rows = conn.execute(sql, params).fetchall()

        return {
            "search_prefixes": prefixes,
            "profiles": [self._row_to_dict(r) for r in rows],
        }

    def _seed_demo_users_if_empty(self) -> None:
        with self._connect() as conn:
            count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if count > 0:
            return

        demo_users = [
            {
                "id": "user_maya",
                "name": "Maya",
                "age": 23,
                "city": "Bhubaneswar",
                "bio": "Exploring brutalist architecture & mid-century design.",
                "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
                "photos": [
                    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
                    "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80",
                ],
                "looking_for": ["Long-term", "Friends"],
                "interests": ["Architecture", "UI/UX", "Photography"],
                "is_verified": True,
                "lat": 20.296,
                "lng": 85.825,
                "max_distance_km": 25,
            },
            {
                "id": "user_aerin",
                "name": "Aerin",
                "age": 24,
                "city": "Bhubaneswar",
                "bio": "Curating vinyl sets and late-night espresso spots around Saheed Nagar.",
                "avatar": "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80",
                "photos": [
                    "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80",
                    "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80",
                ],
                "looking_for": ["Long-term"],
                "interests": ["Vinyl", "Specialty Coffee", "Design"],
                "is_verified": True,
                "lat": 20.299,  # ~0.4 km from Maya -> "Less than 1 km away"
                "lng": 85.828,
            },
            {
                "id": "user_rohan",
                "name": "Rohan",
                "age": 26,
                "city": "Bhubaneswar",
                "bio": "Building indie synth hardware & cycling around Khandagiri at sunrise.",
                "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80",
                "photos": [
                    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80",
                    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80",
                ],
                "looking_for": ["Long-term", "Creative Collabs"],
                "interests": ["Synthesizers", "Cycling", "Film"],
                "is_verified": True,
                "lat": 20.275,  # ~2.7 km -> "3 km away"
                "lng": 85.812,
            },
            {
                "id": "user_ananya",
                "name": "Ananya",
                "age": 25,
                "city": "Bhubaneswar",
                "bio": "Documentary filmmaker chasing monsoon light and street food.",
                "avatar": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
                "photos": [
                    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
                    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
                ],
                "looking_for": ["Long-term", "Friends"],
                "interests": ["Cinema", "Photography", "Travel"],
                "is_verified": True,
                "lat": 20.332,  # ~4.1 km (adjacent geohash cell) -> "4 km away"
                "lng": 85.818,
            },
            {
                "id": "user_kabir",
                "name": "Kabir",
                "age": 27,
                "city": "Bhubaneswar",
                "bio": "Minimalist industrial designer. Always down for a quiet bookstore stroll.",
                "avatar": "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80",
                "photos": [
                    "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80",
                ],
                "looking_for": ["Long-term"],
                "interests": ["Industrial Design", "Books", "Running"],
                "is_verified": True,
                "lat": 20.241,  # ~6.7 km (neighbor cell) -> "7 km away"
                "lng": 85.852,
            },
            {
                "id": "user_tara",
                "name": "Tara",
                "age": 24,
                "city": "Cuttack",
                "bio": "Ceramicist & weekend trail hiker across Odisha.",
                "avatar": "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80",
                "photos": [
                    "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80",
                ],
                "looking_for": ["Friends", "Long-term"],
                "interests": ["Ceramics", "Hiking", "Art"],
                "is_verified": True,
                "lat": 20.462,  # ~19.5 km (visible when max_distance_km > 15 -> 4-char grid)
                "lng": 85.883,
            },
            {
                "id": "user_mumbai_far",
                "name": "Dev",
                "age": 28,
                "city": "Mumbai",
                "bio": "Product architect by day, jazz pianist by night.",
                "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80",
                "photos": [
                    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80",
                ],
                "looking_for": ["Long-term"],
                "interests": ["Jazz", "Architecture"],
                "is_verified": True,
                "lat": 19.076,  # Far away (~1360 km) - filtered out by geohash prefix query
                "lng": 72.878,
            },
        ]

        for demo in demo_users:
            self.upsert_user(demo)
