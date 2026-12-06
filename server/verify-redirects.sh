#!/usr/bin/env bash
set -euo pipefail

check() {
  local url="$1" expected="$2" result
  result=$(curl --silent --show-error --location --max-redirs 3 --connect-timeout 8 --max-time 20 --output /dev/null --write-out '%{http_code} %{num_redirects}' "$url")
  if [[ "$result" != "$expected" ]]; then
    printf 'FAIL %s: got %s, expected %s\n' "$url" "$result" "$expected" >&2
    return 1
  fi
  printf 'PASS %s: %s\n' "$url" "$result"
}

# Both the public root and nginx's internally resolved index must work. An
# exact /index.html location redirect can otherwise loop despite nginx -t.
check 'https://voidacoustics.ir/' '200 0'
check 'http://voidacoustics.ir/' '200 1'
check 'https://voidacoustics.ir/index.html?redirect-check=1' '200 1'
check 'https://voidacoustics.ir/en/' '200 0'
check 'https://voidacoustics.ir/products/' '200 0'
check 'https://voidacoustic.ir/contact/' '200 1'
