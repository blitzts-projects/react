#!/usr/bin/env bash
# npm normalizes GitHub git dependencies to SSH; CI runners have no SSH key.
exec git -c "url.https://github.com/.insteadOf=ssh://git@github.com/" \
         -c "url.https://github.com/.insteadOf=git@github.com:" "$@"
