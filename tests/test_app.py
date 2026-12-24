import pytest
from urllib.parse import urlencode

from seatview import create_app


@pytest.fixture()
def client(tmp_path):
    app = create_app(
        {
            "TESTING": True,
            "DATABASE": str(tmp_path / "seatview.sqlite3"),
        }
    )
    return app.test_client()


def booking_payload(**overrides):
    payload = {
        "client_id": "browser-demo-client-123",
        "category": "train",
        "event": "Bhopal → Delhi",
        "date": "Sat, 26 Dec",
        "time": "4:30 PM",
        "seats": [
            {"id": "A1", "type": "Sleeper", "price": 480},
            {"id": "A2", "type": "Sleeper", "price": 480},
        ],
    }
    payload.update(overrides)
    return payload


def test_home_renders_train_category_and_separate_assets(client):
    response = client.get("/")

    assert response.status_code == 200
    assert b'"train"' in response.data
    assert b"static/css/styles.css" in response.data
    assert b"static/js/booking.js" in response.data


def test_booking_is_saved_and_seats_are_marked_occupied(client):
    response = client.post("/api/bookings", json=booking_payload())

    assert response.status_code == 201
    booking = response.get_json()["booking"]
    assert booking["total"] == 960
    assert booking["venue"] == "Intercity Express"

    own_tickets = client.get(
        "/api/bookings?client_id=browser-demo-client-123"
    ).get_json()["bookings"]
    show_key = "train|Bhopal → Delhi|Sat, 26 Dec|4:30 PM"
    occupied = client.get(
        "/api/bookings?" + urlencode({"show_key": show_key})
    ).get_json()["occupied_seats"]

    assert len(own_tickets) == 1
    assert occupied == ["A1", "A2"]


def test_booking_rejects_invalid_events_and_duplicate_seats(client):
    invalid_event = client.post(
        "/api/bookings", json=booking_payload(event="Unlisted service")
    )
    duplicate_seat = client.post(
        "/api/bookings",
        json=booking_payload(
            seats=[
                {"id": "A1", "type": "Sleeper", "price": 480},
                {"id": "A1", "type": "Sleeper", "price": 480},
            ]
        ),
    )

    assert invalid_event.status_code == 400
    assert duplicate_seat.status_code == 400


def test_booking_rejects_a_seat_already_booked_for_the_show(client):
    first = client.post("/api/bookings", json=booking_payload())
    second = client.post(
        "/api/bookings",
        json=booking_payload(
            client_id="another-demo-client-123",
            seats=[{"id": "A1", "type": "Sleeper", "price": 480}],
        ),
    )

    assert first.status_code == 201
    assert second.status_code == 409


def test_ticket_cancellation_releases_the_seats(client):
    created = client.post("/api/bookings", json=booking_payload())
    ref = created.get_json()["booking"]["ref"]

    cancelled = client.delete(
        f"/api/bookings/{ref}?client_id=browser-demo-client-123"
    )
    occupied = client.get(
        "/api/bookings?" + urlencode({"show_key": "train|Bhopal → Delhi|Sat, 26 Dec|4:30 PM"})
    ).get_json()["occupied_seats"]

    assert cancelled.status_code == 204
    assert occupied == []
