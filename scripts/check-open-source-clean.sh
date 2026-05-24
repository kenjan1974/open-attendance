#!/usr/bin/env sh
set -eu

identifier_patterns='com\.sandyarchfirm|sandyarchfirm|2009275631|firebase-adminsdk-fbsvc|attendance-app-23cd9|AIzaSy'
sensitive_file_pattern='(^|/)\.env($|\.local$|\.development$|\.production$|\.staging$|\.test$)|google-services\.json$|GoogleService-Info\.plist$|key\.properties$|\.keystore$|\.jks$|\.p8$'

if git ls-files | grep -E "$sensitive_file_pattern" >/dev/null; then
  echo "Sensitive file name is tracked. Review git ls-files output."
  git ls-files | grep -E "$sensitive_file_pattern"
  exit 1
fi

if git grep -n -E "$identifier_patterns" -- . ':!scripts/check-open-source-clean.sh'; then
  echo "Potential sensitive identifier found."
  exit 1
fi

echo "Open-source cleanliness scan passed."
