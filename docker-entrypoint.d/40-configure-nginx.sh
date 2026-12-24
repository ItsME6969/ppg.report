#!/bin/sh
set -eu

envsubst '${TIMEZONEDB_API_KEY} ${GOOGLE_ELEVATION_API_KEY}' \
  < /etc/nginx/ppg.conf.template \
  > /etc/nginx/conf.d/default.conf
