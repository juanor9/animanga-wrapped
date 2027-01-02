# Changelog

Notable changes to Animanga Wrapped, newest release first.

## [2.0.0] - Unreleased

### Changed

- The wrapped year is now calculated as the current year minus one, in UTC, instead of being read from `NEXT_PUBLIC_YEAR`. For example, the app shows 2026 during all of 2027.
- Static pages are regenerated daily, so they pick up the new year in January without a new deployment.

### Removed

- The `NEXT_PUBLIC_YEAR` environment variable. It no longer has any effect and can be deleted from every environment.
