# SeatView

SeatView is a Flask-powered ticket-booking demo with an interactive Three.js seat map. It includes movies, buses, trains, concerts, and stadium events, plus a 2D seat-map option for browsers without WebGL.

All payments are simulated. The checkout never asks for card or bank details and does not charge money. Demo bookings are stored in a local SQLite database.

## Features

- Browse events by category, date, and time.
- Explore movie, bus, train, concert, and stadium seating in 3D.
- Switch to an accessible 2D seat map, select up to six seats, and view a seat-level preview where supported.
- Simulate a successful or failed checkout, view demo tickets with QR codes, and cancel a ticket.
- Persist bookings locally in SQLite and prevent two demo bookings from claiming the same seat for the same event, date, and time.

## Requirements

- Python 3.10 or newer
- pip
- Internet access for the Three.js and QR-code browser libraries loaded from CDNs

## Setup and run

### Windows PowerShell

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m flask --app app run --debug
```

### macOS or Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m flask --app app run --debug
```

Open the local address printed by Flask (usually `http://127.0.0.1:5000`). The app creates `instance/bookings.sqlite3` on first run. Set the `DATABASE` Flask configuration in `create_app()` when a different database path is needed.

## Tests

Install the development dependencies and run the focused Flask API tests:

```bash
python -m pip install -r requirements-dev.txt
python -m pytest
```

The tests cover the rendered app and static assets, train catalog data, booking creation and listing, input validation, seat conflicts, and cancellation.

## Project layout

```text
app.py                       Flask entry point
seatview/
  __init__.py                App factory and SQLite booking API
  catalog.py                 Event catalog
  templates/index.html       Jinja page template
  static/css/styles.css      Booking interface styles
  static/js/booking.js       Three.js seat map and browser interactions
tests/test_app.py            Flask route and booking API tests
requirements.txt             Runtime dependencies
requirements-dev.txt         Test dependencies
```

## Demo API

- `GET /api/catalog` returns the event catalog.
- `GET /api/bookings?show_key=...` returns seats already booked for a show.
- `GET /api/bookings?client_id=...` returns this browser's demo tickets.
- `POST /api/bookings` creates a simulated ticket.
- `DELETE /api/bookings/<reference>?client_id=...` cancels one of this browser's demo tickets.

This app is a learning/demo project, not a production ticketing or payment service. It has no user accounts or real payment processing.
