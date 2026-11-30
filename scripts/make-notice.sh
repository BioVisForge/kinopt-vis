#!/usr/bin/env bash
# Write NOTICE: every file of kinopt-vis that exists in phoskintime-vis, with its status against the source commit.
#   scripts/make-notice.sh <path to phoskintime-vis clone> <commit>
# Compares with `git show <commit>:<path>` so the clone's working tree does not matter.
set -euo pipefail
P=$1; C=$(git -C "$P" rev-parse "$2")
ren='s/--pkv-/--kov-/g; s/\.pkv-/.kov-/g; s/"pkv-/"kov-/g; s/'"'"'pkv-/'"'"'kov-/g; s/ pkv-/ kov-/g; s/pkv\.(theme|density|export)/kov.\1/g; s/pkvc/kovc/g; s/pkvmap/kovmap/g; s/__PKV_/__KOV_/g; s/`pkv-/`kov-/g; s/url\(#pkv-/url(#kov-/g'
{
cat <<EOF
kinopt-vis
Copyright (c) 2026, Abhinav Mishra. BSD 3-Clause License (see LICENSE).

This product includes code adapted from phoskintime-vis
(https://github.com/BioVisForge/phoskintime-vis), Copyright (c) 2026, BioVisForge,
licensed under the BSD 3-Clause License, reproduced below.

Source commit of every file listed: $C (phoskintime-vis main, release 0.2.0 + handoff).
Regenerate with: scripts/make-notice.sh <phoskintime-vis clone> $C

Status:
  copied    unchanged
  renamed   unchanged except the CSS/storage prefix pkv -> kov
  adapted   changed for KinOpt bundles (see docs/design/MAPPING.md §1)

Files (same path in both repositories):
EOF
for f in $( (git ls-files; git ls-files --others --exclude-standard) | sort -u); do
  [ -f "$f" ] || continue
  git -C "$P" cat-file -e "$C:$f" 2>/dev/null || continue
  if git -C "$P" show "$C:$f" | cmp -s - "$f"; then s=copied
  elif git -C "$P" show "$C:$f" | sed -E "$ren" | cmp -s - "$f"; then s=renamed
  else s=adapted; fi
  printf "  %-8s %s\n" "$s" "$f"
done | grep -v -E ' (LICENSE|README.md|CONTRIBUTING.md|SECURITY.md|CITATION.cff|\.gitignore|\.github/.*|package(-lock)?\.json|NOTICE|THIRD_PARTY.md)$'
cat <<'EOF'

Also from phoskintime-vis: the PKV Sans font (src/assets/fonts/, SIL OFL 1.1, see THIRD_PARTY.md), the export
design (its decisions 0002 and 0003) and the UI stack and design tokens (its decision 0004).

phoskintime-vis licence:

EOF
git -C "$P" show "$C:LICENSE"
} > NOTICE
echo "NOTICE: $(grep -c '^  \(copied\|renamed\|adapted\) ' NOTICE) files"
