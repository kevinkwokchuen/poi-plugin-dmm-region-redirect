# Changelog

## v1.1.2 — Localization and documentation

### Added
- Simplified Chinese, Traditional Chinese, Japanese and Korean localization.
- Simplified Chinese README.

### Changed
- Simplified plugin descriptions.
- Updated public documentation.

### Compatibility
- Navigation and recovery logic remains unchanged from v1.1.1.

## v1.1.1 — Post-login destination retention

### Fixed
- Fixed destination-aware recovery after DMM login when authentication proceeds through an opaque intermediate navigation.
- Retained the validated destination throughout the login flow, with at most one retry following regional denial.

### Compatibility
- Preserves the v1.1.0 destination scope, retry limit and existing timeouts.

## v1.1.0 — Destination-aware region recovery

### Added
- Destination-aware recovery for DMM games and services.
- Cold startup recovery of poi's configured homepage.
- Fallback recovery for other DMM service destinations.
- Sanitized diagnostic logging with optional developer tracing.

### Fixed
- Unrelated region-restricted DMM services incorrectly redirecting to KanColle.
- Region-lock recovery failures during cold startup.

## v1.0.2

- Updated metadata.

## v1.0.1 — Initial Release

- Initial release.
