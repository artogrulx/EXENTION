# Security

Only the latest version gets fixes.

## Report a problem

Please do not open a public issue. Use
[Report a vulnerability](https://github.com/artogrulx/EXENTION/security/advisories/new) to write to the
maintainer privately. Say what an attacker could do and how to reproduce it.

## What protects users

- The extension asks for no permissions and has no access to websites, tabs or history.
- Its content security policy blocks network connections and remote code.
- Song files opened in the studio are checked and cleaned before use.
- Releases made by the Release workflow carry a build attestation. Check a download with
  `gh attestation verify EXENTION-Music-Studio.zip --repo artogrulx/EXENTION`.
