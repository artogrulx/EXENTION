# Security

Only the latest version gets fixes.

## Report a problem

Please do not open a public issue. Use
[Report a vulnerability](https://github.com/artogrulx/EXENTION/security/advisories/new) to write to the
maintainer privately. Say what an attacker could do and how to reproduce it.

## What protects users

- The extension installs without any permissions and has no access to websites, tabs or history.
- The browser asks the user before the studio can listen to a MIDI keyboard, and only after they press its button.
  The studio does not ask for system exclusive (SysEx) access.
- Its content security policy blocks network connections and remote code.
- Song and MIDI files opened in the studio are checked and cleaned before use.
- Releases made by the Release workflow carry a build attestation. Check a download with
  `gh attestation verify EXENTION-Music-Studio.zip --repo artogrulx/EXENTION`.
