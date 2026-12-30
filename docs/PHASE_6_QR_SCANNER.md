# Phase 6 — QR Scanner Guide

## Overview
Phase 6 implements a real, user-triggered mobile and desktop QR scanning experience at `/business/scanner` backed by `html5-qrcode`.

## Key Features
- **Explicit User Control**: The camera NEVER auto-starts on page load. Staff must select an active authorized branch and tap **Start Scanning**.
- **Mobile & Desktop Support**: Prefers the rear camera (`facingMode: 'environment'`) on phones, provides a camera device switcher when multiple cameras exist, and exposes a torch/flashlight toggle when supported by the device track.
- **Safe Single-Decode Handling**: Immediately pauses/stops the camera stream upon decoding a QR token to prevent duplicate frame submissions, and cleans up camera streams cleanly on navigation or unmount.
- **Permission & Hardware Fallbacks**: Displays clear recovery steps if camera permission is denied or no camera is detected, with a **Manual Code Entry** panel (`ABCD-2345`) as a full fallback.
- **Pre-Commit Validation**: Scanning or entering a manual code validates the session read-only and opens **Confirm Digital Stamp** (`StampConfirmationDialog`). No stamp is ever issued just by aiming the camera.

## Security & Privacy
- Customer QR codes contain **only** an opaque single-use token (`snq_<hex>`). No email, phone number, or personal details are encoded inside the QR image.
- Service worker caching in `vite.config.ts` keeps Supabase API calls `NetworkOnly` — no private QR tokens are cached and no offline stamp queue is used.
- `Development Mode — Local Data` is clearly displayed when running without hosted Supabase credentials.
