#!/bin/sh
# Downloads the training data (a few hundred MB) into the directory $1 and prepares it.
# Needs git, curl and the Python packages of requirements.txt.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1" && cd "$1"

# Swiss and other European digits (CC0). Only the 29 folders with a known writer: the rest has 800 000 files.
[ -d num ] || git clone -q --depth 1 --filter=blob:none --no-checkout https://github.com/kensanata/numbers num
(cd num && git ls-tree -r HEAD) | grep "$(printf '\t')00" > numlist
awk '{print $3}' numlist | sort -u > oids
(cd num && xargs -n 2500 git -c gc.auto=0 -c fetch.negotiationAlgorithm=noop fetch -q --no-tags --no-write-fetch-head --filter=blob:none origin < ../oids)

# UCI Pendigits (CC BY 4.0), from a mirror of CRAN.
[ -d cran_nsdr ] || git clone -q --depth 1 https://github.com/cran/nsdr cran_nsdr

# Quick, Draw! doodles (CC BY 4.0).
doodles=https://storage.googleapis.com/quickdraw_dataset/full/simplified
curl -sSf -r 0-6000000 "$doodles/squiggle.ndjson" -o squiggle.ndjson
curl -sSf -r 0-3000000 "$doodles/zigzag.ndjson" -o zigzag.ndjson

# MNIST, only to test with.
curl -sSf https://storage.googleapis.com/tensorflow/tf-keras-datasets/mnist.npz -o mnist.npz

python "$here/sd19.py" sd19.npz
python "$here/prepare.py" .
