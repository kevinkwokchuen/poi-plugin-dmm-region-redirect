# Changelog

## v1.1.1 — Post-login destination retention

### Fixed
- Fixed destination-aware recovery after DMM login when authentication proceeds through an opaque intermediate navigation.
- Retained the validated destination throughout the login flow, with at most one retry following regional denial.

### Compatibility
- Preserves the v1.1.0 destination scope, retry limit and existing timeouts.
- No additional runtime dependencies or changes to cookies, credentials or poi core.

## v1.1.0 — Destination-aware region recovery

### Added
- Destination-aware recovery for DMM games and services.
- Cold startup recovery of poi's configured homepage.
- Fallback recovery for other DMM service destinations.
- Sanitized diagnostic logging with optional developer tracing.

### Fixed
- Unrelated region-restricted DMM services incorrectly redirecting to KanColle.
- Region-lock recovery failures during cold startup.

### Compatibility
- Tested with poi 12.0.1 and Electron 44 on Windows.
- No additional runtime dependencies.
- No changes to cookies, credentials or poi core.

## v1.0.2

- Updated metadata.

## v1.0.1 — Initial Release

- Initial release.
