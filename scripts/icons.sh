#!/bin/sh
# Renders public/icons from the Wisconsin outline (US Census boundary data, by
# way of the us-atlas package). Needs rsvg-convert, from librsvg. The small
# sizes have their own drawing: fewer corners and a heavier line.
set -e
cd "$(dirname "$0")"
for n in 16 32; do rsvg-convert -w $n -h $n icon-small.svg -o ../public/icons/icon-$n.png; done
for n in 48 128; do rsvg-convert -w $n -h $n icon.svg -o ../public/icons/icon-$n.png; done
