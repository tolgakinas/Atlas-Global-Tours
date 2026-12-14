---
name: atlas-tour-finder
description: Find, compare and check availability of Atlas Global Tours small-group tours (multi-day journeys and day tours across Europe, Asia, Africa and the Middle East), then send the traveler to the right booking page. Use when someone asks about Atlas Global Tours trips, prices, itineraries, departure dates or seats.
---

# Atlas Global Tours: find a tour and check departures

Atlas Global Tours runs small-group tours of up to 10 guests led by licensed local guides. Everything below is public and read-only: you can search tours and check seats, but bookings are made by the traveler on the website.

## Use the MCP endpoint

`https://atlasglobaltours.com/mcp` is a stateless MCP server (Streamable HTTP, JSON responses, no auth). Send JSON-RPC 2.0 with `POST` and `Content-Type: application/json`:

```bash
curl -s https://atlasglobaltours.com/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_tours","arguments":{"query":"Cappadocia","limit":5}}}'
```

Each result's `content[0].text` is a JSON document. Tools:

| Tool | Use it to | Arguments (all optional unless noted) |
|---|---|---|
| `search_tours` | Find tours | `query`, `country`, `tour_type` (`multi_day` or `day_tour`), `max_days`, `max_price`, `limit` (1–50) |
| `get_tour` | Read one tour: itinerary, inclusions, exclusions, group size, deposit, upcoming departures | `slug` (required; a slug or a tour URL) |
| `check_availability` | List bookable departures with seats left | `slug`, `country`, `from`, `to` (YYYY-MM-DD; default the next 90 days, at most 366), `travelers` (default 1), `limit` (1–100) |
| `list_destinations` | See the countries covered and how many tours each has | none |
| `get_company_info` | Get booking contacts and key pages | none |

The server card at `https://atlasglobaltours.com/.well-known/mcp/server-card.json` describes the server.

## Without MCP

Tour, destination and listing pages have a Markdown version: append `.md` (for example `https://atlasglobaltours.com/tours/cappadocia-hiking-adventure.md`) or send `Accept: text/markdown`. `https://atlasglobaltours.com/llms.txt` lists the main pages and tours.

## Workflow

1. Turn the request into filters: destination country, tour type, trip length, budget per person, party size and travel dates.
2. Call `search_tours`. If nothing matches, relax one filter at a time and say which one you relaxed.
3. For the best two or three matches, call `get_tour` to compare itineraries, inclusions and group size.
4. Call `check_availability` with the tour `slug`, the date window and `travelers` set to the party size. It returns only departures with room for the whole party.
5. Give the traveler the departure's `booking_url` (the tour page URL followed by `/book`) to book, or the tour page URL to read more.

## Rules

- Quote prices, dates and seats only from tool results or the site, never from memory. Prices are per person in the tour currency, and seats and prices are confirmed at checkout.
- Do not book, pay or enter traveler details for the user. Booking happens on the website.
- For custom trips, group bookings or questions the tools cannot answer, point the traveler to `https://atlasglobaltours.com/contact` or the email and phone that `get_company_info` returns.
- Booking terms are at `https://atlasglobaltours.com/terms`.
