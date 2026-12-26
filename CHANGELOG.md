# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-16

### Added

- Bus stop device for the stop chosen in the configuration: minutes before the next bus and list of the next departures, from the open GTFS timetable of the TUB network (theoretical times, downloaded once a day and kept in `/data`).
- `bus_approaching` scene trigger, fired once per bus within the alert delay.
- `get_next_departure` and `refresh_timetable` scene actions, `next_departures` dashboard widget, `test_timetable` configuration action.
- Manifest texts and documentation in English, French, German and Spanish; cover image drawn for the integration.

### Changed

- SDK `@gladysassistant/integration-sdk` checked at its latest version (0.16.1, already used).
- Manifest: `transports` is `cloud`, `countries` is `FR` (so `gladys_version` is `>=5.3.0`).

### Removed

- Template demo code: demo devices, Open-Meteo weather example, their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-tub-saint-brieuc/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/gboulvin/gladys-tub-saint-brieuc/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/gboulvin/gladys-tub-saint-brieuc/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-tub-saint-brieuc/releases/tag/v1.1.0
