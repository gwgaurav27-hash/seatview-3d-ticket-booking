import json
import re
import secrets
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from flask import Flask, jsonify, render_template, request

from .catalog import CATALOG

CLIENT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{16,80}$")
MAX_SEATS_PER_BOOKING = 6


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_mapping(
        DATABASE=str(Path(app.instance_path) / "bookings.sqlite3"),
    )
    if test_config:
        app.config.update(test_config)
    Path(app.instance_path).mkdir(parents=True, exist_ok=True)
    initialize_database(app.config["DATABASE"])

    @app.get("/")
    def index():
        return render_template("index.html", catalog=CATALOG)

    @app.get("/api/catalog")
    def catalog():
        return jsonify(CATALOG)

    @app.get("/api/bookings")
    def list_bookings():
        client_id = request.args.get("client_id")
        show_key = request.args.get("show_key")
        if client_id is not None:
            if not valid_client_id(client_id):
                return error("Invalid client ID.")
            with database_connection(app.config["DATABASE"]) as db:
                rows = db.execute(
                    "SELECT * FROM bookings WHERE client_id = ? ORDER BY created_at DESC",
                    (client_id,),
                ).fetchall()
            return jsonify({"bookings": [booking_from_row(row) for row in rows]})
        if show_key is not None and 1 <= len(show_key) <= 240:
            with database_connection(app.config["DATABASE"]) as db:
                rows = db.execute(
                    "SELECT seats FROM bookings WHERE show_key = ?", (show_key,)
                ).fetchall()
            occupied = [seat for row in rows for seat in json.loads(row["seats"])]
            return jsonify({"occupied_seats": occupied})
        return error("Provide a valid client_id or show_key.")

    @app.post("/api/bookings")
    def create_booking():
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return error("Expected a JSON booking request.")
        client_id = data.get("client_id")
        category = data.get("category")
        event = data.get("event")
        date = data.get("date")
        time = data.get("time")
        seats = data.get("seats")
        if not valid_client_id(client_id):
            return error("Invalid client ID.")
        if (
            not isinstance(category, str)
            or category not in CATALOG
            or event not in CATALOG[category]["events"]
        ):
            return error("Choose an event from the available catalog.")
        if not valid_label(date, 40) or not valid_label(time, 30):
            return error("A valid date and time are required.")
        if not isinstance(seats, list) or not 1 <= len(seats) <= MAX_SEATS_PER_BOOKING:
            return error(f"Choose between 1 and {MAX_SEATS_PER_BOOKING} seats.")

        normalized_seats = []
        seen_ids = set()
        for seat in seats:
            if not isinstance(seat, dict):
                return error("Each seat must include an ID, type, and price.")
            seat_id = seat.get("id")
            seat_type = seat.get("type")
            price = seat.get("price")
            if (
                not valid_label(seat_id, 32)
                or not valid_label(seat_type, 24)
                or isinstance(price, bool)
                or not isinstance(price, int)
                or not 1 <= price <= 100000
            ):
                return error("Seat details are invalid.")
            if seat_id in seen_ids:
                return error("A seat can only be selected once.")
            seen_ids.add(seat_id)
            normalized_seats.append({"id": seat_id, "type": seat_type, "price": price})

        show_key = "|".join((category, event, date, time))
        total = sum(seat["price"] for seat in normalized_seats)
        booking = {
            "ref": "SV" + secrets.token_hex(5).upper(),
            "client_id": client_id,
            "key": show_key,
            "category": category,
            "event": event,
            "venue": CATALOG[category]["venue"],
            "date": date,
            "time": time,
            "seats": [seat["id"] for seat in normalized_seats],
            "total": total,
        }

        with database_connection(app.config["DATABASE"]) as db:
            db.execute("BEGIN IMMEDIATE")
            rows = db.execute(
                "SELECT seats FROM bookings WHERE show_key = ?", (show_key,)
            ).fetchall()
            already_taken = {
                seat_id for row in rows for seat_id in json.loads(row["seats"])
            }
            if already_taken.intersection(seen_ids):
                return error("One or more seats have just been booked.", 409)
            db.execute(
                """INSERT INTO bookings
                   (ref, client_id, show_key, category, event, venue, date, time, seats, total)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    booking["ref"],
                    client_id,
                    show_key,
                    category,
                    event,
                    booking["venue"],
                    date,
                    time,
                    json.dumps(booking["seats"]),
                    total,
                ),
            )
        return jsonify({"booking": booking}), 201

    @app.delete("/api/bookings/<ref>")
    def cancel_booking(ref):
        client_id = request.args.get("client_id", "")
        if not valid_client_id(client_id):
            return error("Invalid client ID.")
        with database_connection(app.config["DATABASE"]) as db:
            result = db.execute(
                "DELETE FROM bookings WHERE ref = ? AND client_id = ?",
                (ref, client_id),
            )
        if result.rowcount == 0:
            return error("Booking not found.", 404)
        return "", 204

    return app


def initialize_database(database):
    Path(database).parent.mkdir(parents=True, exist_ok=True)
    with database_connection(database) as db:
        db.execute(
            """CREATE TABLE IF NOT EXISTS bookings (
                ref TEXT PRIMARY KEY,
                client_id TEXT NOT NULL,
                show_key TEXT NOT NULL,
                category TEXT NOT NULL,
                event TEXT NOT NULL,
                venue TEXT NOT NULL,
                date TEXT NOT NULL,
                time TEXT NOT NULL,
                seats TEXT NOT NULL,
                total INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"""
        )
        db.execute(
            "CREATE INDEX IF NOT EXISTS bookings_show_key ON bookings(show_key)"
        )
        db.execute(
            "CREATE INDEX IF NOT EXISTS bookings_client_id ON bookings(client_id)"
        )


def connect(database):
    db = sqlite3.connect(database, timeout=5)
    db.row_factory = sqlite3.Row
    return db


@contextmanager
def database_connection(database):
    db = connect(database)
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def valid_client_id(value):
    return isinstance(value, str) and CLIENT_ID_RE.fullmatch(value) is not None


def valid_label(value, max_length):
    return (
        isinstance(value, str)
        and 1 <= len(value.strip()) <= max_length
        and value == value.strip()
        and all(character.isprintable() for character in value)
        and not any(character in value for character in '<>&"|')
    )


def booking_from_row(row):
    return {
        "ref": row["ref"],
        "key": row["show_key"],
        "category": row["category"],
        "event": row["event"],
        "venue": row["venue"],
        "date": row["date"],
        "time": row["time"],
        "seats": json.loads(row["seats"]),
        "total": row["total"],
    }


def error(message, status=400):
    return jsonify({"error": message}), status
